import {
  escapeHtml,
  formatDate,
  ingredientLine,
  jsonLdScript,
  pageUrl,
  tagSlug,
} from "./content.mjs";

const ICON = {
  clock: "/theme/icon_clock.png",
  pot: "/theme/icon_pot.png",
  cutlery: "/theme/icon_cutlery.png",
};

const ARROW = `<svg class="ico" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`;
const PLAY = `<svg class="ico" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.2v13.6c0 .8.9 1.3 1.6.8l10.3-6.8c.6-.4.6-1.2 0-1.6L9.6 4.4C8.9 3.9 8 4.4 8 5.2z" fill="currentColor"/></svg>`;
const SEARCH_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>`;
const MENU_SVG = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`;

function externalLink(href, label, className = "", icon = "") {
  const cls = className ? ` class="${className}"` : "";
  return `<a${cls} href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${icon}${escapeHtml(label)}<span class="sr-only"> (opens in a new tab)</span></a>`;
}

function absoluteImage(site, imagePath) {
  return `${site.url}${imagePath}`;
}

function logoHtml() {
  return `<picture><source type="image/webp" srcset="/logo.webp 1x, /logo-2x.webp 2x"><img class="brand-logo" src="/logo.png" srcset="/logo.png 1x, /logo-2x.png 2x" width="406" height="297" alt="Just Vegan Recipes"></picture>`;
}

function pageTitle(escapedText) {
  return `<div class="title-ci"><h1>${escapedText}</h1><i class="brush" aria-hidden="true"></i></div>`;
}

function sectionTitle(escapedText, id = "") {
  const idAttr = id ? ` id="${id}"` : "";
  return `<h2 class="sec-title"${idAttr}>${escapedText}<i class="brush" aria-hidden="true"></i></h2>`;
}

function clock(iso) {
  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso || "");
  if (!match) return "";
  const hours = Number(match[1] || 0);
  const minutes = Number(match[2] || 0);
  const seconds = String(Number(match[3] || 0)).padStart(2, "0");
  if (hours) return `${hours}:${String(minutes).padStart(2, "0")}:${seconds}`;
  return `${minutes}:${seconds}`;
}

function statCell(src, label, value, compact) {
  const shown = value ? escapeHtml(value) : "—";
  const missing = value ? "" : ` aria-label="${escapeHtml(label)}: not listed separately"`;
  if (compact) {
    return `<div class="m"${missing}><img src="${src}" alt="" width="24" height="24"><span class="t"><span class="l">${escapeHtml(label)}</span><span class="v">${shown}</span></span></div>`;
  }
  return `<div class="c"${missing}><img src="${src}" alt="" width="54" height="54"><span class="l">${escapeHtml(label)}</span><span class="v">${shown}</span></div>`;
}

function statsBar(recipe) {
  return `<div class="stats" aria-label="Prep, cook, and servings">${statCell(ICON.clock, "Prep Time", recipe.prepLabel, false)}${statCell(ICON.pot, "Cook Time", recipe.cookLabel, false)}${statCell(ICON.cutlery, "Serves", recipe.yieldLabel, false)}</div>`;
}

function miniStats(recipe) {
  return `<div class="mini">${statCell(ICON.clock, "Prep", recipe.prepLabel, true)}${statCell(ICON.pot, "Cook", recipe.cookLabel, true)}${statCell(ICON.cutlery, "Serves", recipe.yieldLabel, true)}</div>`;
}

function searchForm(search) {
  const controls = search.controls ? ` aria-controls="recipe-grid"` : "";
  return `<form class="search no-print" id="site-search" role="search" action="${escapeHtml(search.action)}" method="get">
        <label class="sr-only" for="q">${escapeHtml(search.label)}</label>
        <input id="q" name="q" type="search" placeholder="${escapeHtml(search.placeholder)}" autocomplete="off"${controls}>
        <button type="submit">${SEARCH_SVG}<span class="sr-only">${escapeHtml(search.label)}</span></button>
      </form>`;
}

