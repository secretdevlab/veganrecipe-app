import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { ingredientLine, loadAll, pageUrl, tagSlug } from "./content.mjs";
import { isAffiliateUrl, loadPosts, parseFrontMatter, tagSlug as blogTag } from "./blog.mjs";
import { renderPost } from "./blog-render.mjs";
import { collectionMustInclude, globalBanned, mustExclude, mustInclude } from "./expectations.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "_site");
const errors = [];

function fail(message) {
  errors.push(message);
}

function decode(html) {
  return html
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'");
}

function read(relativePath) {
  const file = join(out, relativePath);
  if (!existsSync(file)) {
    fail(`missing ${relativePath}`);
    return "";
  }
  return readFileSync(file, "utf8");
}

function extractJsonLd(html) {
  const blocks = [];
  const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
  let match;
  while ((match = re.exec(html))) {
    try {
      blocks.push(JSON.parse(match[1]));
    } catch (error) {
      fail(`JSON-LD did not parse: ${error.message}`);
    }
  }
  return blocks;
}

function nodesOf(data, type) {
  const graph = data["@graph"] || [data];
  return graph.filter((node) => node["@type"] === type);
}

function walkStrings(value, fn) {
  if (typeof value === "string") fn(value);
  else if (Array.isArray(value)) value.forEach((item) => walkStrings(item, fn));
  else if (value && typeof value === "object") Object.values(value).forEach((item) => walkStrings(item, fn));
}

const ALLOWED_HOSTS = new Set([
  "veganrecipe.app",
  "www.youtube.com",
  "www.youtube-nocookie.com",
  "fdc.nal.usda.gov",
  "jissn.biomedcentral.com",
  "schema.org",
  "www.googletagmanager.com",
  "www.amazon.com",
  "amazon.com",
  "amzn.to",
]);

function assertUrls(html, where) {
  const found = new Set();
  for (const match of html.matchAll(/(?:href|src|content)="(https?:\/\/[^"]+)"/g)) found.add(match[1]);
  for (const block of extractJsonLd(html)) {
    walkStrings(block, (value) => {
      if (value.startsWith("http://") || value.startsWith("https://")) found.add(value);
    });
  }
  for (const url of found) {
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      fail(`${where} has an unparseable URL ${url}`);
      continue;
    }
    if (parsed.protocol !== "https:") fail(`${where} uses a non-HTTPS URL ${url}`);
    if (!ALLOWED_HOSTS.has(parsed.hostname)) fail(`${where} links to unexpected host ${parsed.hostname} (${url})`);
  }
}

function assertTemps(text, where) {
  const leftover = text.replace(/\d+°F \(\d+°C\)/g, "");
  if (leftover.includes("°F") || leftover.includes("°C")) {
    fail(`${where} has a temperature that is not Fahrenheit then Celsius`);
  }
}

if (!existsSync(out)) fail("_site is missing. Run node scripts/build.mjs first.");

const { site, recipes, collections, videos, unavailable } = loadAll(root);
const unavailableIds = new Set(unavailable);
const recipeBySlug = new Map(recipes.map((recipe) => [recipe.slug, recipe]));

for (const slug of Object.keys(mustInclude)) {
  if (!recipeBySlug.has(slug)) fail(`seed recipe ${slug} is missing from recipes/`);
}
for (const recipe of recipes) {
  if (!mustInclude[recipe.slug]) fail(`recipe ${recipe.slug} has no lock expectation list`);
}

const home = read("index.html");
const about = read("about/index.html");
const robots = read("robots.txt");
const sitemap = read("sitemap.xml");
const cname = read("CNAME");
const css = read("css/site.css");

