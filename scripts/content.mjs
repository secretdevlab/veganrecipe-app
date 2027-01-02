import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const ISO_DURATION = /^P(?=\d|T\d)(\d+Y)?(\d+M)?(\d+W)?(\d+D)?(T(\d+H)?(\d+M)?(\d+S)?)?$/;
const TEMPERATURE = /^\d+°F \(\d+°C\)$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const BANNED_PHRASES = [
  "our own recipe",
  "our version",
  "house recipe",
  "our own",
  "builds muscle",
  "complete protein",
  "clinically proven",
  "creamy pesto",
];

const BANNED_HOSTS = [
  "itdoesnttastelikechicken.com",
  "minimalistbaker.com",
  "teodoravegan.com",
  "livingwellwithnic.com",
  "natteats.com",
  "allrecipes.com",
  "seriouseats.com",
  "bbcgoodfood.com",
  "bonappetit.com",
];

export const RECIPE_KEYS = new Set([
  "slug",
  "title",
  "description",
  "datePublished",
  "yield",
  "yieldLabel",
  "yieldCount",
  "prepTime",
  "prepLabel",
  "cookTime",
  "cookLabel",
  "totalTime",
  "totalLabel",
  "timeSummary",
  "temperatures",
  "tags",
  "cuisine",
  "category",
  "keywords",
  "ingredients",
  "steps",
  "notes",
  "nutrition",
  "video",
  "collection",
  "seriesOrder",
  "image",
  "imageAlt",
  "imageWidth",
  "imageHeight",
  "photoCredit",
]);

const VIDEO_KEYS = new Set(["id", "title", "url", "uploadDate", "duration", "type", "description"]);
const INGREDIENT_KEYS = new Set(["group", "amount", "item", "note"]);
const NUTRITION_KEYS = new Set(["proteinLabel", "proteinContent", "scope", "caveat", "sources"]);
const SOURCE_KEYS = new Set(["fdcId", "name", "amount", "url"]);
const COLLECTION_KEYS = new Set([
  "slug",
  "title",
  "description",
  "datePublished",
  "image",
  "imageAlt",
  "photoCredit",
  "video",
  "recipes",
  "proteinNote",
  "generalNote",
  "generalNoteUrl",
  "generalNoteLinkLabel",
  "photoCredits",
]);

export function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function jsonLdScript(data) {
  const json = JSON.stringify(data).replaceAll("<", "\\u003c");
  return `<script type="application/ld+json">${json}</script>`;
}

export function formatDate(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  return `${months[month - 1]} ${day}, ${year}`;
}