const MENU_SCRIPT = `<script>
(function () {
  var header = document.querySelector(".hdr");
  if (!header) return;
  var menuBtn = header.querySelector("[data-menu-toggle]");
  var searchBtn = header.querySelector("[data-search-toggle]");
  var input = header.querySelector("#q");
  function setOpen(btn, open, openLabel, closeLabel) {
    if (!btn) return;
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    var label = btn.querySelector(".sr-only");
    if (label) label.textContent = open ? closeLabel : openLabel;
  }
  if (menuBtn) {
    menuBtn.addEventListener("click", function () {
      var open = header.classList.toggle("is-menu");
      header.classList.remove("is-search");
      setOpen(menuBtn, open, "Open menu", "Close menu");
      setOpen(searchBtn, false, "Open search", "Close search");
    });
  }
  if (searchBtn) {
    searchBtn.addEventListener("click", function () {
      var open = header.classList.toggle("is-search");
      header.classList.remove("is-menu");
      setOpen(searchBtn, open, "Open search", "Close search");
      setOpen(menuBtn, false, "Open menu", "Close menu");
      if (open && input) input.focus();
    });
  }
  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") return;
    header.classList.remove("is-menu");
    header.classList.remove("is-search");
    setOpen(menuBtn, false, "Open menu", "Close menu");
    setOpen(searchBtn, false, "Open search", "Close search");
  });
})();
</script>`;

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
  search = null,
}) {
  const canonical = pageUrl(site, canonicalPath);
  const imageUrl = absoluteImage(site, image);
  const recipesCurrent = current === "recipes" ? ` aria-current="page"` : "";
  const aboutCurrent = current === "about" ? ` aria-current="page"` : "";
  const blogCurrent = current === "blog" ? ` aria-current="page"` : "";
  const searchConfig = search ?? {
    action: "/",
    label: "Search recipes",
    placeholder: "Search recipes…",
    controls: false,
  };
  const year = new Date().getFullYear();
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
  <meta name="theme-color" content="#FBCC04">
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
  <link rel="preload" href="/fonts/roboto-900italic.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/fonts/jost-400.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/css/site.css">
  <link rel="alternate" type="application/rss+xml" title="${escapeHtml(`${site.name} articles`)}" href="${escapeHtml(`${site.url}/blog/feed.xml`)}">
  ${jsonLdScript(jsonLd)}
</head>
<body>
  <a class="skip" href="#content">Skip to content</a>
  <header class="hdr no-print">
    <div class="wrap">
      <a class="logo" href="/">${logoHtml()}</a>
      <nav class="nav" id="primary-nav" aria-label="Primary">
        <a href="/"${recipesCurrent}>Recipes</a>
        <a href="/blog/"${blogCurrent}>Blog</a>
        <a href="/about/"${aboutCurrent}>About</a>
        ${externalLink(site.channelUrl, "YouTube", "nav-yt")}
      </nav>
      <div class="sp"></div>
      ${searchForm(searchConfig)}
      ${subscribeButton(site, "btn yellow sm watch-btn")}
      <div class="burger">
        <button class="icon-btn" type="button" data-search-toggle aria-expanded="false" aria-controls="site-search">${SEARCH_SVG}<span class="sr-only">Open search</span></button>
        <button class="icon-btn y" type="button" data-menu-toggle aria-expanded="false" aria-controls="primary-nav">${MENU_SVG}<span class="sr-only">Open menu</span></button>
      </div>
    </div>
  </header>
  <main id="content">
    ${main}
  </main>
  <footer class="ftr no-print">
    <div class="wrap">
      <div class="top">
        <div class="brand-col">
          <a class="logo" href="/">${logoHtml()}</a>
          <p class="tag">Full ingredient lists and numbered steps for every video, with the same amounts, temperatures, and times.</p>
        </div>
        <div>
          <h2>Explore</h2>
          <ul>
            <li><a href="/">Recipes</a></li>
            <li><a href="/blog/">Blog</a></li>
            <li><a href="/about/">About</a></li>
          </ul>
        </div>
        <div>
          <h2>Channel</h2>
          <ul>
            <li>${externalLink(site.channelUrl, "YouTube")}</li>
          </ul>
        </div>
        <div>
          <h2>Info</h2>
          <ul>
            <li><a href="/disclosure/">Affiliate disclosure</a></li>
          </ul>
        </div>
      </div>
      <div class="bot">
        <p>© ${year} ${escapeHtml(site.name)} · ${escapeHtml(site.domain)}</p>
        <p>As an Amazon Associate I earn from qualifying purchases.</p>
      </div>
    </div>
  </footer>
  ${MENU_SCRIPT}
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

function tagPills(tags) {
  return `<ul class="tag-pills">${tags
    .map((tag) => `<li><a class="pill-head mint sm" href="/tags/${tagSlug(tag)}/">${escapeHtml(tag)}</a></li>`)
    .join("")}</ul>`;
}

function subscribeUrl(site) {
  return site.subscribeUrl || "https://www.youtube.com/@justveganrecipes?sub_confirmation=1";
}

function subscribeButton(site, className = "btn yellow") {
  return externalLink(subscribeUrl(site), "Subscribe on YouTube", className, PLAY);
}

function videoFrame(video, unavailable = false) {
  if (unavailable) {
    return `<div class="video-block no-print">
    <p class="video-caption">This video is no longer available on YouTube.</p>
  </div>`;
  }
  const short = video.type === "short" ? " is-short" : "";
  const src = `https://www.youtube-nocookie.com/embed/${video.id}`;
  return `<div class="video-block no-print">
    <div class="video-frame${short}">
      <iframe src="${escapeHtml(src)}" title="${escapeHtml(`YouTube video: ${video.title}`)}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
    </div>
    <p class="video-caption">${externalLink(video.url, `Watch “${video.title}” on YouTube`)}</p>
  </div>`;
}

function isUnavailable(unavailable, id) {
  return Array.isArray(unavailable) ? unavailable.includes(id) : Boolean(unavailable?.has?.(id));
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
            ? `<span class="amount">${escapeHtml(ingredient.amount)}</span> `
            : "";
          const note = ingredient.note ? `<span class="ingredient-note">${escapeHtml(ingredient.note)}</span>` : "";
          return `<li><label><input class="cb" type="checkbox"><span class="ing-line">${amount}<span class="item">${escapeHtml(ingredient.item)}</span>${note}</span></label></li>`;
        })
        .join("");
      return `${heading}<ul class="ingredients">${items}</ul>`;
    })
    .join("");
}

