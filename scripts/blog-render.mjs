import { escapeHtml, formatDate, ingredientLine, pageUrl } from "./content.mjs";
import { tagSlug } from "./blog.mjs";
import { documentHtml } from "./render.mjs";

const AFFILIATE_NOTE = "This post contains affiliate links. As an Amazon Associate I earn from qualifying purchases.";

function crumbs(items) {
  const list = items
    .map((item, index) => {
      const last = index === items.length - 1;
      const inner = last
        ? `<span aria-current="page">${escapeHtml(item.label)}</span>`
        : `<a href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a>`;
      return `<li>${inner}</li>`;
    })
    .join("");
  return `<nav class="crumbs" aria-label="Breadcrumb"><ol>${list}</ol></nav>`;
}

function breadcrumbLd(site, items) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.label,
      item: pageUrl(site, item.href),
    })),
  };
}

function pager(basePath, page, pages) {
  if (pages < 2) return "";
  const href = (number) => (number === 1 ? basePath : `${basePath}page/${number}/`);
  const newer = page > 1 ? `<a href="${href(page - 1)}" rel="prev">Newer</a>` : "<span>Newer</span>";
  const older = page < pages ? `<a href="${href(page + 1)}" rel="next">Older</a>` : "<span>Older</span>";
  return `<nav class="pager" aria-label="Articles"><p>${newer}<span>Page ${page} of ${pages}</span>${older}</p></nav>`;
}

const ARROW = `<svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`;

function postCard(post) {
  return `<article class="rcard">
    <a class="rcard-link" href="/blog/${escapeHtml(post.slug)}/">
      <div class="ph">
        <img src="${escapeHtml(post.hero)}" width="1280" height="720" alt="${escapeHtml(post.heroAlt)}" loading="lazy">
        <span class="pill-head mint sm">${escapeHtml(post.category)}</span>
      </div>
      <h3>${escapeHtml(post.title)}</h3>
      <p class="card-meta"><time datetime="${escapeHtml(post.date)}">${escapeHtml(formatDate(post.date))}</time> · ${post.readingMinutes} min read</p>
      <p class="excerpt">${escapeHtml(post.description)}</p>
    </a>
  </article>`;
}

export function latestArticlesHtml(posts) {
  if (!posts.length) return "";
  return `<section class="sect latest-articles" aria-labelledby="latest-articles-heading">
    <div class="wrap">
      <div class="sec-head">
        <h2 id="latest-articles-heading" class="sec-title">Latest articles<i class="brush" aria-hidden="true"></i></h2>
        <a class="btn white sm" href="/blog/">All articles ${ARROW}</a>
      </div>
      <div class="grid3">${posts.slice(0, 3).map(postCard).join("")}</div>
    </div>
  </section>`;
}

function categoryNav(active) {
  const cats = ["Recipes", "Nutrition", "Guides", "Lifestyle", "Ingredients"];
  const all = `<li><a class="pill-head sm${active === "all" ? " yellow" : " mint"}" href="/blog/"${active === "all" ? ' aria-current="page"' : ""}>All</a></li>`;
  const rest = cats
    .map((name) => {
      const current = active === name;
      return `<li><a class="pill-head sm${current ? " yellow" : " mint"}" href="/blog/category/${tagSlug(name)}/"${current ? ' aria-current="page"' : ""}>${escapeHtml(name)}</a></li>`;
    })
    .join("");
  return `<nav class="tag-nav" aria-label="Blog categories"><ul class="tag-list">${all}${rest}</ul></nav>`;
}

export function renderBlogIndex(site, { posts, page, pages, heading, lede, path, activeCategory }) {
  const crumbItems = [
    { label: "Home", href: "/" },
    { label: "Blog", href: "/blog/" },
  ];
  if (path !== "/blog/") crumbItems.push({ label: heading, href: path });
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Blog",
        name: heading,
        description: lede,
        url: pageUrl(site, path),
      },
      {
        "@type": "ItemList",
        itemListElement: posts.map((post, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: pageUrl(site, `/blog/${post.slug}/`),
          name: post.title,
        })),
      },
      breadcrumbLd(site, crumbItems),
    ],
  };
  const main = `<div class="wrap">
    ${crumbs(crumbItems)}
    <header class="page-head">
      <p><span class="pill-head mint sm">Journal</span></p>
      <div class="title-ci"><h1>${escapeHtml(heading)}</h1><i class="brush" aria-hidden="true"></i></div>
      <p class="lede">${escapeHtml(lede)}</p>
    </header>
    ${categoryNav(activeCategory)}
    <div class="grid3 blog-list">
      ${posts.map(postCard).join("") || "<p>No articles in this list yet.</p>"}
    </div>
    ${pager(path, page, pages)}
  </div>`;
  return documentHtml({
    site,
    title: page > 1 ? `${heading}, page ${page} | ${site.name}` : `${heading} | ${site.name}`,
    description: lede,
    canonicalPath: page > 1 ? `${path}page/${page}/` : path,
    image: posts[0]?.hero || site.defaultImage,
    imageAlt: posts[0]?.heroAlt || site.defaultImageAlt,
    ogType: "website",
    jsonLd,
    main,
    current: "blog",
  });
}