export function tagSlug(name) {
  return name
    .toLowerCase()
    .replaceAll("&", " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function pageUrl(site, path) {
  if (path === "/") return `${site.url}/`;
  return `${site.url}${path.endsWith("/") ? path : `${path}/`}`;
}

export function ingredientLine(ingredient) {
  return [ingredient.amount, ingredient.item].filter(Boolean).join(" ");
}

export function compareRecipes(a, b) {
  if (a.datePublished !== b.datePublished) return b.datePublished.localeCompare(a.datePublished);
  const aOrder = a.seriesOrder ?? -1;
  const bOrder = b.seriesOrder ?? -1;
  if (aOrder !== bOrder) return aOrder - bOrder;
  return a.title.localeCompare(b.title);
}

function fail(message) {
  throw new Error(message);
}

function assertKeys(object, allowed, where) {
  for (const key of Object.keys(object)) {
    if (!allowed.has(key)) fail(`${where} has unknown field "${key}"`);
  }
}

function walkStrings(value, fn) {
  if (typeof value === "string") fn(value);
  else if (Array.isArray(value)) value.forEach((item) => walkStrings(item, fn));
  else if (value && typeof value === "object") {
    for (const item of Object.values(value)) walkStrings(item, fn);
  }
}

function assertPublicCopy(value, where) {
  walkStrings(value, (text) => {
    const lower = text.toLowerCase();
    for (const phrase of BANNED_PHRASES) {
      if (lower.includes(phrase)) fail(`${where} contains the banned phrase "${phrase}"`);
    }
    for (const host of BANNED_HOSTS) {
      if (lower.includes(host)) fail(`${where} links or names ${host}`);
    }
    if (lower.includes("mori-nu") || text.includes("/workspace/") || lower.includes("recipe_lock")) {
      fail(`${where} contains internal source material`);
    }
  });
}

function assertTemperatureText(text, where) {
  const leftover = text.replace(/\d+°F \(\d+°C\)/g, "");
  if (leftover.includes("°F") || leftover.includes("°C")) {
    fail(`${where} has a temperature that is not written as Fahrenheit then Celsius, like 400°F (200°C)`);
  }
}

function assertIso(value, where) {
  if (!ISO_DURATION.test(value)) fail(`${where} must be an ISO 8601 duration, got ${value}`);
}

function readJsonFiles(directory) {
  if (!existsSync(directory)) return [];
  return readdirSync(directory)
    .filter((name) => name.endsWith(".json") && !name.startsWith("_"))
    .sort()
    .map((name) => ({ name, data: JSON.parse(readFileSync(join(directory, name), "utf8")) }));
}

function normalizeVideo(video, where) {
  if (!video || typeof video !== "object") fail(`${where} is missing video`);
  assertKeys(video, VIDEO_KEYS, where);
  for (const key of VIDEO_KEYS) {
    if (typeof video[key] !== "string" || !video[key].trim()) fail(`${where}.${key} is required`);
  }
  if (!VIDEO_ID.test(video.id)) fail(`${where}.id must be an 11-character YouTube id`);
  if (video.url !== `https://www.youtube.com/watch?v=${video.id}`) {
    fail(`${where}.url must be the YouTube watch URL for ${video.id}`);
  }
  if (!DATE.test(video.uploadDate)) fail(`${where}.uploadDate must be YYYY-MM-DD`);
  assertIso(video.duration, `${where}.duration`);
  if (video.type !== "short" && video.type !== "long") fail(`${where}.type must be "short" or "long"`);
  return video;
}

function normalizeNutrition(nutrition, where) {
  if (nutrition == null) return null;
  assertKeys(nutrition, NUTRITION_KEYS, where);
  for (const key of ["proteinLabel", "proteinContent", "scope", "caveat"]) {
    if (typeof nutrition[key] !== "string" || !nutrition[key].trim()) fail(`${where}.${key} is required`);
  }
  if (!nutrition.proteinLabel.toLowerCase().startsWith("about ")) {
    fail(`${where}.proteinLabel must start with "about"`);
  }
  if (nutrition.proteinLabel.toLowerCase().includes("exactly")) {
    fail(`${where}.proteinLabel must not say exactly`);
  }
  if (!/^\d+ g$/.test(nutrition.proteinContent)) {
    fail(`${where}.proteinContent must look like "33 g"`);
  }
  if (!Array.isArray(nutrition.sources) || nutrition.sources.length === 0) {
    fail(`${where}.sources must list the USDA records`);
  }
  for (const source of nutrition.sources) {
    assertKeys(source, SOURCE_KEYS, `${where}.sources`);
    for (const key of SOURCE_KEYS) {
      if (typeof source[key] !== "string" || !source[key].trim()) fail(`${where} source ${key} is required`);
    }
    if (!/^\d+$/.test(source.fdcId)) fail(`${where} FDC id must be numeric`);
    const expected = `https://fdc.nal.usda.gov/food-details/${source.fdcId}/nutrients`;
    if (source.url !== expected) fail(`${where} USDA URL does not match FDC ${source.fdcId}`);
  }
  return nutrition;
}

function normalizeRecipe(raw, fileName, site, root) {
  assertKeys(raw, RECIPE_KEYS, fileName);
  const required = [
    "slug", "title", "description", "datePublished", "yield", "yieldCount",
    "totalTime", "totalLabel", "timeSummary", "tags", "category", "keywords",
    "ingredients", "steps", "video", "image", "imageAlt",
  ];
  for (const key of required) {
    if (raw[key] == null || raw[key] === "") fail(`${fileName} is missing ${key}`);
  }
  if (raw.slug !== fileName.replace(/\.json$/, "")) fail(`${fileName} slug must match the file name`);
  if (!SLUG.test(raw.slug)) fail(`${fileName} slug must be lowercase words separated by hyphens`);
  if (!DATE.test(raw.datePublished)) fail(`${fileName} datePublished must be YYYY-MM-DD`);
  if (!Number.isInteger(raw.yieldCount) || raw.yieldCount < 1) fail(`${fileName} yieldCount must be a positive integer`);
  assertIso(raw.totalTime, `${fileName} totalTime`);
  if (Boolean(raw.prepTime) !== Boolean(raw.cookTime)) {
    fail(`${fileName} must set both prepTime and cookTime, or neither. Use labels plus totalTime when only one is known.`);
  }
  if (raw.prepTime) assertIso(raw.prepTime, `${fileName} prepTime`);
  if (raw.cookTime) assertIso(raw.cookTime, `${fileName} cookTime`);
  for (const label of ["prepLabel", "cookLabel", "totalLabel", "yieldLabel"]) {
    if (raw[label] != null && (typeof raw[label] !== "string" || !raw[label].trim())) {
      fail(`${fileName} ${label} must be a non-empty string when set`);
    }
  }

  const tagNames = new Set(site.tags.map((tag) => tag.name));
  if (!Array.isArray(raw.tags) || raw.tags.length === 0) fail(`${fileName} needs at least one tag`);
  for (const tag of raw.tags) {
    if (!tagNames.has(tag)) fail(`${fileName} has unknown tag "${tag}". Add it to site.json to create a category.`);
  }

  if (!Array.isArray(raw.keywords) || raw.keywords.length === 0) fail(`${fileName} needs keywords`);
  if (!raw.keywords.some((keyword) => keyword.toLowerCase() === "vegan")) {
    fail(`${fileName} keywords must include vegan`);
  }
  for (const keyword of raw.keywords) {
    if (keyword.toLowerCase() === raw.category.toLowerCase()) {
      fail(`${fileName} keyword "${keyword}" repeats recipeCategory`);
    }
    if (raw.cuisine && keyword.toLowerCase() === raw.cuisine.toLowerCase()) {
      fail(`${fileName} keyword "${keyword}" repeats recipeCuisine`);
    }
  }

  if (!Array.isArray(raw.ingredients) || raw.ingredients.length === 0) fail(`${fileName} needs ingredients`);
  for (const ingredient of raw.ingredients) {
    assertKeys(ingredient, INGREDIENT_KEYS, `${fileName} ingredient`);
    if (typeof ingredient.amount !== "string") fail(`${fileName} ingredient amount must be a string`);
    if (typeof ingredient.item !== "string" || !ingredient.item.trim()) fail(`${fileName} ingredient item is required`);
    if (ingredient.note != null && typeof ingredient.note !== "string") fail(`${fileName} ingredient note must be a string`);
    if (ingredient.group != null && typeof ingredient.group !== "string") fail(`${fileName} ingredient group must be a string`);
  }
  if (!Array.isArray(raw.steps) || raw.steps.length === 0) fail(`${fileName} needs steps`);
  raw.steps.forEach((step, index) => {
    if (typeof step !== "string" || !step.trim()) fail(`${fileName} step ${index + 1} is empty`);
    if (/^\s*(step\s*)?\d+[\).\s]/i.test(step)) fail(`${fileName} step ${index + 1} should not start with a step number`);
  });

  const temperatures = raw.temperatures ?? [];
  if (!Array.isArray(temperatures)) fail(`${fileName} temperatures must be an array`);
  for (const temperature of temperatures) {
    if (!TEMPERATURE.test(temperature)) {
      fail(`${fileName} temperature "${temperature}" must look like 400°F (200°C)`);
    }
  }
  const prose = [raw.timeSummary, ...raw.steps, ...(raw.notes ?? [])].join("\n");
  for (const temperature of temperatures) {
    if (!prose.includes(temperature)) fail(`${fileName} lists ${temperature} but the steps do not use it`);
  }
  assertTemperatureText(prose, fileName);
  assertTemperatureText(raw.description, `${fileName} description`);

  const video = normalizeVideo(raw.video, `${fileName} video`);
  assertImagePath(raw.image, fileName, root);

  if (Boolean(raw.collection) !== Boolean(raw.seriesOrder)) {
    fail(`${fileName} collection and seriesOrder must be set together`);
  }
  if (raw.seriesOrder != null && (!Number.isInteger(raw.seriesOrder) || raw.seriesOrder < 1)) {
    fail(`${fileName} seriesOrder must be a positive integer`);
  }

  assertPublicCopy(raw, fileName);

  return {
    ...raw,
    yieldLabel: raw.yieldLabel || raw.yield,
    temperatures,
    notes: raw.notes ?? [],
    cuisine: raw.cuisine ?? null,
    prepTime: raw.prepTime ?? null,
    prepLabel: raw.prepLabel ?? null,
    cookTime: raw.cookTime ?? null,
    cookLabel: raw.cookLabel ?? null,
    collection: raw.collection ?? null,
    seriesOrder: raw.seriesOrder ?? null,
    photoCredit: raw.photoCredit ?? null,
    nutrition: normalizeNutrition(raw.nutrition, `${fileName} nutrition`),
    imageWidth: raw.imageWidth ?? site.imageWidth,
    imageHeight: raw.imageHeight ?? site.imageHeight,
  };
}