function recipeJsonLd(site, recipe, crumbItems, unavailable = []) {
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
    video: {
      "@type": "VideoObject",
      name: recipe.video.title,
      description: recipe.video.description,
      thumbnailUrl: [imageUrl],
      uploadDate: recipe.video.uploadDate,
      duration: recipe.video.duration,
      embedUrl: `https://www.youtube.com/embed/${recipe.video.id}`,
    },
  };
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
  if (isUnavailable(unavailable, recipe.video.id)) delete node.video;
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

function arcs() {
  return `<div class="arc a1" aria-hidden="true"></div><div class="arc a2" aria-hidden="true"></div>`;
}

export function renderRecipe(site, recipe, collection, unavailable = []) {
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
  const watchLabel = recipe.video.type === "short" ? "Watch the Short" : "Watch the video";
  const kind = recipe.video.type === "short" ? "Short" : "Long video";
  const duration = clock(recipe.video.duration);
  const main = `<article class="recipe">
    <p class="print-url">${escapeHtml(pageUrl(site, `/recipes/${recipe.slug}/`))}</p>
    <div class="wrap">${breadcrumbs(crumbItems)}</div>
    <section class="rhero">
      ${arcs()}
      <div class="wrap"><div class="grid">
        <div>
          ${tagPills(recipe.tags)}
          <p><span class="pill-head yellow sm">${escapeHtml(kind)}${duration ? ` · ${escapeHtml(duration)}` : ""}</span></p>
          ${series}
          ${pageTitle(escapeHtml(recipe.title))}
          <p class="byline">${escapeHtml(site.name)} · <time datetime="${escapeHtml(recipe.datePublished)}">${escapeHtml(formatDate(recipe.datePublished))}</time></p>
          <p class="lead">${escapeHtml(recipe.description)}</p>
          <p class="time-summary">${escapeHtml(recipe.timeSummary)}</p>
          ${statsBar(recipe)}
          <div class="ctas">
            ${subscribeButton(site)}
            <a class="btn white" href="#steps">Jump to steps ${ARROW}</a>
            ${externalLink(recipe.video.url, watchLabel, "btn white", PLAY)}
            <button class="btn white print-btn no-print" type="button" onclick="window.print()">Print recipe</button>
          </div>
          <nav class="jump no-print" aria-label="On this page">
            <a href="#ingredients">Ingredients</a>
            <a href="#steps">Steps</a>
            ${recipe.nutrition ? `<a href="#protein">Protein</a>` : ""}
            ${recipe.notes.length ? `<a href="#notes">Notes</a>` : ""}
          </nav>
        </div>
        <div class="pw recipe-watch">
          ${videoFrame(recipe.video, isUnavailable(unavailable, recipe.video.id))}
        </div>
      </div></div>
    </section>
    <section class="wrap recipe-hero-photo">
      <figure class="pw">
        <div class="photo">
          <img src="${escapeHtml(recipe.image)}" width="${recipe.imageWidth}" height="${recipe.imageHeight}" alt="${escapeHtml(recipe.imageAlt)}" fetchpriority="high">
        </div>
        ${credit}
      </figure>
    </section>
    <section class="wrap ingwrap">
      <div class="ing" id="ingredients">
        <h2 id="ingredients-heading" class="pill-head yellow">Ingredients</h2>
        <div class="ttl"><i aria-hidden="true"></i><p>${escapeHtml(recipe.title)}</p><i aria-hidden="true"></i></div>
        <p class="yield-line">Yield: ${escapeHtml(recipe.yield)}</p>
        ${ingredientList(recipe.ingredients)}
      </div>
    </section>
    <section class="dirs" id="steps" aria-labelledby="steps-heading">
      <div class="wrap">
        <div class="head"><h2 id="steps-heading" class="pill-head">Steps</h2></div>
        <ol class="steps">${recipe.steps
          .map((step, index) => `<li id="step-${index + 1}"><span class="n" aria-hidden="true">${index + 1}</span><p>${escapeHtml(step)}</p></li>`)
          .join("")}</ol>
      </div>
    </section>
    <div class="wrap">
      ${notes}
      ${nutritionBlock(recipe.nutrition)}
    </div>
  </article>`;
  return documentHtml({
    site,
    title: `${recipe.title} | ${site.name}`,
    description: recipe.description,
    canonicalPath: `/recipes/${recipe.slug}/`,
    image: recipe.image,
    imageAlt: recipe.imageAlt,
    ogType: "article",
    jsonLd: recipeJsonLd(site, recipe, crumbItems, unavailable),
    main,
    current: "recipes",
  });
}