if (!home.includes(site.channelUrl)) fail("home page is missing the YouTube channel link");
if (!site.subscribeUrl) fail("site.json is missing subscribeUrl");
if (!home.includes(site.subscribeUrl) || !home.includes("Subscribe on YouTube")) {
  fail("home page is missing the Subscribe on YouTube button");
}
if (!home.includes("Latest Shorts")) fail("home page is missing the latest Shorts section");
if (/faceless|AI-generated|AI generated|stock images|stock photos|Pexels|Pixabay/i.test(about)) {
  fail("about page still mentions a faceless channel, AI, or where the photos come from");
}
if (!about.includes(site.channelUrl)) fail("about page is missing the YouTube channel link");
if (!robots.includes(`Sitemap: ${site.url}/sitemap.xml`) || !robots.includes("Allow: /")) {
  fail("robots.txt must allow crawling and point at the sitemap");
}
if (cname.trim() !== site.domain) fail(`CNAME must be ${site.domain}`);
if (!css.includes("@media print") || !css.includes(".video-block") || !css.includes("prefers-reduced-motion")) {
  fail("stylesheet is missing print or reduced-motion rules");
}
for (const file of ["favicon.ico", "favicon-16.png", "favicon-32.png", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "site.webmanifest", "logo.png", "logo.webp", "logo-2x.png", "logo-2x.webp", "js/home.js"]) {
  if (!existsSync(join(out, file))) fail(`missing built file ${file}`);
}
if (!home.includes('alt="Just Vegan Recipes"') || !home.includes('src="/logo.png"') || !home.includes('href="/"')) {
  fail("home header logo is missing");
}
if (!home.includes('srcset="/logo.png 1x, /logo-2x.png 2x"') || !home.includes('srcset="/logo.webp 1x, /logo-2x.webp 2x"')) {
  fail("header logo is missing 1x and 2x sources");
}
if (css.includes("image-rendering: pixelated") || css.includes("image-rendering: crisp-edges")) {
  fail("header logo uses pixelated rendering");
}
if (!home.includes('href="/favicon.ico"') || !home.includes('href="/site.webmanifest"')) {
  fail("favicon links are missing");
}
if (!home.includes('href="/blog/"') || !home.includes("Latest articles")) fail("home page is missing the blog");
if (!home.includes("As an Amazon Associate I earn from qualifying purchases.")) {
  fail("footer is missing the Amazon Associate line");
}
if (!home.includes('href="/disclosure/"')) fail("footer is missing the disclosure link");
const disclosure = read("disclosure/index.html");
if (!disclosure.includes("Amazon Services LLC Associates Program")) fail("disclosure page is incomplete");
const blogPageDir = join(out, "blog", "page");
const blogIndex = [read("blog/index.html")]
  .concat(existsSync(blogPageDir) ? readdirSync(blogPageDir).map((n) => read(`blog/page/${n}/index.html`)) : [])
  .join("\n");