function assertImagePath(image, where, root) {
  if (typeof image !== "string" || !/^\/images\/[A-Za-z0-9._-]+\.jpg$/.test(image)) {
    fail(`${where} image must be a path like /images/dish.jpg`);
  }
  const imageFile = join(root, "assets", image.slice(1));
  if (!existsSync(imageFile)) fail(`${where} is missing ${imageFile}`);
}

function normalizeCatalogVideo(raw, fileName, root) {
  const video = normalizeVideo(raw, fileName);
  if (video.id !== fileName.replace(/\.json$/, "")) fail(`${fileName} id must match the file name`);
  const imageFile = join(root, "assets", "images", `${video.id}.jpg`);
  if (!existsSync(imageFile)) fail(`${fileName} is missing ${imageFile}`);
  assertPublicCopy(video, fileName);
  return video;
}

function loadUnavailable(root) {
  const file = join(root, "videos", "_unavailable.json");
  if (!existsSync(file)) return [];
  const data = JSON.parse(readFileSync(file, "utf8"));
  if (!Array.isArray(data)) fail("videos/_unavailable.json must be an array of video ids");
  for (const id of data) {
    if (!VIDEO_ID.test(id)) fail(`videos/_unavailable.json has an invalid id ${id}`);
  }
  return data;
}

