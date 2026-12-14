import {
  escapeHtml,
  formatDate,
  ingredientLine,
  jsonLdScript,
  pageUrl,
  tagSlug,
} from "./content.mjs";

function externalLink(href, label) {
  return `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}<span class="sr-only"> (opens in a new tab)</span></a>`;
}

function absoluteImage(site, imagePath) {
  return `${site.url}${imagePath}`;
}

export function documentHtml({
  site,
  title,
  description,
  canonicalPath,
  image,
  imageAlt,
  ogType,
  jsonLd,
  main,
  current,
  includeSearchScript = false,
}) {
  const canonical = pageUrl(site, canonicalPath);
  const imageUrl = absoluteImage(site, image);
  const recipesCurrent = current === "recipes" ? ` aria-current="page"` : "";
  const aboutCurrent = current === "about" ? ` aria-current="page"` : "";
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-09VE7E6WWZ"></script>
  <script>window.dataLayer = window.dataLayer || [];function gtag(){dataLayer.push(arguments);}gtag('js', new Date());gtag('config', 'G-09VE7E6WWZ');</script>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="p:domain_verify" content="2dfdd7f90232017d816194aea26f90b0"/>
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="${escapeHtml(canonical)}">
  <meta name="theme-color" content="#f8fbf6">
  <meta property="og:site_name" content="${escapeHtml(site.name)}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta property="og:type" content="${escapeHtml(ogType)}">
  <meta property="og:image" content="${escapeHtml(imageUrl)}">
  <meta property="og:image:width" content="${site.imageWidth}">
  <meta property="og:image:height" content="${site.imageHeight}">
  <meta property="og:image:alt" content="${escapeHtml(imageAlt)}">
  <meta property="og:locale" content="en_US">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${escapeHtml(imageUrl)}">
  <meta name="twitter:image:alt" content="${escapeHtml(imageAlt)}">
  <link rel="icon" href="/favicon.ico" sizes="any">
  <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">
  <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16.png">
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
  <link rel="manifest" href="/site.webmanifest">
  <link rel="preload" href="/fonts/fraunces-700.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/fonts/outfit-400.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/css/site.css">
  <link rel="alternate" type="application/rss+xml" title="${escapeHtml(`${site.name} articles`)}" href="${escapeHtml(`${site.url}/blog/feed.xml`)}">
  ${jsonLdScript(jsonLd)}
</head>
<body>
  <a class="skip" href="#content">Skip to content</a>
  <header class="site-header no-print">
    <div class="wrap header-inner">
      <a class="brand" href="/"><picture><source type="image/webp" srcset="/logo.webp 1x, /logo-2x.webp 2x"><img class="brand-logo" src="/logo.png" srcset="/logo.png 1x, /logo-2x.png 2x" width="100" height="72" alt="Just Vegan Recipes"></picture></a>
      <nav aria-label="Primary">
        <a href="/"${recipesCurrent}>Recipes</a>
        <a href="/blog/"${current === "blog" ? ' aria-current="page"' : ""}>Blog</a>
        <a href="/about/"${aboutCurrent}>About</a>
        ${externalLink(site.channelUrl, "YouTube")}
      </nav>
    </div>
  </header>
  <main id="content">
    ${main}
  </main>
  <footer class="site-footer no-print">
    <div class="wrap footer-inner">
      <p><strong>${escapeHtml(site.name)}</strong></p>
      <p>As an Amazon Associate I earn from qualifying purchases.</p>
      <p>${externalLink(site.channelUrl, "YouTube channel")} · <a href="/about/">About this site</a> · <a href="/disclosure/">Affiliate disclosure</a></p>
    </div>
  </footer>
  ${includeSearchScript ? `<script src="/js/home.js" defer></script>` : ""}
</body>
</html>
`;
}

function breadcrumbs(items) {
  const list = items
    .map((item, index) => {
      const last = index === items.length - 1;
      const inner = last || !item.href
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
      item: pageUrl(site, item.href || item.path),
    })),
  };
}

function tagLinks(tags) {
  return `<ul class="tag-list">${tags
    .map((tag) => `<li><a href="/tags/${tagSlug(tag)}/">${escapeHtml(tag)}</a></li>`)
    .join("")}</ul>`;
}

function videoFrame(video, { related = false } = {}) {
  const short = video.type === "short" ? " is-short" : "";
  const src = `https://www.youtube-nocookie.com/embed/${video.id}`;
  const label = related ? `<p class="kicker">More from the channel</p>` : "";
  return `<div class="video-block no-print">
    ${label}
    <div class="video-frame${short}">
      <iframe src="${escapeHtml(src)}" title="${escapeHtml(`YouTube video: ${video.title}`)}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
    </div>
    <p class="video-caption">${externalLink(video.url, `Watch “${video.title}” on YouTube`)}</p>
  </div>`;
}