const blogPost = read("blog/stocking-a-vegan-pantry/index.html");
const feed = read("blog/feed.xml");
if (!blogIndex.includes("Beginner") || !blogIndex.includes("Stocking a Vegan Pantry")) fail("blog index is missing the sample post");
if (!blogPost.includes("youtube-nocookie.com/embed/MwxmAEAeliE")) fail("sample post is missing the YouTube embed");
if (!blogPost.includes("/recipes/chana-masala/")) fail("sample post is missing a recipe link");
if (!blogPost.includes('rel="canonical"')) fail("sample post is missing a canonical URL");
if (!blogPost.includes("BlogPosting")) fail("sample post is missing Article JSON-LD");
if (!feed.includes("<rss") || !feed.includes("stocking-a-vegan-pantry")) fail("blog feed is missing the sample post");
if (/\bAI\b|ai-generated|artificial intelligence/i.test(blogPost)) fail("blog post mentions AI");
const posts = loadPosts(root, recipeBySlug);
if (posts.length < 1) fail("no blog posts were loaded");
const templateRaw = readFileSync(join(root, "content", "blog", "_template.md"), "utf8");
const template = parseFrontMatter(templateRaw);
if (!template.data.products?.length || !template.data.tools?.length || !template.data.recipe?.title) {
  fail("blog template is missing products, tools, or an embedded recipe");
}
const fixtureHtml = renderPost(site, {
  ...posts[0],
  affiliate: true,
  products: [{ name: "Example oats", url: "https://www.amazon.com/dp/EXAMPLE", note: "A note" }],
  tools: [{ name: "Example pot", url: "https://www.amazon.com/dp/EXAMPLE2", note: "" }],
  recipe: template.data.recipe,
  youtube: ["2s23_wuJlMc"],
}, recipes, []);
if (!isAffiliateUrl("https://link.amazon/abc") || !isAffiliateUrl("https://www.link.amazon/item") || !isAffiliateUrl("https://amzn.to/abc") || !isAffiliateUrl("https://www.amazon.com/dp/EXAMPLE")) {
  fail("affiliate detection missed an Amazon host");
}
if (!fixtureHtml.includes('rel="sponsored nofollow noopener"')) fail("affiliate links are missing sponsored rel");
if (!fixtureHtml.includes("Shop this post") || !fixtureHtml.includes("Kitchen tools")) fail("product sections are missing");
if (!fixtureHtml.includes("This post contains affiliate links.")) fail("affiliate disclosure is missing on a post with products");
if (!fixtureHtml.includes('"@type":"Recipe"') && !fixtureHtml.includes('"@type": "Recipe"')) {
  fail("embedded recipe is missing Recipe JSON-LD");
}

const htmlFiles = [];
function collectHtml(dir, prefix = "") {
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const relative = prefix ? `${prefix}/${name.name}` : name.name;
    if (name.isDirectory()) collectHtml(join(dir, name.name), relative);
    else if (name.name.endsWith(".html")) htmlFiles.push(relative);
  }
}
collectHtml(out);

const bannedScan = htmlFiles.map((file) => decode(read(file))).join("\n");
for (const phrase of globalBanned) {
  if (bannedScan.toLowerCase().includes(phrase.toLowerCase())) fail(`published HTML contains "${phrase}"`);
}