function card(recipe) {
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
  const protein = recipe.nutrition
    ? `<p class="card-protein">${escapeHtml(recipe.nutrition.proteinLabel)}</p>`
    : "";
  return `<article class="rcard" data-recipe data-search="${escapeHtml(search)}">
    <a class="rcard-link" href="/recipes/${escapeHtml(recipe.slug)}/">
      <div class="ph">
        <img src="${escapeHtml(recipe.image)}" width="${recipe.imageWidth}" height="${recipe.imageHeight}" alt="${escapeHtml(recipe.imageAlt)}" loading="lazy">
        <span class="pill-head mint sm">${escapeHtml(recipe.tags[0] || recipe.category)}</span>
      </div>
      <h3>${escapeHtml(recipe.title)}</h3>
      ${miniStats(recipe)}
      ${protein}
    </a>
  </article>`;
}

function watchLabelFor(video) {
  return video.type === "short" ? "Watch the Short" : "Watch the video";
}

export function renderHome(site, recipes, collections, articlesHtml = "", videos = [], unavailable = []) {
  const feature = recipes[0];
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
  const hero = feature
    ? `<section class="hero">
      ${arcs()}
      <div class="wrap"><div class="grid">
        <div>
          ${pageTitle(escapeHtml(feature.title))}
          <p class="byline">${escapeHtml(site.name)} · <time datetime="${escapeHtml(feature.datePublished)}">${escapeHtml(formatDate(feature.datePublished))}</time></p>
          <p class="lead">${escapeHtml(feature.description)}</p>
          ${statsBar(feature)}
          <div class="ctas">
            ${subscribeButton(site)}
            <a class="btn white" href="/recipes/${escapeHtml(feature.slug)}/">See the recipe ${ARROW}</a>
            ${externalLink(feature.video.url, watchLabelFor(feature.video), "btn white", PLAY)}
          </div>
        </div>
        <div class="pw">
          <a class="photo" href="/recipes/${escapeHtml(feature.slug)}/">
            <img src="${escapeHtml(feature.image)}" width="${feature.imageWidth}" height="${feature.imageHeight}" alt="${escapeHtml(feature.imageAlt)}" fetchpriority="high">
          </a>
          ${feature.photoCredit ? `<p class="photo-credit">${escapeHtml(feature.photoCredit)}</p>` : ""}
        </div>
      </div></div>
    </section>`
    : "";
  const catalog = videos.filter((video) => !isUnavailable(unavailable, video.id));
  const recipeForVideo = (id) => recipes.find((recipe) => recipe.video.id === id && !recipe.collection);
  const collectionForVideo = (id) => collections.find((collection) => collection.video.id === id);
  const shorts = catalog.length
    ? catalog.filter((video) => video.type === "short")
    : recipes.filter((recipe) => recipe.video.type === "short").map((recipe) => recipe.video);
  const shortsHtml = shorts.length
    ? `<div class="watch-label"><span class="pill-head yellow sm">Shorts</span><span class="bar" aria-hidden="true"></span></div>
      <div class="shorts">${shorts
        .map((video) => {
          const recipe = recipes.find((item) => item.video.id === video.id);
          const href = recipe ? `/recipes/${recipe.slug}/` : `/videos/${video.id}/`;
          const image = recipe?.image || `/images/${video.id}.jpg`;
          const width = recipe?.imageWidth || site.imageWidth;
          const height = recipe?.imageHeight || site.imageHeight;
          const title = recipe?.title || video.title;
          return `<a class="short" href="${escapeHtml(href)}"><span class="v"><img src="${escapeHtml(image)}" width="${width}" height="${height}" alt="" loading="lazy"></span><span class="sr-only">${escapeHtml(title)}</span></a>`;
        })
        .join("")}</div>`
    : "";
  const longVideos = catalog.length
    ? catalog.filter((video) => video.type === "long")
    : collections.map((collection) => collection.video);
  const watch = longVideos
    .map((video) => {
      const collection = collectionForVideo(video.id);
      const recipe = recipeForVideo(video.id);
      const href = collection
        ? `/collections/${collection.slug}/`
        : recipe
          ? `/recipes/${recipe.slug}/`
          : `/videos/${video.id}/`;
      const image = collection?.image || recipe?.image || `/images/${video.id}.jpg`;
      const imageAlt = collection?.imageAlt || recipe?.imageAlt || `Thumbnail for ${video.title}.`;
      const title = collection?.title || recipe?.title || video.title;
      const description = collection?.description || recipe?.description || video.description;
      const pill = collection
        ? `Long video · ${collection.recipes.length} recipes`
        : "Long video";
      return `<div class="watch-feature">
        <a class="vthumb" href="${escapeHtml(href)}">
          <img src="${escapeHtml(image)}" width="${site.imageWidth}" height="${site.imageHeight}" alt="${escapeHtml(imageAlt)}">
          <span class="play">${PLAY}</span>
          <span class="dur">${escapeHtml(clock(video.duration))}</span>
        </a>
        <div class="watch-copy">
          <span class="pill-head mint sm">${escapeHtml(pill)}</span>
          <h3><a href="${escapeHtml(href)}">${escapeHtml(title)}</a></h3>
          <p>${escapeHtml(description)}</p>
          <a class="btn white sm" href="${escapeHtml(href)}">${PLAY} Watch now</a>
        </div>
      </div>`;
    })
    .join("");
  const tiles = site.tags
    .map((tag) => {
      const sample = recipes.find((recipe) => recipe.tags.includes(tag.name));
      if (!sample) return "";
      return `<a class="tile" href="/tags/${tagSlug(tag.name)}/">
        <img src="${escapeHtml(sample.image)}" width="${sample.imageWidth}" height="${sample.imageHeight}" alt="" loading="lazy">
        <span class="lab"><b>${escapeHtml(tag.name)}</b><span class="go" aria-hidden="true">${ARROW}</span></span>
      </a>`;
    })
    .join("");
  const main = `${hero}
    <section class="sect" id="latest-shorts">
      <div class="wrap">
        <div class="sec-head">
          ${sectionTitle("Latest Shorts")}
          ${subscribeButton(site, "btn yellow sm")}
        </div>
        ${shortsHtml}
      </div>
    </section>
    <section class="sect" id="recipes">
      <div class="wrap">
        <div class="sec-head">
          ${sectionTitle("Latest recipes")}
          <p id="result-count" class="count">${recipes.length === 1 ? "1 recipe" : `${recipes.length} recipes`}</p>
        </div>
        <noscript><p class="noscript-note">Search filters this list in the browser. Category links work without JavaScript, and every recipe is listed below.</p></noscript>
        <p id="empty" class="empty" hidden>No recipes match that search.</p>
        <div class="grid3" id="recipe-grid">
          ${recipes.map((recipe) => card(recipe)).join("")}
        </div>
      </div>
    </section>
    <section class="sect">
      <div class="wrap">
        <div class="sec-head">
          ${sectionTitle("Watch on YouTube")}
          ${subscribeButton(site, "btn yellow sm")}
        </div>
        ${watch}
      </div>
    </section>
    <section class="sect">
      <div class="wrap">
        <div class="sec-head">${sectionTitle("Browse collections")}</div>
        <div class="coll">${tiles}</div>
      </div>
    </section>
    ${articlesHtml}`;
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
    search: {
      action: "/",
      label: "Search recipes",
      placeholder: "Try tofu, lentils, cinnamon",
      controls: true,
    },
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
      <p><span class="pill-head mint sm">Category</span></p>
      ${pageTitle(escapeHtml(tag.name))}
      <p class="lede">${escapeHtml(tag.description)}</p>
    </header>
    <div class="sec-head">
      <h2 class="sec-title">Recipes<i class="brush" aria-hidden="true"></i></h2>
      <p id="result-count" class="count">${recipes.length === 1 ? "1 recipe" : `${recipes.length} recipes`}</p>
    </div>
    <p id="empty" class="empty" hidden>No recipes match that search.</p>
    <div class="grid3" id="recipe-grid">
      ${recipes.map((recipe) => card(recipe)).join("")}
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
    search: {
      action: path,
      label: "Search these recipes",
      placeholder: "Filter by name or ingredient",
      controls: true,
    },
  });
}