function stat(label, value) {
  if (!value) {
    return `<div class="stat"><span class="stat-label">${escapeHtml(label)}</span><span class="stat-value" aria-label="Not listed separately">—</span></div>`;
  }
  return `<div class="stat"><span class="stat-label">${escapeHtml(label)}</span><span class="stat-value">${escapeHtml(value)}</span></div>`;
}

function ingredientList(ingredients) {
  const groups = [];
  for (const ingredient of ingredients) {
    const name = ingredient.group || "";
    const last = groups[groups.length - 1];
    if (!last || last.name !== name) groups.push({ name, items: [ingredient] });
    else last.items.push(ingredient);
  }
  return groups
    .map((group) => {
      const heading = group.name ? `<h3>${escapeHtml(group.name)}</h3>` : "";
      const items = group.items
        .map((ingredient) => {
          const amount = ingredient.amount
            ? `<span class="amount">${escapeHtml(ingredient.amount)}</span>`
            : "";
          const note = ingredient.note ? `<span class="ingredient-note">${escapeHtml(ingredient.note)}</span>` : "";
          const className = ingredient.amount ? "" : ` class="no-amount"`;
          return `<li${className}>${amount}<span class="item">${escapeHtml(ingredient.item)}${note}</span></li>`;
        })
        .join("");
      return `${heading}<ul class="ingredients">${items}</ul>`;
    })
    .join("");
}

function recipeJsonLd(site, recipe, crumbItems) {
  const url = pageUrl(site, `/recipes/${recipe.slug}/`);
  const imageUrl = absoluteImage(site, recipe.image);
  const node = {
    "@type": "Recipe",
    "@id": `${url}#recipe`,
    name: recipe.title,
    image: [
      {
        "@type": "ImageObject",
        url: imageUrl,
        width: recipe.imageWidth,
        height: recipe.imageHeight,
      },
    ],
    author: {
      "@type": "Organization",
      name: site.name,
      url: site.channelUrl,
    },
    datePublished: recipe.datePublished,
    description: recipe.description,
    recipeYield: [String(recipe.yieldCount), recipe.yield],
    recipeCategory: recipe.category,
    keywords: recipe.keywords.join(", "),
    recipeIngredient: recipe.ingredients.map(ingredientLine),
    recipeInstructions: recipe.steps.map((step, index) => ({
      "@type": "HowToStep",
      position: index + 1,
      text: step,
      url: `${url}#step-${index + 1}`,
    })),
    totalTime: recipe.totalTime,
    suitableForDiet: "https://schema.org/VeganDiet",
    inLanguage: "en",
    mainEntityOfPage: url,
  };
  if (recipe.video) {
    node.video = {
      "@type": "VideoObject",
      name: recipe.video.title,
      description: recipe.video.description,
      thumbnailUrl: [imageUrl],
      uploadDate: recipe.video.uploadDate,
      duration: recipe.video.duration,
      embedUrl: `https://www.youtube.com/embed/${recipe.video.id}`,
    };
  }
  if (recipe.prepTime && recipe.cookTime) {
    node.prepTime = recipe.prepTime;
    node.cookTime = recipe.cookTime;
  }
  if (recipe.cuisine) node.recipeCuisine = recipe.cuisine;
  if (recipe.nutrition) {
    node.nutrition = {
      "@type": "NutritionInformation",
      proteinContent: recipe.nutrition.proteinContent,
    };
  }
  return {
    "@context": "https://schema.org",
    "@graph": [node, breadcrumbLd(site, crumbItems)],
  };
}