for (const recipe of recipes) {
  const relative = `recipes/${recipe.slug}/index.html`;
  const html = read(relative);
  const text = decode(html);
  if (!html.includes(`<link rel="canonical" href="${pageUrl(site, `/recipes/${recipe.slug}/`)}">`)) {
    fail(`${recipe.slug} is missing its canonical URL`);
  }
  for (const key of ["og:title", "og:description", "og:image", "og:url", "og:type", "twitter:card"]) {
    if (!html.includes(`property="${key}"`) && !html.includes(`name="${key}"`)) {
      fail(`${recipe.slug} is missing ${key}`);
    }
  }
  if (unavailableIds.has(recipe.video.id)) {
    if (!html.includes("This video is no longer available on YouTube.")) {
      fail(`${recipe.slug} does not explain that its video is unavailable`);
    }
  } else {
    if (!html.includes(`youtube-nocookie.com/embed/${recipe.video.id}`)) fail(`${recipe.slug} does not embed its video`);
    if (!html.includes(recipe.video.url)) fail(`${recipe.slug} does not link to its YouTube video`);
    const videoAt = html.indexOf(`youtube-nocookie.com/embed/${recipe.video.id}`);
    const ingredientsAt = html.indexOf('id="ingredients"');
    if (videoAt === -1 || ingredientsAt === -1 || videoAt > ingredientsAt) {
      fail(`${recipe.slug} does not place the video near the top, before the ingredients`);
    }
  }
  if (!html.includes(site.subscribeUrl) || !html.includes("Subscribe on YouTube")) {
    fail(`${recipe.slug} is missing the Subscribe on YouTube button`);
  }
  if (!html.includes('onclick="window.print()"')) fail(`${recipe.slug} is missing a print button`);
  if (!html.includes(">Ingredients<") || !html.includes(">Steps<")) fail(`${recipe.slug} is missing ingredients or steps`);
  for (const line of recipe.ingredients.map(ingredientLine)) {
    if (!text.includes(line)) fail(`${recipe.slug} page is missing ingredient "${line}"`);
  }
  recipe.steps.forEach((step, index) => {
    if (!text.includes(step)) fail(`${recipe.slug} page is missing step ${index + 1}`);
  });
  if (!text.includes(recipe.timeSummary)) fail(`${recipe.slug} is missing its time summary`);
  if (recipe.photoCredit && !text.includes(recipe.photoCredit)) fail(`${recipe.slug} is missing its photo credit`);
  for (const phrase of mustInclude[recipe.slug]) {
    if (!text.includes(phrase)) fail(`${recipe.slug} is missing locked text: ${phrase}`);
  }
  for (const phrase of mustExclude[recipe.slug] ?? []) {
    if (text.toLowerCase().includes(phrase.toLowerCase())) fail(`${recipe.slug} includes excluded text: ${phrase}`);
  }
  if (/\bcalories\b/i.test(text) || /\bkcal\b/i.test(text)) fail(`${recipe.slug} invents a calorie figure or mentions calories`);
  assertTemps(text, recipe.slug);
  assertUrls(html, recipe.slug);

  const blocks = extractJsonLd(html);
  if (blocks.length !== 1) fail(`${recipe.slug} should have one JSON-LD block`);
  const block = blocks[0];
  if (block?.["@context"] !== "https://schema.org") fail(`${recipe.slug} JSON-LD @context is wrong`);
  const recipeNodes = block ? nodesOf(block, "Recipe") : [];
  const crumbs = block ? nodesOf(block, "BreadcrumbList") : [];
  if (recipeNodes.length !== 1) fail(`${recipe.slug} JSON-LD needs one Recipe`);
  if (crumbs.length !== 1) fail(`${recipe.slug} JSON-LD needs one BreadcrumbList`);
  const node = recipeNodes[0] || {};
  if (node.name !== recipe.title) fail(`${recipe.slug} JSON-LD name mismatch`);
  if (node.description !== recipe.description) fail(`${recipe.slug} JSON-LD description mismatch`);
  if (node.datePublished !== recipe.datePublished) fail(`${recipe.slug} JSON-LD date mismatch`);
  if (node.totalTime !== recipe.totalTime) fail(`${recipe.slug} JSON-LD totalTime mismatch`);
  const hasPrep = Object.hasOwn(node, "prepTime");
  const hasCook = Object.hasOwn(node, "cookTime");
  if (hasPrep !== hasCook) fail(`${recipe.slug} JSON-LD sets prepTime and cookTime separately`);
  if (recipe.prepTime || recipe.cookTime) {
    if (node.prepTime !== recipe.prepTime || node.cookTime !== recipe.cookTime) {
      fail(`${recipe.slug} JSON-LD prep/cook times do not match`);
    }
  } else if (hasPrep || hasCook) {
    fail(`${recipe.slug} JSON-LD includes a prep or cook time that was not paired in the data`);
  }
  const yieldValues = Array.isArray(node.recipeYield) ? node.recipeYield : [node.recipeYield];
  if (!yieldValues.includes(recipe.yield) || !yieldValues.includes(String(recipe.yieldCount))) {
    fail(`${recipe.slug} JSON-LD recipeYield is missing the count or the yield text`);
  }
  const expectedLines = recipe.ingredients.map(ingredientLine);
  if (JSON.stringify(node.recipeIngredient) !== JSON.stringify(expectedLines)) {
    fail(`${recipe.slug} JSON-LD ingredients do not match the page data`);
  }
  const instructionText = (node.recipeInstructions || []).map((step) => step.text);
  if (JSON.stringify(instructionText) !== JSON.stringify(recipe.steps)) {
    fail(`${recipe.slug} JSON-LD steps do not match the page data`);
  }
  if ((node.recipeInstructions || []).some((step) => /^\s*step\s+\d+/i.test(step.text || ""))) {
    fail(`${recipe.slug} JSON-LD steps include a step number`);
  }
  const imageUrl = node.image?.[0]?.url;
  if (imageUrl !== `${site.url}${recipe.image}`) fail(`${recipe.slug} JSON-LD image URL is wrong`);
  if (unavailableIds.has(recipe.video.id)) {
    if (node.video) fail(`${recipe.slug} JSON-LD still describes an unavailable video`);
  } else {
    if (node.video?.["@type"] !== "VideoObject") fail(`${recipe.slug} JSON-LD is missing VideoObject`);
    if (node.video?.embedUrl !== `https://www.youtube.com/embed/${recipe.video.id}`) {
      fail(`${recipe.slug} JSON-LD embedUrl is wrong`);
    }
    for (const key of ["name", "description", "thumbnailUrl", "uploadDate", "duration"]) {
      if (!node.video?.[key]) fail(`${recipe.slug} JSON-LD video is missing ${key}`);
    }
    if (node.video?.name !== recipe.video.title) fail(`${recipe.slug} JSON-LD video name mismatch`);
    if (node.video?.uploadDate !== recipe.video.uploadDate) fail(`${recipe.slug} JSON-LD uploadDate mismatch`);
    if (node.video?.duration !== recipe.video.duration) fail(`${recipe.slug} JSON-LD video duration mismatch`);
  }
  if (node.author?.name !== site.name) fail(`${recipe.slug} JSON-LD author mismatch`);
  if (node.suitableForDiet !== "https://schema.org/VeganDiet") fail(`${recipe.slug} JSON-LD diet mismatch`);
  if (recipe.nutrition) {
    if (node.nutrition?.proteinContent !== recipe.nutrition.proteinContent) {
      fail(`${recipe.slug} JSON-LD proteinContent mismatch`);
    }
    if (node.nutrition?.calories || node.nutrition?.fatContent || node.nutrition?.carbohydrateContent) {
      fail(`${recipe.slug} JSON-LD includes nutrition that was not locked`);
    }
    if (!text.includes(recipe.nutrition.proteinLabel)) fail(`${recipe.slug} is missing the protein sentence`);
  } else if (node.nutrition) {
    fail(`${recipe.slug} JSON-LD has nutrition that the recipe does not`);
  }
  if (JSON.stringify(node).includes("calories")) fail(`${recipe.slug} JSON-LD mentions calories`);
}

