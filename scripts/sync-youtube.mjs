import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const CHANNEL_ID = "UCCWNDGPzl5wsb49IRjfXsEA";
const RSS_URL = `https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`;
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const BANNED = [
  "our own recipe",
  "our version",
  "house recipe",
  "our own",
  "ai-generated",
  "ai generated",
  "calories",
  "kcal",
];

const dryRun = process.argv.includes("--dry-run");

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function log(message) {
  console.log(message);
}

export function secondsToIso(total) {
  const seconds = Math.max(0, Math.round(Number(total) || 0));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  let iso = "PT";
  if (hours) iso += `${hours}H`;
  if (minutes) iso += `${minutes}M`;
  if (rest || (!hours && !minutes)) iso += `${rest}S`;
  return iso;
}

export function clockToIso(clock) {
  const parts = String(clock)
    .split(":")
    .map((part) => Number(part));
  if (parts.some((part) => !Number.isFinite(part))) return null;
  let seconds = 0;
  for (const part of parts) seconds = seconds * 60 + part;
  return secondsToIso(seconds);
}

export function parseRss(xml) {
  const entries = [];
  const blocks = String(xml).split("<entry>").slice(1);
  for (const block of blocks) {
    const id = textBetween(block, "<yt:videoId>", "</yt:videoId>");
    const title = decodeXml(textBetween(block, "<title>", "</title>"));
    const published = textBetween(block, "<published>", "</published>");
    const href = (block.match(/<link rel="alternate" href="([^"]+)"/) || [])[1] || "";
    const description = decodeXml(textBetween(block, "<media:description>", "</media:description>"));
    if (!VIDEO_ID.test(id) || !title) continue;
    entries.push({
      id,
      title,
      url: `https://www.youtube.com/watch?v=${id}`,
      uploadDate: published.slice(0, 10),
      href,
      description,
      typeHint: href.includes("/shorts/") ? "short" : href.includes("watch?v=") ? "long" : null,
    });
  }
  return entries;
}

function textBetween(source, start, end) {
  const from = source.indexOf(start);
  if (from < 0) return "";
  const to = source.indexOf(end, from + start.length);
  if (to < 0) return "";
  return source.slice(from + start.length, to).trim();
}

function decodeXml(value) {
  return String(value)
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll("&amp;", "&");
}

export function shortDescription(title, raw) {
  const lines = String(raw || "")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .filter((line) => !/^https?:\/\//i.test(line))
    .filter((line) => !/^subscribe\b/i.test(line))
    .filter((line) => !/^full recipes?:/i.test(line))
    .filter((line) => !/^#/.test(line))
    .filter((line) => !/^disclosure:/i.test(line))
    .filter((line) => !/^as an amazon associate/i.test(line))
    .filter((line) => !/^ingredients:/i.test(line))
    .filter((line) => !/^directions:/i.test(line))
    .filter((line) => !/^chapters$/i.test(line));
  let text = lines[0] || title;
  if (text.length > 220) text = `${text.slice(0, 217).trim()}...`;
  const lower = text.toLowerCase();
  if (BANNED.some((phrase) => lower.includes(phrase))) return title;
  return text;
}

export function classifyAvailability({ oembedStatus, confirmStatus, confirmReason }) {
  if (oembedStatus === 200) return "available";
  if (oembedStatus == null || oembedStatus === 429 || oembedStatus >= 500) return "unknown";
  const reason = String(confirmReason || "").toLowerCase();
  if (confirmStatus === "OK") return "available";
  if (
    (confirmStatus === "ERROR" || confirmStatus === "LOGIN_REQUIRED") &&
    (reason.includes("unavailable") ||
      reason.includes("private") ||
      reason.includes("removed") ||
      reason.includes("deleted"))
  ) {
    return "unavailable";
  }
  if (oembedStatus === 404 && confirmStatus === "ERROR") return "unavailable";
  return "unknown";
}

export function missingFromRssIsNotDeletion(existingIds, rssIds) {
  const rss = new Set(rssIds);
  return existingIds.filter((id) => !rss.has(id));
}

async function fetchWithRetry(url, options = {}, attempts = 4) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 20000);
    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
        headers: {
          "User-Agent": USER_AGENT,
          "Accept-Language": "en-US,en;q=0.9",
          ...(options.headers || {}),
        },
      });
      clearTimeout(timer);
      if (response.status === 429 || response.status >= 500) {
        lastError = new Error(`${url} returned ${response.status}`);
        if (attempt < attempts) {
          await sleep(500 * 2 ** (attempt - 1));
          continue;
        }
      }
      return response;
    } catch (error) {
      clearTimeout(timer);
      lastError = error;
      if (attempt < attempts) await sleep(500 * 2 ** (attempt - 1));
    }
  }
  throw lastError;
}