function nutritionBlock(nutrition) {
  if (!nutrition) return "";
  const sources = nutrition.sources
    .map((source) => {
      const link = externalLink(source.url, source.name);
      return `<li>${link} <span class="fdc">FDC ${escapeHtml(source.fdcId)}</span> — ${escapeHtml(source.amount)}</li>`;
    })
    .join("");
  return `<section class="protein-block" id="protein">
    <h2>Protein</h2>
    <p><strong>${escapeHtml(nutrition.proteinLabel)}</strong> ${escapeHtml(nutrition.scope)}. ${escapeHtml(nutrition.caveat)}</p>
    <details class="usda">
      <summary>USDA references for this figure</summary>
      <ul>${sources}</ul>
      <p>Records: ${externalLink("https://fdc.nal.usda.gov/", "USDA FoodData Central")}.</p>
    </details>
  </section>`;
}

export function renderRecipe(site, recipe, collection) {
  const crumbItems = [
    { label: "Home", href: "/" },
    ...(collection
      ? [{ label: collection.title, href: `/collections/${collection.slug}/` }]
      : []),
    { label: recipe.title, href: `/recipes/${recipe.slug}/`, path: `/recipes/${recipe.slug}/` },
  ];
  const series = collection
    ? `<p class="series-link">Part of <a href="/collections/${escapeHtml(collection.slug)}/">${escapeHtml(collection.title)}</a>.</p>`
    : "";
  const notes = recipe.notes.length
    ? `<section class="notes" id="notes"><h2>Notes</h2><ul>${recipe.notes
        .map((note) => `<li>${escapeHtml(note)}</li>`)
        .join("")}</ul></section>`
    : "";
  const credit = recipe.photoCredit ? `<figcaption class="photo-credit">${escapeHtml(recipe.photoCredit)}</figcaption>` : "";
  const main = `<article class="recipe wrap">
    <p class="print-url">${escapeHtml(pageUrl(site, `/recipes/${recipe.slug}/`))}</p>
    ${breadcrumbs(crumbItems)}
    <header class="recipe-head">
      ${series}
      <h1>${escapeHtml(recipe.title)}</h1>
      <p class="byline">${escapeHtml(site.name)} · <time datetime="${escapeHtml(recipe.datePublished)}">${escapeHtml(formatDate(recipe.datePublished))}</time></p>
      <p class="lede">${escapeHtml(recipe.description)}</p>
      ${tagLinks(recipe.tags)}
    </header>
    <div class="stats" aria-label="Time and yield">
      ${stat("Prep", recipe.prepLabel)}
      ${stat("Cook", recipe.cookLabel)}
      ${stat("Total", recipe.totalLabel)}
      ${stat("Yield", recipe.yieldLabel)}
      ${recipe.nutrition ? stat("Protein", `about ${recipe.nutrition.proteinContent}`) : ""}
    </div>
    <p class="time-summary">${escapeHtml(recipe.timeSummary)}</p>
    <p class="no-print"><button class="print-btn" type="button" onclick="window.print()">Print recipe</button></p>
    <nav class="jump no-print" aria-label="On this page">
      <a href="#ingredients">Ingredients</a>
      <a href="#steps">Steps</a>
      ${recipe.nutrition ? `<a href="#protein">Protein</a>` : ""}
    </nav>
    <figure class="hero-photo">
      <img src="${escapeHtml(recipe.image)}" width="${recipe.imageWidth}" height="${recipe.imageHeight}" alt="${escapeHtml(recipe.imageAlt)}" fetchpriority="high">
      ${credit}
    </figure>
    ${recipe.video ? videoFrame(recipe.video) : videoFrame(recipe.relatedVideo, { related: true })}
    <div class="recipe-columns">
      <section class="ingredients-panel" id="ingredients" aria-labelledby="ingredients-heading">
        <h2 id="ingredients-heading">Ingredients</h2>
        <p class="yield-line">Yield: ${escapeHtml(recipe.yield)}</p>
        ${ingredientList(recipe.ingredients)}
      </section>
      <section id="steps" aria-labelledby="steps-heading">
        <h2 id="steps-heading">Steps</h2>
        <ol class="steps">${recipe.steps
          .map((step, index) => `<li id="step-${index + 1}">${escapeHtml(step)}</li>`)
          .join("")}</ol>
      </section>
    </div>
    ${notes}
    ${nutritionBlock(recipe.nutrition)}
  </article>`;
  return documentHtml({
    site,
    title: `${recipe.title} | ${site.name}`,
    description: recipe.description,
    canonicalPath: `/recipes/${recipe.slug}/`,
    image: recipe.image,
    imageAlt: recipe.imageAlt,
    ogType: "article",
    jsonLd: recipeJsonLd(site, recipe, crumbItems),
    main,
    current: "recipes",
  });
}