if (collections.length < 1) fail("expected at least one collection page");
for (const collection of collections) {
  const relative = `collections/${collection.slug}/index.html`;
  const html = read(relative);
  const text = decode(html);
  if (unavailableIds.has(collection.video.id)) {
    if (!html.includes("This video is no longer available on YouTube.")) {
      fail("collection page does not explain that its video is unavailable");
    }
  } else if (!html.includes(`youtube-nocookie.com/embed/${collection.video.id}`)) {
    fail("collection page does not embed the long video");
  }
  for (const phrase of collectionMustInclude[collection.slug] || []) {
    if (!text.includes(phrase)) fail(`${collection.slug} is missing locked text: ${phrase}`);
  }
  for (const slug of collection.recipes) {
    if (!html.includes(`/recipes/${slug}/`)) fail(`collection page does not link to ${slug}`);
  }
  const blocks = extractJsonLd(html);
  const page = blocks[0] ? nodesOf(blocks[0], "CollectionPage") : [];
  const list = blocks[0] ? nodesOf(blocks[0], "ItemList") : [];
  if (page.length !== 1 || list.length !== 1) fail("collection JSON-LD needs CollectionPage and ItemList");
  if (unavailableIds.has(collection.video.id)) {
    if (page[0]?.video) fail("collection JSON-LD still describes an unavailable video");
  } else {
    if (page[0]?.video?.["@type"] !== "VideoObject") fail("collection JSON-LD is missing VideoObject");
    if (page[0]?.video?.embedUrl !== `https://www.youtube.com/embed/${collection.video.id}`) {
      fail("collection JSON-LD embedUrl is wrong");
    }
  }
  if (list[0]?.itemListElement?.length !== collection.recipes.length) {
    fail("collection ItemList length does not match the recipes");
  }
  assertUrls(html, collection.slug);
  assertTemps(text, collection.slug);
  if (/\bcalories\b/i.test(text)) fail("collection page mentions calories");
}

