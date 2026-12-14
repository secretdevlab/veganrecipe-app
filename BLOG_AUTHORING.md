# Blog authoring

Add a post by committing one Markdown file to `main`. The site build publishes it on the next deploy. No other manual step is required. If the post has its own picture, commit that image in the same commit.

## Files

| Path | Purpose |
| --- | --- |
| `content/blog/<slug>.md` | The post. The file name must match `slug`. |
| `content/blog/images/<file>.jpg` or `.png` | Hero image and any pictures used in the body. |
| `content/blog/_template.md` | A starter you can copy. Files whose names start with `_` are not published. |

The hero field is the public path, for example `/blog/images/vegan-pantry.png`.

## Front matter

```yaml
---
title: Post title
slug: post-slug
date: 2026-12-03
description: One or two sentences. This is the excerpt, meta description, and social card text.
category: Guides
tags:
  - pantry
  - groceries
hero: /blog/images/your-image.png
heroAlt: What the picture shows.
youtube:
  - 2s23_wuJlMc
recipes:
  - chana-masala
tools:
  - name: A pot
    url: https://www.amazon.com/dp/YOURTAG
    note: Optional short note.
products:
  - name: Rolled oats
    url: https://www.amazon.com/dp/YOURTAG
    note: Optional short note.
recipe:
  title: A recipe written in this post
  description: One sentence.
  yield: 2 servings
  yieldCount: 2
  totalTime: PT20M
  totalLabel: 20 min
  ingredients:
    - amount: 1 cup
      item: rolled oats
  steps:
    - Cook until done.
---
```

`category` must be one of: Recipes, Nutrition, Guides, Lifestyle, Ingredients.

`date` is `YYYY-MM-DD`. Posts are listed newest first.

`youtube` is a list of 11-character video ids. Each one becomes a lazy `youtube-nocookie` embed and a "Watch on YouTube" link at the top of the post. An item can also be `id` plus `title` when the video is not already a recipe on the site.

To place an embed beside a section, put this on its own line in the body:

`::youtube VIDEO_ID | Video title`

`recipes` is a list of slugs already published under `recipes/`. Each one becomes a card linking to that recipe page.

`recipe` is optional. Use it only when the full method lives in the post. It renders ingredients, steps, time, and yield, and adds Recipe JSON-LD. Do not copy a recipe that already has its own page.

`tools` renders a "Kitchen tools" list. `products` renders "Shop this post". Both are optional. Each item needs `name` and `url`. `note` is optional. Use the full tagged affiliate URL.

Any `https://` link in the Markdown body is allowed. Links to Amazon are treated as affiliate links: they open in a new tab with `rel="sponsored nofollow noopener"`.

If the post has `tools`, `products`, or an Amazon link in the body, the page shows this line near the top: "This post contains affiliate links. As an Amazon Associate I earn from qualifying purchases."

The footer of every page already says "As an Amazon Associate I earn from qualifying purchases." and links to `/disclosure/`.

## Body

Write Markdown after the closing `---`.

- `##` and `###` for headings
- blank lines between paragraphs
- `-` for lists and `1.` for numbered steps
- `**bold**` and `*italic*`
- `[label](https://example.com/)` and `![alt](/blog/images/file.png)`

The byline is always "Just Vegan Recipes". Do not add an author biography. Do not describe the article, the author, or the channel as generated or automated.

## What the build does

Pushing to `main` runs the Pages workflow. It reads every `content/blog/*.md` file except names that start with `_`, writes `/blog/`, the post pages, category and tag lists, `/blog/feed.xml`, and the sitemap entries. Twelve posts fit on a page. Older posts continue at `/blog/page/2/` and the same pattern under each category and tag.