function card(site, recipe) {
  const search = [
    recipe.title,
    recipe.description,
    recipe.yield,
    recipe.category,
    recipe.cuisine || "",
    ...recipe.tags,
    ...recipe.ingredients.map(ingredientLine),
  ]
    .join(" ")
    .toLowerCase();
  const kicker = recipe.video?.type === "long" ? "Long video" : recipe.tags[0];
  const protein = recipe.nutrition
    ? `<p class="card-protein">${escapeHtml(recipe.nutrition.proteinLabel)}</p>`
    : "";
  const badge = recipe.video?.type === "short" ? `<span class="badge">Short</span>` : "";
  const media = `<a class="card-media" href="/recipes/${escapeHtml(recipe.slug)}/">
        <img src="${escapeHtml(recipe.image)}" width="${recipe.imageWidth}" height="${recipe.imageHeight}" alt="${escapeHtml(recipe.imageAlt)}" loading="lazy">
        ${badge}
      </a>`;
  return `<article class="card" data-recipe data-search="${escapeHtml(search)}">
    ${media}
    <div class="card-body">
      <p class="kicker">${escapeHtml(kicker)}</p>
      <h3><a href="/recipes/${escapeHtml(recipe.slug)}/">${escapeHtml(recipe.title)}</a></h3>
      <p class="card-meta">${escapeHtml(recipe.totalLabel)} · ${escapeHtml(recipe.yieldLabel)}</p>
      ${protein}
      ${tagLinks(recipe.tags)}
    </div>
  </article>`;
}

