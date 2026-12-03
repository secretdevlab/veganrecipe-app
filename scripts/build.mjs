import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadAll, pageUrl, tagSlug } from "./content.mjs";
import {
  renderAbout,
  renderCollection,
  renderHome,
  renderNotFound,
  renderRecipe,
  renderRobots,
  renderSitemap,
  renderTag,
} from "./render.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "_site");
const { site, recipes, collections } = loadAll(root);

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, "css"), { recursive: true });
mkdirSync(join(out, "js"), { recursive: true });

function write(relativePath, contents) {
  const file = join(out, relativePath);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, contents);
}

write("index.html", renderHome(site, recipes, collections));
write("about/index.html", renderAbout(site));
write("404.html", renderNotFound(site));

for (const recipe of recipes) {
  const collection = collections.find((item) => item.slug === recipe.collection) ?? null;
  write(`recipes/${recipe.slug}/index.html`, renderRecipe(site, recipe, collection));
}

for (const collection of collections) {
  const members = collection.recipes.map((slug) => recipes.find((recipe) => recipe.slug === slug));
  write(`collections/${collection.slug}/index.html`, renderCollection(site, collection, members));
}

const usedTags = [];
for (const tag of site.tags) {
  const members = recipes.filter((recipe) => recipe.tags.includes(tag.name));
  if (members.length === 0) continue;
  usedTags.push({ tag, members });
  write(`tags/${tagSlug(tag.name)}/index.html`, renderTag(site, tag, members));
}

const latest = recipes.map((recipe) => recipe.datePublished).sort().at(-1);
const urls = [{ path: "/", lastmod: latest }, { path: "/about/", lastmod: latest }];
for (const recipe of recipes) urls.push({ path: `/recipes/${recipe.slug}/`, lastmod: recipe.datePublished });
for (const collection of collections) {
  urls.push({ path: `/collections/${collection.slug}/`, lastmod: collection.datePublished });
}
for (const { tag, members } of usedTags) {
  const lastmod = members.map((recipe) => recipe.datePublished).sort().at(-1);
  urls.push({ path: `/tags/${tagSlug(tag.name)}/`, lastmod });
}

write(
  "sitemap.xml",
  renderSitemap(
    site,
    urls.map((url) => ({ loc: pageUrl(site, url.path), lastmod: url.lastmod })),
  ),
);
write("robots.txt", renderRobots(site));
write("CNAME", `${site.domain}\n`);

cpSync(join(root, "assets", "images"), join(out, "images"), { recursive: true });
cpSync(join(root, "assets", "fonts"), join(out, "fonts"), { recursive: true });
cpSync(join(root, "src", "css", "site.css"), join(out, "css", "site.css"));
cpSync(join(root, "src", "js", "home.js"), join(out, "js", "home.js"));
cpSync(join(root, "assets", "brand", "logo.png"), join(out, "logo.png"));
for (const icon of ["favicon.ico", "favicon-16.png", "favicon-32.png", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "site.webmanifest"]) {
  cpSync(join(root, "assets", "icons", icon), join(out, icon));
}

console.log(`Built ${recipes.length} recipes and ${collections.length} collection page${collections.length === 1 ? "" : "s"} (${urls.length} URLs).`);