function normalizeCollection(raw, fileName, recipes) {
  assertKeys(raw, COLLECTION_KEYS, fileName);
  const required = [
    "slug", "title", "description", "datePublished", "image", "imageAlt", "video",
    "recipes", "proteinNote", "generalNote", "generalNoteUrl", "generalNoteLinkLabel", "photoCredits",
  ];
  for (const key of required) {
    if (raw[key] == null || raw[key] === "") fail(`${fileName} is missing ${key}`);
  }
  if (raw.slug !== fileName.replace(/\.json$/, "")) fail(`${fileName} slug must match the file name`);
  if (!SLUG.test(raw.slug)) fail(`${fileName} slug is invalid`);
  if (!DATE.test(raw.datePublished)) fail(`${fileName} datePublished must be YYYY-MM-DD`);
  const video = normalizeVideo(raw.video, `${fileName} video`);
  if (video.type !== "long") fail(`${fileName} is a multi-recipe video and should use video type "long"`);
  if (raw.image !== `/images/${video.id}.jpg`) fail(`${fileName} image must be /images/${video.id}.jpg`);
  if (!Array.isArray(raw.recipes) || raw.recipes.length < 2) {
    fail(`${fileName} must list at least two recipe slugs`);
  }
  raw.recipes.forEach((slug, index) => {
    const recipe = recipes.find((item) => item.slug === slug);
    if (!recipe) fail(`${fileName} lists unknown recipe ${slug}`);
    if (recipe.collection !== raw.slug) fail(`${slug} must set collection to ${raw.slug}`);
    if (recipe.seriesOrder !== index + 1) {
      fail(`${slug} seriesOrder must be ${index + 1} to match ${fileName}`);
    }
    for (const key of ["id", "title", "url", "uploadDate", "duration", "type"]) {
      if (recipe.video[key] !== video[key]) fail(`${slug} video.${key} must match the collection`);
    }
  });
  const members = recipes.filter((recipe) => recipe.collection === raw.slug).map((recipe) => recipe.slug);
  for (const slug of members) {
    if (!raw.recipes.includes(slug)) fail(`${fileName} is missing recipe ${slug}`);
  }
  if (!Array.isArray(raw.photoCredits) || raw.photoCredits.length === 0) {
    fail(`${fileName} needs photoCredits`);
  }
  assertPublicCopy(raw, fileName);
  assertTemperatureText(`${raw.description}\n${raw.proteinNote}\n${raw.generalNote}`, fileName);
  return { ...raw, photoCredit: raw.photoCredit ?? null, video };
}