function youtubeBlock(id, recipes, videos = [], unavailable = []) {
  if (unavailable.includes(id)) {
    return `<div class="video-block no-print">
    <p class="video-caption">This video is no longer available on YouTube.</p>
  </div>`;
  }
  const match = recipes.find((recipe) => recipe.video.id === id) || videos.find((video) => video.id === id);
  const title = match ? (match.video?.title || match.title) : "Just Vegan Recipes on YouTube";
  return `<div class="video-block no-print">
    <div class="video-frame">
      <iframe src="https://www.youtube-nocookie.com/embed/${escapeHtml(id)}" title="${escapeHtml(`YouTube video: ${title}`)}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
    </div>
    <p class="video-caption"><a href="https://www.youtube.com/watch?v=${escapeHtml(id)}" target="_blank" rel="noopener noreferrer">Watch “${escapeHtml(title)}” on YouTube<span class="sr-only"> (opens in a new tab)</span></a></p>
  </div>`;
}

function linkedRecipeCard(recipe) {
  return `<a class="recipe-link-card" href="/recipes/${escapeHtml(recipe.slug)}/">
    <img src="${escapeHtml(recipe.image)}" width="${recipe.imageWidth}" height="${recipe.imageHeight}" alt="">
    <span>
      <span class="kicker">Recipe</span>
      <strong>${escapeHtml(recipe.title)}</strong>
      <span class="card-meta">${escapeHtml(recipe.totalLabel)} · ${escapeHtml(recipe.yieldLabel)}</span>
      <span class="sr-only">${escapeHtml(recipe.imageAlt)}</span>
    </span>
  </a>`;
}

function linkList(title, items) {
  if (!items.length) return "";
  const rows = items
    .map((item) => `<li><a href="${escapeHtml(item.url)}" target="_blank" rel="sponsored nofollow noopener">${escapeHtml(item.name)}<span class="sr-only"> (opens in a new tab)</span></a>${item.note ? `<span class="card-meta">${escapeHtml(item.note)}</span>` : ""}</li>`)
    .join("");
  return `<section class="shop-list"><h2>${escapeHtml(title)}</h2><ul>${rows}</ul></section>`;
}

function embeddedRecipeHtml(recipe) {
  const groups = new Map();
  for (const ingredient of recipe.ingredients) {
    const name = ingredient.group || "";
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(ingredient);
  }
  const lists = [...groups.entries()]
    .map(([name, items]) => {
      const heading = name ? `<h3>${escapeHtml(name)}</h3>` : "";
      const rows = items
        .map((item) => `<li><span class="amount">${escapeHtml(item.amount || "")}</span> <span class="item">${escapeHtml(item.item)}</span></li>`)
        .join("");
      return `${heading}<ul class="ingredients">${rows}</ul>`;
    })
    .join("");
  const steps = recipe.steps
    .map((step, index) => `<li id="post-step-${index + 1}"><span class="n" aria-hidden="true">${index + 1}</span><p>${escapeHtml(step)}</p></li>`)
    .join("");
  return `<section class="embedded-recipe" id="recipe">
    <h2>${escapeHtml(recipe.title)}</h2>
    <p>${escapeHtml(recipe.description)}</p>
    <p class="card-meta">${escapeHtml(recipe.totalLabel)} · ${escapeHtml(recipe.yield)}</p>
    <h3 class="pill-head yellow sm">Ingredients</h3>
    ${lists}
    <h3 class="pill-head sm">Steps</h3>
    <ol class="steps">${steps}</ol>
  </section>`;
}

function recipeJsonLd(site, post, recipe) {
  const url = pageUrl(site, `/blog/${post.slug}/`);
  return {
    "@type": "Recipe",
    "@id": `${url}#recipe`,
    name: recipe.title,
    description: recipe.description,
    image: [`${site.url}${post.hero}`],
    author: { "@type": "Organization", name: site.name, url: site.channelUrl },
    datePublished: post.date,
    recipeYield: recipe.yieldCount ? [String(recipe.yieldCount), recipe.yield] : recipe.yield,
    recipeIngredient: recipe.ingredients.map((item) => ingredientLine(item)),
    recipeInstructions: recipe.steps.map((step, index) => ({
      "@type": "HowToStep",
      position: index + 1,
      text: step,
    })),
    totalTime: recipe.totalTime,
    suitableForDiet: "https://schema.org/VeganDiet",
    mainEntityOfPage: url,
  };
}