export function renderHome(site, recipes, collections, articlesHtml = "") {
  const lede = "Full ingredient lists and numbered steps for every video, with the same amounts, temperatures, and times.";
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${site.url}/#website`,
        name: site.name,
        url: `${site.url}/`,
        description: site.description,
        inLanguage: "en",
        publisher: {
          "@type": "Organization",
          name: site.name,
          url: `${site.url}/`,
          sameAs: [site.channelUrl],
        },
      },
      {
        "@type": "ItemList",
        name: "All recipes",
        itemListElement: recipes.map((recipe, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: pageUrl(site, `/recipes/${recipe.slug}/`),
          name: recipe.title,
        })),
      },
    ],
  };
  const main = `<div class="wrap">
    <header class="page-head">
      <p class="eyebrow">${escapeHtml(site.domain)}</p>
      <h1>${escapeHtml(site.name)}</h1>
      <p class="lede">${escapeHtml(lede)}</p>
    </header>
    ${collections
      .map((collection) => `<article class="feature">
        <a class="feature-media" href="/collections/${escapeHtml(collection.slug)}/">
          <img src="${escapeHtml(collection.image)}" width="${site.imageWidth}" height="${site.imageHeight}" alt="${escapeHtml(collection.imageAlt)}">
        </a>
        <div class="feature-body">
          <p class="kicker">${collection.videoRole === "related" ? "Collection" : "Long video"} · ${collection.recipes.length} recipes</p>
          <h2><a href="/collections/${escapeHtml(collection.slug)}/">${escapeHtml(collection.title)}</a></h2>
          <p>${escapeHtml(collection.description)}</p>
          <p><a class="text-link" href="/collections/${escapeHtml(collection.slug)}/">Open the collection</a></p>
        </div>
      </article>`)
      .join("")}
    ${articlesHtml}
    <form class="search no-print" role="search" action="/" method="get">
      <label for="q">Search recipes</label>
      <input id="q" name="q" type="search" placeholder="Try tofu, lentils, cinnamon" autocomplete="off" aria-controls="recipe-grid">
    </form>
    <noscript><p class="noscript-note">Search filters this list in the browser. Category links work without JavaScript, and every recipe is listed below.</p></noscript>
    <nav class="tag-nav no-print" aria-label="Categories">
      <ul class="tag-list">${site.tags
        .map((tag) => `<li><a href="/tags/${tagSlug(tag.name)}/">${escapeHtml(tag.name)}</a></li>`)
        .join("")}</ul>
    </nav>
    <div class="list-head">
      <h2>All recipes</h2>
      <p id="result-count">${recipes.length} recipes</p>
    </div>
    <p id="empty" class="empty" hidden>No recipes match that search.</p>
    <div class="grid" id="recipe-grid">
      ${recipes.map((recipe) => card(site, recipe)).join("")}
    </div>
  </div>`;
  return documentHtml({
    site,
    title: `${site.name} | Vegan recipes from the channel`,
    description: site.description,
    canonicalPath: "/",
    image: site.defaultImage,
    imageAlt: site.defaultImageAlt,
    ogType: "website",
    jsonLd,
    main,
    current: "recipes",
    includeSearchScript: true,
  });
}

export function renderTag(site, tag, recipes) {
  const path = `/tags/${tagSlug(tag.name)}/`;
  const crumbItems = [
    { label: "Home", href: "/" },
    { label: tag.name, href: path, path },
  ];
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: `${tag.name} recipes`,
        description: tag.description,
        url: pageUrl(site, path),
        isPartOf: { "@id": `${site.url}/#website` },
        mainEntity: { "@id": `${pageUrl(site, path)}#list` },
      },
      {
        "@type": "ItemList",
        "@id": `${pageUrl(site, path)}#list`,
        name: tag.name,
        itemListElement: recipes.map((recipe, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: pageUrl(site, `/recipes/${recipe.slug}/`),
          name: recipe.title,
        })),
      },
      breadcrumbLd(site, crumbItems),
    ],
  };
  const main = `<div class="wrap">
    ${breadcrumbs(crumbItems)}
    <header class="page-head">
      <p class="eyebrow">Category</p>
      <h1>${escapeHtml(tag.name)}</h1>
      <p class="lede">${escapeHtml(tag.description)}</p>
    </header>
    <form class="search no-print" role="search" action="${escapeHtml(path)}" method="get">
      <label for="q">Search these recipes</label>
      <input id="q" name="q" type="search" placeholder="Filter by name or ingredient" autocomplete="off" aria-controls="recipe-grid">
    </form>
    <div class="list-head">
      <h2>Recipes</h2>
      <p id="result-count">${recipes.length === 1 ? "1 recipe" : `${recipes.length} recipes`}</p>
    </div>
    <p id="empty" class="empty" hidden>No recipes match that search.</p>
    <div class="grid" id="recipe-grid">
      ${recipes.map((recipe) => card(site, recipe)).join("")}
    </div>
  </div>`;
  const image = recipes[0]?.image || site.defaultImage;
  const imageAlt = recipes[0]?.imageAlt || site.defaultImageAlt;
  return documentHtml({
    site,
    title: `${tag.name} recipes | ${site.name}`,
    description: tag.description,
    canonicalPath: path,
    image,
    imageAlt,
    ogType: "website",
    jsonLd,
    main,
    current: "recipes",
    includeSearchScript: true,
  });
}