export function loadSite(root) {
  const site = JSON.parse(readFileSync(join(root, "site.json"), "utf8"));
  if (!site.tags?.length) fail("site.json needs tags");
  const slugs = new Set();
  for (const tag of site.tags) {
    if (!tag.name || !tag.description) fail("each tag needs a name and description");
    const slug = tagSlug(tag.name);
    if (slugs.has(slug)) fail(`tag slug collision for ${tag.name}`);
    slugs.add(slug);
  }
  return site;
}

export function loadAll(root) {
  const site = loadSite(root);
  const recipes = readJsonFiles(join(root, "recipes")).map(({ name, data }) =>
    normalizeRecipe(data, name, site, root),
  );
  const slugs = new Set();
  for (const recipe of recipes) {
    if (slugs.has(recipe.slug)) fail(`duplicate recipe slug ${recipe.slug}`);
    slugs.add(recipe.slug);
  }
  const byVideo = new Map();
  for (const recipe of recipes) {
    const group = byVideo.get(recipe.video.id) ?? [];
    group.push(recipe);
    byVideo.set(recipe.video.id, group);
  }
  for (const [videoId, group] of byVideo) {
    if (group.length > 1) {
      const collection = group[0].collection;
      if (!collection || group.some((recipe) => recipe.collection !== collection)) {
        fail(`video ${videoId} is shared, so those recipes need the same collection`);
      }
    }
  }
  const collections = readJsonFiles(join(root, "collections")).map(({ name, data }) =>
    normalizeCollection(data, name, recipes),
  );
  for (const recipe of recipes) {
    if (recipe.collection && !collections.some((collection) => collection.slug === recipe.collection)) {
      fail(`${recipe.slug} points at missing collection ${recipe.collection}`);
    }
  }
  const videos = readJsonFiles(join(root, "videos"))
    .map(({ name, data }) => normalizeCatalogVideo(data, name, root))
    .sort((a, b) => b.uploadDate.localeCompare(a.uploadDate) || a.title.localeCompare(b.title));
  const videoIds = new Set();
  for (const video of videos) {
    if (videoIds.has(video.id)) fail(`duplicate catalog video ${video.id}`);
    videoIds.add(video.id);
  }
  const unavailable = loadUnavailable(root);
  return {
    site,
    recipes: recipes.sort(compareRecipes),
    collections,
    videos,
    unavailable,
  };
}