async function readText(url, options) {
  const response = await fetchWithRetry(url, options);
  const text = await response.text();
  return { response, text };
}

function readJsonFiles(directory) {
  if (!existsSync(directory)) return [];
  return readdirSync(directory)
    .filter((name) => name.endsWith(".json") && !name.startsWith("_"))
    .map((name) => JSON.parse(readFileSync(join(directory, name), "utf8")));
}

function loadUnavailable() {
  const file = join(root, "videos", "_unavailable.json");
  if (!existsSync(file)) return [];
  const data = JSON.parse(readFileSync(file, "utf8"));
  return Array.isArray(data) ? data.filter((id) => VIDEO_ID.test(id)) : [];
}

function collectKnownIds() {
  const ids = new Set();
  for (const recipe of readJsonFiles(join(root, "recipes"))) {
    if (recipe.video?.id) ids.add(recipe.video.id);
  }
  for (const collection of readJsonFiles(join(root, "collections"))) {
    if (collection.video?.id) ids.add(collection.video.id);
  }
  for (const video of readJsonFiles(join(root, "videos"))) {
    if (video.id) ids.add(video.id);
  }
  const blogDir = join(root, "content", "blog");
  if (existsSync(blogDir)) {
    for (const name of readdirSync(blogDir)) {
      if (!name.endsWith(".md") || name.startsWith("_")) continue;
      const text = readFileSync(join(blogDir, name), "utf8");
      const block = text.match(/^youtube:\n((?:  - .+\n)+)/m);
      if (!block) continue;
      for (const line of block[1].split("\n")) {
        const id = line.replace(/^\s*-\s*/, "").trim();
        if (VIDEO_ID.test(id)) ids.add(id);
      }
    }
  }
  const imageDir = join(root, "assets", "images");
  if (existsSync(imageDir)) {
    for (const name of readdirSync(imageDir)) {
      const id = name.replace(/\.jpg$/i, "");
      if (name.toLowerCase().endsWith(".jpg") && VIDEO_ID.test(id)) ids.add(id);
    }
  }
  return ids;
}

function recipeVideoMeta(id) {
  for (const recipe of readJsonFiles(join(root, "recipes"))) {
    if (recipe.video?.id === id) return recipe.video;
  }
  for (const collection of readJsonFiles(join(root, "collections"))) {
    if (collection.video?.id === id) return collection.video;
  }
  return null;
}

