import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadAll, pageUrl, tagSlug } from "./content.mjs";
import { loadPosts, paginate, tagSlug as blogTag } from "./blog.mjs";
import { latestArticlesHtml, renderBlogIndex, renderDisclosure, renderFeed, renderPost } from "./blog-render.mjs";
import {
  renderAbout,
  renderCollection,
  renderHome,
  renderNotFound,
  renderRecipe,
  renderRobots,
  renderSitemap,
  renderTag,
  renderVideo,
} from "./render.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "_site");
const { site, recipes, collections, videos, unavailable } = loadAll(root);
const posts = loadPosts(root, new Set(recipes.map((recipe) => recipe.slug)));

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, "css"), { recursive: true });
mkdirSync(join(out, "js"), { recursive: true });

function write(relativePath, contents) {
  const file = join(out, relativePath);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, contents);
}

write("index.html", renderHome(site, recipes, collections, latestArticlesHtml(posts), videos, unavailable));
write("about/index.html", renderAbout(site));
write("404.html", renderNotFound(site));
write("disclosure/index.html", renderDisclosure(site));

const blogLede = "Practical notes on vegan cooking, groceries, and the recipes from the channel.";
function writeBlogList(basePath, list, heading, lede, activeCategory) {
  const { pages } = paginate(list, 1);
  for (let page = 1; page <= pages; page += 1) {
    const slice = paginate(list, page);
    const relative = page === 1 ? `${basePath}index.html` : `${basePath}page/${page}/index.html`;
    write(relative.replace(/^\//, ""), renderBlogIndex(site, {
      posts: slice.posts,
      page,
      pages,
      heading,
      lede,
      path: basePath,
      activeCategory,
    }));
  }
}
writeBlogList("/blog/", posts, "Blog", blogLede, "all");
const categories = [...new Set(posts.map((post) => post.category))];
for (const category of categories) {
  writeBlogList(
    `/blog/category/${blogTag(category)}/`,
    posts.filter((post) => post.category === category),
    category,
    `${category} articles from Just Vegan Recipes.`,
    category,
  );
}
const blogTags = [...new Set(posts.flatMap((post) => post.tags))];
const blogTagGroups = new Map();
for (const tag of blogTags) {
  const slug = blogTag(tag);
  if (!blogTagGroups.has(slug)) blogTagGroups.set(slug, tag);
}
for (const [slug, tag] of blogTagGroups) {
  writeBlogList(
    `/blog/tag/${slug}/`,
    posts.filter((post) => post.tags.some((item) => blogTag(item) === slug)),
    tag,
    `Articles tagged ${tag}.`,
    null,
  );
}
for (const post of posts) {
  const related = posts.filter((item) => item.slug !== post.slug && item.category === post.category).slice(0, 3);
  write(`blog/${post.slug}/index.html`, renderPost(site, post, recipes, related, videos, unavailable));
}
write("blog/feed.xml", renderFeed(site, posts));

for (const recipe of recipes) {
  const collection = collections.find((item) => item.slug === recipe.collection) ?? null;
  write(`recipes/${recipe.slug}/index.html`, renderRecipe(site, recipe, collection, unavailable));
}

for (const collection of collections) {
  const members = collection.recipes.map((slug) => recipes.find((recipe) => recipe.slug === slug));
  write(`collections/${collection.slug}/index.html`, renderCollection(site, collection, members, unavailable));
}

for (const video of videos) {
  if (unavailable.includes(video.id)) continue;
  write(`videos/${video.id}/index.html`, renderVideo(site, video, recipes, collections));
}

const usedTags = [];
for (const tag of site.tags) {
  const members = recipes.filter((recipe) => recipe.tags.includes(tag.name));
  if (members.length === 0) continue;
  usedTags.push({ tag, members });
  write(`tags/${tagSlug(tag.name)}/index.html`, renderTag(site, tag, members));
}

const latest = recipes.map((recipe) => recipe.datePublished).sort().at(-1);
const urls = [
  { path: "/", lastmod: latest },
  { path: "/about/", lastmod: latest },
  { path: "/disclosure/", lastmod: posts[0]?.date || latest },
  { path: "/blog/", lastmod: posts[0]?.date || latest },
];
for (const post of posts) urls.push({ path: `/blog/${post.slug}/`, lastmod: post.date });
for (const category of categories) {
  const members = posts.filter((post) => post.category === category);
  urls.push({ path: `/blog/category/${blogTag(category)}/`, lastmod: members[0]?.date || latest });
}
for (const [slug] of blogTagGroups) {
  const members = posts.filter((post) => post.tags.some((item) => blogTag(item) === slug));
  urls.push({ path: `/blog/tag/${slug}/`, lastmod: members[0]?.date || latest });
}
for (const recipe of recipes) urls.push({ path: `/recipes/${recipe.slug}/`, lastmod: recipe.datePublished });
for (const collection of collections) {
  urls.push({ path: `/collections/${collection.slug}/`, lastmod: collection.datePublished });
}
for (const video of videos) {
  if (unavailable.includes(video.id)) continue;
  urls.push({ path: `/videos/${video.id}/`, lastmod: video.uploadDate });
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
if (existsSync(join(root, "content", "blog", "images"))) {
  cpSync(join(root, "content", "blog", "images"), join(out, "blog", "images"), { recursive: true });
}
cpSync(join(root, "assets", "fonts"), join(out, "fonts"), { recursive: true });
cpSync(join(root, "assets", "theme"), join(out, "theme"), { recursive: true });
cpSync(join(root, "src", "css", "site.css"), join(out, "css", "site.css"));
cpSync(join(root, "src", "js", "home.js"), join(out, "js", "home.js"));
for (const file of ["logo.png", "logo.webp", "logo-2x.png", "logo-2x.webp"]) {
  cpSync(join(root, "assets", "brand", file), join(out, file));
}
for (const icon of ["favicon.ico", "favicon-16.png", "favicon-32.png", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "site.webmanifest"]) {
  cpSync(join(root, "assets", "icons", icon), join(out, icon));
}

console.log(`Built ${recipes.length} recipes, ${collections.length} collection page${collections.length === 1 ? "" : "s"}, and ${videos.length} video page${videos.length === 1 ? "" : "s"} (${urls.length} URLs).`);