const homeBlocks = extractJsonLd(home);
const homeList = homeBlocks[0] ? nodesOf(homeBlocks[0], "ItemList") : [];
const homeSite = homeBlocks[0] ? nodesOf(homeBlocks[0], "WebSite") : [];
if (homeSite.length !== 1) fail("home JSON-LD needs a WebSite");
if (homeList[0]?.itemListElement?.length !== recipes.length) fail("home ItemList does not list every recipe");
if (!home.includes('id="q"') || !home.includes('type="search"')) fail("home page is missing search");
for (const tag of site.tags) {
  const path = `tags/${tagSlug(tag.name)}/index.html`;
  const html = read(path);
  if (!html.includes(`<h1>${tag.name}</h1>`) && !html.includes(`<h1>${tag.name.replaceAll("&", "&amp;")}</h1>`)) {
    fail(`tag page ${tag.name} is missing its heading`);
  }
}

const sitemapLocs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
const expectedLocs = new Set([
  pageUrl(site, "/"),
  pageUrl(site, "/about/"),
  ...recipes.map((recipe) => pageUrl(site, `/recipes/${recipe.slug}/`)),
  ...collections.map((collection) => pageUrl(site, `/collections/${collection.slug}/`)),
  ...videos.filter((video) => !unavailableIds.has(video.id)).map((video) => pageUrl(site, `/videos/${video.id}/`)),
  ...site.tags.map((tag) => pageUrl(site, `/tags/${tagSlug(tag.name)}/`)),
  pageUrl(site, "/blog/"),
  pageUrl(site, "/disclosure/"),
  ...posts.map((post) => pageUrl(site, `/blog/${post.slug}/`)),
  ...[...new Set(posts.map((post) => post.category))].map((category) => pageUrl(site, `/blog/category/${blogTag(category)}/`)),
  ...[...new Set(posts.flatMap((post) => post.tags))].map((tag) => pageUrl(site, `/blog/tag/${blogTag(tag)}/`)),
]);
for (const loc of expectedLocs) {
  if (!sitemapLocs.includes(loc)) fail(`sitemap is missing ${loc}`);
}
if (sitemapLocs.length !== expectedLocs.size) fail("sitemap has unexpected URLs");

for (const recipe of recipes) {
  const imageName = recipe.image.replace(/^\/images\//, "");
  if (!existsSync(join(out, "images", imageName))) {
    fail(`built image missing for ${recipe.slug}: ${recipe.image}`);
  }
}

for (const video of videos) {
  if (unavailableIds.has(video.id)) continue;
  const html = read(`videos/${video.id}/index.html`);
  if (!html.includes(`youtube-nocookie.com/embed/${video.id}`)) fail(`video page ${video.id} does not embed the video`);
  if (!html.includes(video.url)) fail(`video page ${video.id} does not link to YouTube`);
  if (video.type === "short" && !html.includes("is-short")) fail(`video page ${video.id} is not marked as a Short`);
  if (video.type === "long" && html.includes("is-short")) fail(`video page ${video.id} is marked as a Short`);
  if (!existsSync(join(out, "images", `${video.id}.jpg`))) fail(`built thumbnail missing for ${video.id}`);
}

if (htmlFiles.length === 0) fail("no HTML pages were built");

if (errors.length) {
  console.error(`Check failed with ${errors.length} problem${errors.length === 1 ? "" : "s"}:`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log(`Checked ${recipes.length} recipe pages, ${collections.length} collection, ${videos.length} video pages, ${site.tags.length} categories, and JSON-LD.`);