export function renderCollection(site, collection, recipes) {
  const path = `/collections/${collection.slug}/`;
  const crumbItems = [
    { label: "Home", href: "/" },
    { label: collection.title, href: path, path },
  ];
  const imageUrl = absoluteImage(site, collection.image);
  const url = pageUrl(site, path);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": url,
        name: collection.title,
        description: collection.description,
        url,
        datePublished: collection.datePublished,
        inLanguage: "en",
        isPartOf: {
          "@type": "WebSite",
          name: site.name,
          url: `${site.url}/`,
        },
        video: {
          "@type": "VideoObject",
          name: collection.video.title,
          description: collection.video.description,
          thumbnailUrl: [imageUrl],
          uploadDate: collection.video.uploadDate,
          duration: collection.video.duration,
          embedUrl: `https://www.youtube.com/embed/${collection.video.id}`,
        },
        mainEntity: { "@id": `${url}#list` },
      },
      {
        "@type": "ItemList",
        "@id": `${url}#list`,
        name: collection.title,
        numberOfItems: recipes.length,
        itemListElement: recipes.map((recipe, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: pageUrl(site, `/recipes/${recipe.slug}/`),
          name: recipe.title,
        })),
      },
      breadcrumbLd(site, crumbItems),
    ],
  };
  const items = recipes
    .map((recipe, index) => {
      const protein = recipe.nutrition ? ` · ${escapeHtml(recipe.nutrition.proteinLabel)}` : "";
      return `<li class="collection-item">
        <p class="kicker">Recipe ${index + 1}</p>
        <h3><a href="/recipes/${escapeHtml(recipe.slug)}/">${escapeHtml(recipe.title)}</a></h3>
        <p>${escapeHtml(recipe.totalLabel)} · ${escapeHtml(recipe.yieldLabel)}${protein}</p>
        <p>${escapeHtml(recipe.description)}</p>
      </li>`;
    })
    .join("");
  const credits = collection.photoCredits.map((line) => `<li>${escapeHtml(line)}</li>`).join("");
  const credit = collection.photoCredit
    ? `<figcaption class="photo-credit">${escapeHtml(collection.photoCredit)}</figcaption>`
    : "";
  const main = `<article class="collection wrap">
    <p class="print-url">${escapeHtml(url)}</p>
    ${breadcrumbs(crumbItems)}
    <header class="recipe-head">
      <p class="kicker">${collection.videoRole === "related" ? "Collection" : "Long video"} · ${recipes.length} recipes</p>
      <h1>${escapeHtml(collection.title)}</h1>
      <p class="byline">${escapeHtml(site.name)} · <time datetime="${escapeHtml(collection.datePublished)}">${escapeHtml(formatDate(collection.datePublished))}</time></p>
      <p class="lede">${escapeHtml(collection.description)}</p>
    </header>
    <figure class="hero-photo">
      <img src="${escapeHtml(collection.image)}" width="${site.imageWidth}" height="${site.imageHeight}" alt="${escapeHtml(collection.imageAlt)}" fetchpriority="high">
      ${credit}
    </figure>
    ${videoFrame(collection.video, { related: collection.videoRole === "related" })}
    <section class="protein-block">
      <h2>Protein across the five meals</h2>
      <p>${escapeHtml(collection.proteinNote)}</p>
    </section>
    <section>
      <h2>${collection.videoRole === "related" ? "Recipes in this collection" : "Recipes in this video"}</h2>
      <ol class="collection-list">${items}</ol>
    </section>
    <section class="notes">
      <h2>A note on protein and exercise</h2>
      <p>${escapeHtml(collection.generalNote)}</p>
      <p>${externalLink(collection.generalNoteUrl, collection.generalNoteLinkLabel)}</p>
    </section>
    <section class="notes">
      <h2>Photo credits</h2>
      <ul>${credits}</ul>
    </section>
  </article>`;
  return documentHtml({
    site,
    title: `${collection.title} | ${site.name}`,
    description: collection.description,
    canonicalPath: path,
    image: collection.image,
    imageAlt: collection.imageAlt,
    ogType: "article",
    jsonLd,
    main,
    current: "recipes",
  });
}