export function renderPost(site, post, recipes, related, videos = [], unavailable = []) {
  const path = `/blog/${post.slug}/`;
  const url = pageUrl(site, path);
  const crumbItems = [
    { label: "Home", href: "/" },
    { label: "Blog", href: "/blog/" },
    { label: post.title, href: path },
  ];
  const graph = [
    {
      "@type": "BlogPosting",
      "@id": `${url}#article`,
      headline: post.title,
      description: post.description,
      image: [`${site.url}${post.hero}`],
      datePublished: post.date,
      author: { "@type": "Organization", name: site.name, url: `${site.url}/` },
      publisher: { "@type": "Organization", name: site.name, url: `${site.url}/` },
      mainEntityOfPage: url,
      articleSection: post.category,
      keywords: post.tags.join(", "),
      inLanguage: "en",
    },
    breadcrumbLd(site, crumbItems),
  ];
  if (post.recipe?.totalTime) graph.push(recipeJsonLd(site, post, post.recipe));
  const linked = post.recipes
    .map((slug) => recipes.find((recipe) => recipe.slug === slug))
    .filter(Boolean);
  const relatedHtml = related.length
    ? `<section class="sect"><div class="sec-head"><h2 class="sec-title">More articles<i class="brush" aria-hidden="true"></i></h2></div><div class="grid3">${related.map(postCard).join("")}</div></section>`
    : "";
  const main = `<article class="post-page">
    <div class="wrap">
      ${crumbs(crumbItems)}
      ${post.affiliate ? `<p class="affiliate-note">${escapeHtml(AFFILIATE_NOTE)}</p>` : ""}
      <header class="page-head">
        <p><a class="pill-head mint sm" href="/blog/category/${tagSlug(post.category)}/">${escapeHtml(post.category)}</a></p>
        <div class="title-ci"><h1>${escapeHtml(post.title)}</h1><i class="brush" aria-hidden="true"></i></div>
        <p class="byline">${escapeHtml(site.name)} · <time datetime="${escapeHtml(post.date)}">${escapeHtml(formatDate(post.date))}</time> · ${post.readingMinutes} min read</p>
        <p class="lede">${escapeHtml(post.description)}</p>
      </header>
      <figure class="hero-photo">
        <img src="${escapeHtml(post.hero)}" width="1280" height="720" alt="${escapeHtml(post.heroAlt)}" fetchpriority="high">
      </figure>
      ${post.youtube.map((id) => youtubeBlock(id, recipes, videos, unavailable)).join("")}
      <div class="post-body">${post.html}</div>
      ${linked.length ? `<section class="related-recipes"><h2>Recipes from the channel</h2><div class="recipe-link-list">${linked.map(linkedRecipeCard).join("")}</div></section>` : ""}
      ${post.recipe ? embeddedRecipeHtml(post.recipe) : ""}
      ${linkList("Kitchen tools", post.tools)}
      ${linkList("Shop this post", post.products)}
      ${relatedHtml}
      <p class="back-link"><a href="/blog/">Back to the blog</a></p>
    </div>
  </article>`;
  return documentHtml({
    site,
    title: `${post.title} | ${site.name}`,
    description: post.description,
    canonicalPath: path,
    image: post.hero,
    imageAlt: post.heroAlt,
    ogType: "article",
    jsonLd: { "@context": "https://schema.org", "@graph": graph },
    main,
    current: "blog",
  });
}

export function renderDisclosure(site) {
  const path = "/disclosure/";
  const description = "Just Vegan Recipes participates in the Amazon Services LLC Associates Program.";
  const crumbItems = [
    { label: "Home", href: "/" },
    { label: "Affiliate disclosure", href: path },
  ];
  const main = `<article class="prose wrap prose-page">
    ${crumbs(crumbItems)}
    <header class="page-head">
      <div class="title-ci"><h1>Affiliate disclosure</h1><i class="brush" aria-hidden="true"></i></div>
    </header>
    <p>Just Vegan Recipes participates in the Amazon Services LLC Associates Program, an affiliate advertising program designed to provide a means for sites to earn advertising fees by advertising and linking to Amazon.com.</p>
    <p>When a link on this site is an affiliate link, Just Vegan Recipes may earn a commission if you buy through it. That does not change the price you pay.</p>
    <p>As an Amazon Associate I earn from qualifying purchases.</p>
  </article>`;
  return documentHtml({
    site,
    title: `Affiliate disclosure | ${site.name}`,
    description,
    canonicalPath: path,
    image: site.defaultImage,
    imageAlt: site.defaultImageAlt,
    ogType: "website",
    jsonLd: {
      "@context": "https://schema.org",
      "@graph": [
        { "@type": "WebPage", name: "Affiliate disclosure", url: pageUrl(site, path), description },
        breadcrumbLd(site, crumbItems),
      ],
    },
    main,
    current: "disclosure",
  });
}

function rfc822(iso) {
  return new Date(`${iso}T00:00:00Z`).toUTCString();
}

export function renderFeed(site, posts) {
  const items = posts.slice(0, 50).map((post) => `    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${pageUrl(site, `/blog/${post.slug}/`)}</link>
      <guid>${pageUrl(site, `/blog/${post.slug}/`)}</guid>
      <pubDate>${rfc822(post.date)}</pubDate>
      <description>${escapeXml(post.description)}</description>
    </item>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${escapeXml(site.name)}</title>
    <link>${site.url}/blog/</link>
    <description>${escapeXml("Articles from Just Vegan Recipes.")}</description>
${items}
  </channel>
</rss>
`;
}

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
