# Just Vegan Recipes

Static recipe site for the [Just Vegan Recipes](https://www.youtube.com/channel/UCCWNDGPzl5wsb49IRjfXsEA) YouTube channel. It is published at [https://veganrecipe.app](https://veganrecipe.app). Every video has a page with the ingredients, amounts, steps, times, and the embedded video, so a video description can link to the full recipe.

The long video is a collection page plus one page for each recipe in it.

Voiceovers on the channel are AI-generated. That is stated on the About page.

## Build

Requires Node.js 20 or newer. There are no npm dependencies.

```bash
node scripts/build.mjs
node scripts/check.mjs
```

`npm run build` and `npm run check` do the same thing. The site is written to `_site/`. Preview it with:

```bash
python3 -m http.server 4173 -d _site
```

`scripts/check.mjs` fails the build if a page drops a locked amount, the JSON-LD does not match the recipe file, a banned phrase appears, or a temperature is not Fahrenheit then Celsius.

## YouTube sync

`.github/workflows/sync-youtube.yml` runs once a day and can also be started by hand. It reads the channel RSS feed, adds new public videos to `videos/`, downloads thumbnails into `assets/images/<videoId>.jpg`, and writes a video page at `/videos/<videoId>/` when the site does not already have a recipe or collection page for that upload.

Recipe JSON stays manual. The sync does not create recipe pages from a YouTube description and does not edit locked recipe files.

The RSS feed only lists the newest videos. An older video is removed only after an availability check confirms it is deleted, private, or otherwise unavailable. Timeouts, rate limits, and other temporary errors leave the existing entry in place. If a removed video is still named on a recipe, collection, or blog page, that page keeps its written content and shows that the video is no longer available.

When the sync commits to `main`, the same workflow rebuilds and deploys GitHub Pages. A push that uses `GITHUB_TOKEN` does not start the separate Pages workflow.

```bash
node scripts/sync-youtube.mjs --dry-run
node --test scripts/sync-youtube.test.mjs
```

## Add a recipe

After a video is uploaded, add one JSON file and one image. Do not edit the HTML. The next build picks the file up.

1. Copy `recipes/_template.json` to `recipes/<slug>.json`. The slug is lowercase words separated by hyphens, and it must match the file name (`chana-masala.json` has `"slug": "chana-masala"`). Files whose names start with `_` are ignored.
2. Fill in the fields below. Use only the locked amounts, temperatures, times, and nutrition. Do not invent a calorie count or a health claim.
3. Save the picture as `assets/images/<name>.jpg`. Point `image` at `/images/<name>.jpg`. Use the video thumbnail, or a separate photo for that dish when one video contains several recipes.
4. If the video contains more than one recipe, add one JSON file per recipe, give them the same `video` object, set `collection` to a shared slug, set `seriesOrder` to 1, 2, 3… in video order, and add or update `collections/<slug>.json` so its `recipes` array lists those slugs in the same order.
5. Run `node scripts/build.mjs` and `node scripts/check.mjs`.
6. Commit the JSON file and the image, then push to `main`. GitHub Actions publishes the site.

### What must not go in a recipe file

- Source notes, work-folder paths, or URLs of other recipe sites.
- A credit or link to another recipe author or blog.
- The phrases "our own recipe", "our version", "house recipe", and "our own".
- A calorie, fat, or carb number. Protein is included only when a USDA FoodData Central total was calculated for these amounts, and the public wording is "about N grams", not an exact decimal.
- A brand name that was only a USDA record label.
- Temperatures written as Celsius first. Write `400°F (200°C)`.

A photo credit is a short line such as `Photo: Nour Alhoda, Pexels.` when the photographer is known. Leave `photoCredit` out when it is not.

### Recipe file

| Field | Required | Notes |
| --- | --- | --- |
| `slug` | yes | Matches the file name. |
| `title` | yes | Recipe name. This is the H1 and the schema `name`. |
| `description` | yes | Short intro. Also the meta description and schema description. |
| `datePublished` | yes | `YYYY-MM-DD`, the video date. |
| `yield` | yes | Full yield, such as `about 8 toasts (one baguette)`. |
| `yieldLabel` | no | Short stat. Defaults to `yield`. |
| `yieldCount` | yes | Positive integer serving count for schema. |
| `prepLabel`, `cookLabel` | no | Visible prep and cook text, such as `5 min`, `18–20 min`, or `No cook`. Use null when that part is not stated on its own. |
| `prepTime`, `cookTime` | no | ISO 8601 durations. Set both or neither. Google expects them as a pair. When only a total is known, leave both unset and put the detail in `timeSummary`. |
| `totalTime` | yes | ISO 8601 duration, such as `PT15M` or `PT8M16S`. |
| `totalLabel` | yes | Visible total, such as `15 min`. |
| `timeSummary` | yes | The locked timing sentence, including step times that are not in the stat boxes. |
| `temperatures` | no | Array of strings matching `400°F (200°C)`. Each one must appear in the steps, notes, or time summary. |
| `tags` | yes | One or more names from `site.json`. To add a category, add it there. |
| `cuisine` | no | Schema `recipeCuisine`, when the dish has one. |
| `category` | yes | Schema `recipeCategory`, such as `Main course` or `Dessert`. |
| `keywords` | yes | Array of strings. Must include `vegan`. Do not repeat `category` or `cuisine`. |
| `ingredients` | yes | Objects with `amount` (string, may be empty), `item` (required), and optional `group` and `note`. |
| `steps` | yes | Array of strings. Do not start a step with a number. |
| `notes` | no | Label checks and optional swaps. Not extra ingredients. |
| `nutrition` | no | `null` unless a protein figure is locked. See below. |
| `video` | yes | `id`, `title`, `url` (`https://www.youtube.com/watch?v=<id>`), `uploadDate`, `duration` (ISO 8601), `type` (`short` or `long`), `description`. |
| `collection` | no | Slug of a file in `collections/`. Required together with `seriesOrder`. |
| `seriesOrder` | no | 1-based position in that collection. |
| `image` | yes | `/images/<file>.jpg` in `assets/images/`. It can be the video thumbnail or a different photo for that recipe. |
| `imageAlt` | yes | What the picture shows. |
| `photoCredit` | no | Plain-text credit, or omit it. |
| `imageWidth`, `imageHeight` | no | Default 1280×720 from `site.json`. |

Protein object, only for a calculated USDA total:

```json
"nutrition": {
  "proteinLabel": "about 33 grams of protein",
  "proteinContent": "33 g",
  "scope": "per glass",
  "caveat": "USDA FoodData Central reference for these amounts, rounded to the nearest gram. Brands vary.",
  "sources": [
    {
      "fdcId": "2705405",
      "name": "Soy milk, unsweetened",
      "amount": "1 cup (244 g)",
      "url": "https://fdc.nal.usda.gov/food-details/2705405/nutrients"
    }
  ]
}
```

`proteinLabel` must start with "about". `proteinContent` is the rounded gram value schema.org prints. The URL must be the FoodData Central record for that FDC id.

### Collection file

`collections/<slug>.json` is the page for a video that contains several recipes.

| Field | Required | Notes |
| --- | --- | --- |
| `slug` | yes | Matches the file name. |
| `title`, `description`, `datePublished` | yes | Same roles as on a recipe. |
| `video` | yes | The shared video. `type` must be `long`. Every member recipe's video id, title, URL, date, duration, and type must match. |
| `image`, `imageAlt` | yes | `/images/<videoId>.jpg` and a description of that picture. |
| `photoCredit` | no | Credit for the thumbnail. |
| `recipes` | yes | Member slugs in video order. `seriesOrder` must be 1 for the first slug, 2 for the second, and so on. |
| `proteinNote` | yes | The combined protein wording, if the video states one. |
| `generalNote`, `generalNoteUrl`, `generalNoteLinkLabel` | yes | Any sourced note that is meant to be public, with its link label. |
| `photoCredits` | yes | One line per dish when photographers are known. |

### Categories

Current tags, declared in `site.json`: World dishes, High-protein, Quick dinners, Sweets, Breakfast, Drinks, Appetizers & snacks, Soups. Each tag with at least one recipe gets a page at `/tags/<slug>/`. The home page links to those pages, and the search box filters the grid in the browser. Category pages work without JavaScript.

## Hosting on GitHub Pages

The workflow `.github/workflows/pages.yml` builds the site on every push and pull request. On a push to `main` it uploads `_site` and deploys to GitHub Pages. The built site includes a `CNAME` file containing `veganrecipe.app`. The same line is committed at the repository root.

GitHub's current docs say that when Pages is published from a GitHub Actions workflow, the custom domain is saved in the repository settings and a `CNAME` file is not what turns the domain on. Set the domain in Settings as well. Keep the file so the domain stays recorded in the repo.

### Pages settings

Do this before changing DNS at the registrar. GitHub recommends claiming the domain on the repository first.

1. Open the repository on GitHub and go to **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**. Pushing `.github/workflows/pages.yml` to `main` is what that source runs. If the first deploy fails because Pages is not enabled yet, set the source to GitHub Actions and re-run the failed **Pages** workflow.
3. Under **Custom domain**, enter `veganrecipe.app` and save. Do not enter `www` here. With the apex saved as the custom domain, GitHub redirects `www.veganrecipe.app` to the apex once the `www` DNS record below exists.
4. After the DNS records propagate and the Pages DNS check succeeds, enable **Enforce HTTPS**. The checkbox can take up to 24 hours to become available. Leave it on.

The `.app` top-level domain is on the HTTPS preload list. Browsers will only open `veganrecipe.app` over HTTPS, including on the first visit. There is no working plain-HTTP version of this site. Wait until the certificate is issued and Enforce HTTPS is on before expecting the domain to load.

Optional, and worth doing: in the account or organization **Settings → Pages → Verified domains**, add `veganrecipe.app` and create the TXT record GitHub shows there. That stops another repository from attaching the domain. The TXT value comes from that screen. It is not a fixed string.

### DNS records

At the registrar for `veganrecipe.app`, remove any parking-page A or AAAA records, and do not use a wildcard such as `*.veganrecipe.app`. Then add all of the following. The `www` target is this repository owner's GitHub Pages host, `secretdevlab.github.io`, with no `https://` and no repository name. Do not point `www` at `veganrecipe.app`. That breaks certificate issuance.

| Type | Name | Value |
| --- | --- | --- |
| A | `@` | `185.199.108.153` |
| A | `@` | `185.199.109.153` |
| A | `@` | `185.199.110.153` |
| A | `@` | `185.199.111.153` |
| AAAA | `@` | `2606:50c0:8000::153` |
| AAAA | `@` | `2606:50c0:8001::153` |
| AAAA | `@` | `2606:50c0:8002::153` |
| AAAA | `@` | `2606:50c0:8003::153` |
| CNAME | `www` | `secretdevlab.github.io` |

Some registrars want the apex name left blank instead of `@`, and some want a trailing dot on the CNAME target (`secretdevlab.github.io.`). Use the form your registrar's form asks for. The record values stay the same.

DNS can take up to 24 hours to propagate. Check it with:

```bash
dig veganrecipe.app +noall +answer -t A
dig veganrecipe.app +noall +answer -t AAAA
dig www.veganrecipe.app +nostats +nocomments +nocmd
```

The A and AAAA answers should be the eight addresses in the table. The `www` answer should be a CNAME to `secretdevlab.github.io`.

These addresses are GitHub Pages' documented anycast addresses: [Managing a custom domain for your GitHub Pages site](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site).

## Layout

Recipes live in `recipes/`. Shared video pages live in `collections/`. The public video catalog lives in `videos/`. Thumbnails live in `assets/images/`. Fonts are self-hosted under `assets/fonts/` (Fraunces and Outfit, SIL Open Font License; see the `OFL-*.txt` files). `scripts/build.mjs` writes the HTML, sitemap, robots.txt, and CNAME. `site.json` holds the channel URL and the category list.