function referencedImages() {
  const used = new Set();
  for (const recipe of readJsonFiles(join(root, "recipes"))) {
    if (recipe.image) used.add(recipe.image.replace(/^\/images\//, ""));
  }
  for (const collection of readJsonFiles(join(root, "collections"))) {
    if (collection.image) used.add(collection.image.replace(/^\/images\//, ""));
  }
  return used;
}

async function fetchRss() {
  const { response, text } = await readText(RSS_URL);
  if (!response.ok) throw new Error(`YouTube RSS returned ${response.status}`);
  const entries = parseRss(text);
  if (entries.length === 0) throw new Error("YouTube RSS returned no videos");
  return entries;
}

async function oembedStatus(id) {
  const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}&format=json`;
  try {
    const response = await fetchWithRetry(url);
    return response.status;
  } catch {
    return null;
  }
}

async function confirmPlayability(id) {
  try {
    const response = await fetchWithRetry("https://www.youtube.com/youtubei/v1/player?prettyPrint=false", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        context: { client: { clientName: "WEB", clientVersion: "2.20261218.00.00", hl: "en", gl: "US" } },
        videoId: id,
      }),
    });
    if (response.ok) {
      const data = await response.json();
      const status = data?.playabilityStatus?.status || null;
      const reason = data?.playabilityStatus?.reason || "";
      if (status === "OK" || status === "ERROR" || (status === "LOGIN_REQUIRED" && /private/i.test(reason))) {
        return { status, reason };
      }
    }
  } catch {
    // Fall through to the Shorts page, which is less likely to bot-block.
  }
  try {
    const { text } = await readText(`https://www.youtube.com/shorts/${id}`);
    const status = (text.match(/"playabilityStatus":\{"status":"([^"]+)"/) || [])[1] || null;
    const reason = (text.match(/"playabilityStatus":\{"status":"[^"]+","reason":"([^"]+)"/) || [])[1] || "";
    return { status, reason };
  } catch {
    return { status: null, reason: "" };
  }
}

async function checkAvailability(id) {
  const status = await oembedStatus(id);
  if (status === 200) return "available";
  if (status == null || status === 429 || status >= 500) return "unknown";
  const confirm = await confirmPlayability(id);
  return classifyAvailability({
    oembedStatus: status,
    confirmStatus: confirm.status,
    confirmReason: confirm.reason,
  });
}

async function detectType(id, hint) {
  if (hint === "short" || hint === "long") return hint;
  try {
    const response = await fetchWithRetry(`https://www.youtube.com/shorts/${id}`, { redirect: "manual" });
    if (response.status === 200) return "short";
    if (response.status >= 300 && response.status < 400) return "long";
  } catch {
    // Keep going and use the channel Shorts listing.
  }
  const shorts = await listChannelShorts();
  if (shorts.has(id)) return "short";
  return "long";
}

let channelShortsCache = null;
async function listChannelShorts() {
  if (channelShortsCache) return channelShortsCache;
  const ids = new Set();
  try {
    const { text } = await readText(`https://www.youtube.com/channel/${CHANNEL_ID}/shorts`);
    for (const match of text.matchAll(/\/shorts\/([A-Za-z0-9_-]{11})/g)) ids.add(match[1]);
  } catch {
    // Leave the set empty and rely on other signals.
  }
  channelShortsCache = ids;
  return ids;
}

let channelDurationsCache = null;
async function channelDurations() {
  if (channelDurationsCache) return channelDurationsCache;
  const durations = new Map();
  try {
    const { text } = await readText(`https://www.youtube.com/channel/${CHANNEL_ID}/videos`);
    for (const match of text.matchAll(
      /"animationActivationTargetId":"([A-Za-z0-9_-]{11})"[\s\S]{0,400}?"text":"(\d+:\d+(?::\d+)?)"/g,
    )) {
      const iso = clockToIso(match[2]);
      if (iso) durations.set(match[1], iso);
    }
    if (durations.size === 0) {
      const ids = [...text.matchAll(/\/vi\/([A-Za-z0-9_-]{11})\//g)].map((match) => match[1]);
      const badges = [...text.matchAll(/thumbnailBadgeViewModel":\{"text":"(\d+:\d+(?::\d+)?)"/g)].map(
        (match) => match[1],
      );
      ids.filter((id, index) => ids.indexOf(id) === index).forEach((id, index) => {
        const iso = clockToIso(badges[index] || "");
        if (iso) durations.set(id, iso);
      });
    }
  } catch {
    // Duration can still come from the Shorts page or existing recipe data.
  }
  channelDurationsCache = durations;
  return durations;
}

async function fetchDuration(id, type) {
  const existing = recipeVideoMeta(id);
  if (existing?.duration) return existing.duration;
  const catalogFile = join(root, "videos", `${id}.json`);
  if (existsSync(catalogFile)) {
    const current = JSON.parse(readFileSync(catalogFile, "utf8"));
    if (current.duration) return current.duration;
  }
  if (type === "short") {
    try {
      const { text } = await readText(`https://www.youtube.com/shorts/${id}`);
      const seconds = (text.match(/"lengthSeconds":"(\d+)"/) || [])[1];
      if (seconds) return secondsToIso(seconds);
      const item = (text.match(/itemprop="duration" content="([^"]+)"/) || [])[1];
      if (item) return normalizeIso(item);
    } catch {
      // Fall through to the channel listing.
    }
  }
  const listed = await channelDurations();
  if (listed.has(id)) return listed.get(id);
  return null;
}

function normalizeIso(value) {
  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(value);
  if (!match) return value;
  return secondsToIso(Number(match[1] || 0) * 3600 + Number(match[2] || 0) * 60 + Number(match[3] || 0));
}

async function downloadThumbnail(id) {
  const dest = join(root, "assets", "images", `${id}.jpg`);
  if (existsSync(dest)) return dest;
  const candidates = [
    `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`,
    `https://i.ytimg.com/vi/${id}/sddefault.jpg`,
    `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
  ];
  for (const url of candidates) {
    try {
      const response = await fetchWithRetry(url);
      if (!response.ok) continue;
      const buffer = Buffer.from(await response.arrayBuffer());
      if (buffer.length < 1000 || buffer[0] !== 0xff || buffer[1] !== 0xd8) continue;
      if (!dryRun) writeFileSync(dest, buffer);
      return dest;
    } catch {
      // Try the next thumbnail size.
    }
  }
  throw new Error(`Could not download a thumbnail for ${id}`);
}

function writeVideo(video) {
  const file = join(root, "videos", `${video.id}.json`);
  const body = `${JSON.stringify(video, null, 2)}\n`;
  if (!dryRun) {
    mkdirSync(join(root, "videos"), { recursive: true });
    writeFileSync(file, body);
  }
}

function writeUnavailable(ids) {
  const file = join(root, "videos", "_unavailable.json");
  const body = `${JSON.stringify([...ids].sort(), null, 2)}\n`;
  if (!dryRun) {
    mkdirSync(join(root, "videos"), { recursive: true });
    writeFileSync(file, body);
  }
}

async function buildVideoRecord(entry) {
  const existing = recipeVideoMeta(entry.id);
  const type = existing?.type || (await detectType(entry.id, entry.typeHint));
  const duration = existing?.duration || (await fetchDuration(entry.id, type));
  if (!duration) throw new Error(`No duration for ${entry.id}`);
  await downloadThumbnail(entry.id);
  return {
    id: entry.id,
    title: existing?.title || entry.title,
    url: `https://www.youtube.com/watch?v=${entry.id}`,
    uploadDate: existing?.uploadDate || entry.uploadDate,
    duration,
    type,
    description: existing?.description || shortDescription(entry.title, entry.description),
  };
}

async function metadataFromYouTube(id) {
  const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}&format=json`;
  const { response, text } = await readText(oembedUrl);
  if (!response.ok) throw new Error(`oEmbed ${response.status} for ${id}`);
  const data = JSON.parse(text);
  const type = await detectType(id, null);
  const duration = await fetchDuration(id, type);
  if (!duration) throw new Error(`No duration for ${id}`);
  let uploadDate = new Date().toISOString().slice(0, 10);
  try {
    const page = await readText(`https://www.youtube.com/shorts/${id}`);
    const published = (page.text.match(/"publishDate":"(\d{4}-\d{2}-\d{2})"/) || [])[1];
    if (published) uploadDate = published;
  } catch {
    // Keep the fallback date.
  }
  await downloadThumbnail(id);
  return {
    id,
    title: data.title,
    url: `https://www.youtube.com/watch?v=${id}`,
    uploadDate,
    duration,
    type,
    description: data.title,
  };
}

async function main() {
  const rss = await fetchRss();
  const rssById = new Map(rss.map((entry) => [entry.id, entry]));
  const known = collectKnownIds();
  const unavailable = new Set(loadUnavailable());
  const added = [];
  const removed = [];
  const keptUnknown = [];

  log(`RSS listed ${rss.length} recent videos. Known site ids: ${known.size}.`);
  log(
    `Ids absent from RSS are kept unless availability checks confirm they are gone: ${
      missingFromRssIsNotDeletion([...known], rss.map((entry) => entry.id)).length
    }`,
  );

  for (const entry of rss) {
    const file = join(root, "videos", `${entry.id}.json`);
    if (existsSync(file) && existsSync(join(root, "assets", "images", `${entry.id}.jpg`))) continue;
    const availability = await checkAvailability(entry.id);
    if (availability !== "available") {
      log(`Skipping RSS video ${entry.id}: availability is ${availability}`);
      continue;
    }
    try {
      const video = await buildVideoRecord(entry);
      writeVideo(video);
      unavailable.delete(entry.id);
      added.push(entry.id);
      log(`${dryRun ? "Would add" : "Added"} ${video.type} ${entry.id} (${video.title})`);
    } catch (error) {
      log(`Could not add ${entry.id}: ${error.message}`);
    }
  }

  for (const id of known) {
    if (rssById.has(id) && existsSync(join(root, "videos", `${id}.json`))) continue;
    const availability = await checkAvailability(id);
    if (availability === "unknown") {
      keptUnknown.push(id);
      log(`Keeping ${id}: availability check was inconclusive`);
      continue;
    }
    if (availability === "available") {
      unavailable.delete(id);
      const file = join(root, "videos", `${id}.json`);
      if (!existsSync(file)) {
        try {
          const meta = recipeVideoMeta(id);
          const video = meta
            ? {
                id,
                title: meta.title,
                url: meta.url,
                uploadDate: meta.uploadDate,
                duration: meta.duration,
                type: meta.type,
                description: meta.description,
              }
            : await metadataFromYouTube(id);
          if (!existsSync(join(root, "assets", "images", `${id}.jpg`))) await downloadThumbnail(id);
          writeVideo(video);
          added.push(id);
          log(`${dryRun ? "Would catalog" : "Cataloged"} existing ${video.type} ${id}`);
        } catch (error) {
          log(`Could not catalog ${id}: ${error.message}`);
        }
      }
      continue;
    }
    unavailable.add(id);
    const file = join(root, "videos", `${id}.json`);
    const thumb = join(root, "assets", "images", `${id}.jpg`);
    const hadCatalog = existsSync(file);
    const hadOrphanThumb = existsSync(thumb) && !referencedImages().has(`${id}.jpg`);
    if (hadCatalog && !dryRun) unlinkSync(file);
    if (hadOrphanThumb && !dryRun) unlinkSync(thumb);
    if (hadCatalog || hadOrphanThumb) {
      removed.push(id);
      log(`${dryRun ? "Would remove" : "Removed"} unavailable video ${id}`);
    } else {
      log(`Already marked unavailable: ${id}`);
    }
  }

  writeUnavailable(unavailable);

  log(`Added: ${added.length ? added.join(", ") : "none"}`);
  log(`Removed: ${removed.length ? removed.join(", ") : "none"}`);
  log(`Kept after inconclusive checks: ${keptUnknown.length ? keptUnknown.join(", ") : "none"}`);
  if (dryRun) log("Dry run: no files were written.");
}

const isDirectRun = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isDirectRun) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