export function renderCollection(site, collection, recipes, unavailable = []) {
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
        ...(isUnavailable(unavailable, collection.video.id)
          ? {}
          : {
              video: {
                "@type": "VideoObject",
                name: collection.video.title,
                description: collection.video.description,
                thumbnailUrl: [imageUrl],
                uploadDate: collection.video.uploadDate,
                duration: collection.video.duration,
                embedUrl: `https://www.youtube.com/embed/${collection.video.id}`,
              },
            }),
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
        <a class="collection-card" href="/recipes/${escapeHtml(recipe.slug)}/">
          <img src="${escapeHtml(recipe.image)}" width="${recipe.imageWidth}" height="${recipe.imageHeight}" alt="" loading="lazy">
          <span>
            <span class="kicker">Recipe ${index + 1}</span>
            <strong>${escapeHtml(recipe.title)}</strong>
            <span class="card-meta">${escapeHtml(recipe.totalLabel)} · ${escapeHtml(recipe.yieldLabel)}${protein}</span>
          </span>
        </a>
        <p>${escapeHtml(recipe.description)}</p>
      </li>`;
    })
    .join("");
  const credits = collection.photoCredits.map((line) => `<li>${escapeHtml(line)}</li>`).join("");
  const credit = collection.photoCredit
    ? `<figcaption class="photo-credit">${escapeHtml(collection.photoCredit)}</figcaption>`
    : "";
  const main = `<article class="collection">
    <p class="print-url">${escapeHtml(url)}</p>
    <div class="wrap">${breadcrumbs(crumbItems)}</div>
    <section class="rhero">
      ${arcs()}
      <div class="wrap"><div class="grid">
        <div>
          <p><span class="pill-head mint sm">Long video · ${recipes.length} recipes</span></p>
          ${pageTitle(escapeHtml(collection.title))}
          <p class="byline">${escapeHtml(site.name)} · <time datetime="${escapeHtml(collection.datePublished)}">${escapeHtml(formatDate(collection.datePublished))}</time></p>
          <p class="lead">${escapeHtml(collection.description)}</p>
          <div class="ctas">
            <a class="btn yellow" href="#recipes-in-video">Recipes in this video ${ARROW}</a>
            ${externalLink(collection.video.url, "Watch on YouTube", "btn white", PLAY)}
          </div>
        </div>
        <figure class="pw">
          <div class="photo">
            <img src="${escapeHtml(collection.image)}" width="${site.imageWidth}" height="${site.imageHeight}" alt="${escapeHtml(collection.imageAlt)}" fetchpriority="high">
          </div>
          ${credit}
        </figure>
      </div></div>
    </section>
    <div class="wrap">
      ${videoFrame(collection.video, isUnavailable(unavailable, collection.video.id))}
      <section class="protein-block">
        <h2>Protein across the five meals</h2>
        <p>${escapeHtml(collection.proteinNote)}</p>
      </section>
      <section id="recipes-in-video">
        <h2>Recipes in this video</h2>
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
    </div>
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

export function renderVideo(site, video, recipes, collections) {
  const path = `/videos/${video.id}/`;
  const recipe = recipes.find((item) => item.video.id === video.id && !item.collection) || null;
  const collection = collections.find((item) => item.video.id === video.id) || null;
  const related = recipe
    ? { href: `/recipes/${recipe.slug}/`, label: "See the recipe" }
    : collection
      ? { href: `/collections/${collection.slug}/`, label: "See the recipes" }
      : null;
  const crumbItems = [
    { label: "Home", href: "/" },
    { label: video.title, href: path, path },
  ];
  const kind = video.type === "short" ? "Short" : "Long video";
  const duration = clock(video.duration);
  const image = `/images/${video.id}.jpg`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "VideoObject",
        name: video.title,
        description: video.description,
        thumbnailUrl: [`${site.url}${image}`],
        uploadDate: video.uploadDate,
        duration: video.duration,
        embedUrl: `https://www.youtube.com/embed/${video.id}`,
        url: pageUrl(site, path),
      },
      breadcrumbLd(site, crumbItems),
    ],
  };
  const main = `<article class="recipe">
    <div class="wrap">${breadcrumbs(crumbItems)}</div>
    <section class="rhero">
      ${arcs()}
      <div class="wrap"><div class="grid">
        <div>
          <p><span class="pill-head yellow sm">${escapeHtml(kind)}${duration ? ` · ${escapeHtml(duration)}` : ""}</span></p>
          ${pageTitle(escapeHtml(video.title))}
          <p class="byline">${escapeHtml(site.name)} · <time datetime="${escapeHtml(video.uploadDate)}">${escapeHtml(formatDate(video.uploadDate))}</time></p>
          <p class="lead">${escapeHtml(video.description)}</p>
          <div class="ctas">
            ${related ? `<a class="btn yellow" href="${escapeHtml(related.href)}">${escapeHtml(related.label)} ${ARROW}</a>` : ""}
            ${externalLink(video.url, video.type === "short" ? "Watch the Short" : "Watch the video", "btn white", PLAY)}
          </div>
          ${related ? "" : "<p>The full written recipe is added by hand after the amounts, times, and steps are locked.</p>"}
        </div>
        <figure class="pw">
          <div class="photo is-thumb">
            <img src="${escapeHtml(image)}" width="${site.imageWidth}" height="${site.imageHeight}" alt="${escapeHtml(`Thumbnail for ${video.title}.`)}" fetchpriority="high">
          </div>
        </figure>
      </div></div>
    </section>
    <div class="wrap">
      ${videoFrame(video)}
    </div>
  </article>`;
  return documentHtml({
    site,
    title: `${video.title} | ${site.name}`,
    description: video.description,
    canonicalPath: path,
    image,
    imageAlt: `Thumbnail for ${video.title}.`,
    ogType: "video.other",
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
  const main = `<div class="wrap prose-page"><article class="prose">
    ${breadcrumbs(crumbItems)}
    <header class="page-head">
      ${pageTitle("About")}
    </header>
    <p>Just Vegan Recipes is a YouTube channel. Each video has a written recipe here, with the same amounts, temperatures, and times, so a video description can link straight to the method.</p>
    <p>Watch the channel: ${externalLink(site.channelUrl, "Just Vegan Recipes on YouTube")}.</p>
    <p>${subscribeButton(site)}</p>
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
    <p><span class="pill-head yellow sm">404</span></p>
    <h1 class="serif">That page is not here</h1>
    <i class="brush cta-brush" aria-hidden="true"></i>
    <p class="lede">${escapeHtml(description)}</p>
    <p><a class="btn yellow" href="/">Back to the recipes ${ARROW}</a></p>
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