export function renderAbout(site) {
  const path = "/about/";
  const description = "Just Vegan Recipes is a YouTube channel. This site holds the full recipe for every video.";
  const crumbItems = [
    { label: "Home", href: "/" },
    { label: "About", href: path, path },
  ];
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "AboutPage",
        name: `About ${site.name}`,
        url: pageUrl(site, path),
        description,
        isPartOf: {
          "@type": "WebSite",
          name: site.name,
          url: `${site.url}/`,
        },
      },
      breadcrumbLd(site, crumbItems),
    ],
  };
  const main = `<div class="wrap"><article class="prose">
    ${breadcrumbs(crumbItems)}
    <header class="page-head">
      <p class="eyebrow">${escapeHtml(site.domain)}</p>
      <h1>About</h1>
    </header>
    <p>Just Vegan Recipes is a YouTube channel. Each video has a written recipe here, with the same amounts, temperatures, and times, so a video description can link straight to the method.</p>
    <p>Watch the channel: ${externalLink(site.channelUrl, "Just Vegan Recipes on YouTube")}.</p>
    <p>Where a recipe gives a protein figure, that number is an approximate total from <a href="https://fdc.nal.usda.gov/" target="_blank" rel="noopener noreferrer">USDA FoodData Central<span class="sr-only"> (opens in a new tab)</span></a> for the amounts on the page. It is rounded to the nearest gram and described as “about” that many grams. Brands vary. These pages do not list calories or other nutrition numbers, and they are not medical advice.</p>
    <p>New recipes are added as videos go up. The recipe file format is documented in the project README for the script that publishes each one.</p>
  </article></div>`;
  return documentHtml({
    site,
    title: `About | ${site.name}`,
    description,
    canonicalPath: path,
    image: site.defaultImage,
    imageAlt: site.defaultImageAlt,
    ogType: "website",
    jsonLd,
    main,
    current: "about",
  });
}

export function renderNotFound(site) {
  const description = "That page is not on veganrecipe.app. Browse the recipes instead.";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "Page not found",
    url: `${site.url}/404.html`,
    description,
  };
  const main = `<div class="wrap"><div class="page-head">
    <p class="eyebrow">404</p>
    <h1>That page is not here</h1>
    <p class="lede">${escapeHtml(description)}</p>
    <p><a class="text-link" href="/">Back to the recipes</a></p>
  </div></div>`;
  return documentHtml({
    site,
    title: `Page not found | ${site.name}`,
    description,
    canonicalPath: "/404.html",
    image: site.defaultImage,
    imageAlt: site.defaultImageAlt,
    ogType: "website",
    jsonLd,
    main,
    current: "recipes",
  });
}

export function renderSitemap(_site, urls) {
  const body = urls
    .map((url) => `  <url><loc>${url.loc}</loc><lastmod>${url.lastmod}</lastmod></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`;
}

export function renderRobots(site) {
  return `User-agent: *
Allow: /

Sitemap: ${site.url}/sitemap.xml
`;
}
