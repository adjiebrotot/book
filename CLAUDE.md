# Adjie Brobooks

"ideas that shape my mind": the website book.adjiebrotots.com, Adjie Brotot's book summaries and frameworks. Jekyll built by
GitHub Pages itself ("Deploy from a branch"): only plugins GitHub Pages ships, no GitHub Actions. How to publish a page, its
front matter and the ads: `README.md`. The pages are written in the private `book-summary` repo, by its `book-summary` and
`frameworks` skills; here they are only shown.

## Rules

- **This repo is public.** Never commit a book, its extracted text or its pictures, nor `review-kit.md` or `figures/`
  (gitignored, and excluded in `_config.yml`). A page is uploaded here only when Adjie asks: their opinions in it are
  confirmed first, in the review kit.
- **An uploaded `.md` stays as it is.** What the site needs differently (paths, headings one level down, the boxes, light and
  dark pictures) is done in `_includes/body.html`, so the same file reads well on GitHub. Fix a text in `book-summary` first.
- **Published addresses are permanent:** `/books/<slug>/`, `/frameworks/<slug>/`, their `/id/` twins, `/feed.xml`,
  `/id/feed.xml`. If a slug has to change, `redirect_from:` keeps the old one.
- **Every word of the interface is in `_data/i18n.yml`**, in both languages, with no em-dash. Indonesian follows the
  `bahasa-indonesia` skill of the `blog` repo (saya and kamu) and passes its `cek.py`.
- **Covers are drawn** (`_includes/cover.html`), never the publisher's artwork.
- **The design system is the family's** (www, blog, tool, anthem): tokens and components in `assets/css/site.css` come from the
  blog's `blog.css`. Every rule must work in light and dark, and from 320 px wide.
- `site.author.id` (`https://www.adjiebrotots.com/#person`) is the entity id shared with the sister sites. Keep it.
- Ads are placed by the layouts and `site.js`, never by hand in a page. None on a page without content, none next to a lone
  card, always labelled. `show_ads` (`context.html`) decides.

## How it fits together

- `_config.yml` `defaults` give an uploaded file its layout, language and address from its folder and name.
- `_includes/context.html` comes first in every layout. It sets `lang`, `t`, `rows` (every page of the site, one line each, from
  `index.html`), `twin_url`, `thin` and `show_ads`.
- **Never loop over `site.pages` in something that runs on every page:** each look at another page's front matter matches the
  globs of `defaults` again, and 40 pages took a minute. `index.html`, `sorted.html` and `cards.html` do it once per build
  through `include_cached`; read `rows`, `items` (`items.html`) and `card.html` instead. A cached include's variables land in the
  first page that asks, so `cards-ready.html` stands right after `context.html`.
- An include's parameter can't be `x[1]`: assign it to a name first. `{title}` inside `{{ }}` breaks Liquid, so patterns in
  `i18n.yml` use `[title]`.
- Jekyll 3 runs Liquid in an uploaded page whatever the config says: `prepare.mjs` warns about `{{` and `{%`.
- Raw HTML in Markdown needs `commonmark: options: [UNSAFE]`; without it the boxes and pictures vanish silently.
- For search and answer engines: `head.html`, `jsonld.html` (Article about a Book, the glossary as a DefinedTermSet, an own `@id`
  per thing), `sitemap.xml`, the feeds, `llms.txt`, `llms-full.txt`, and a link to the page's Markdown.

## Checks before pushing

```sh
node _build/prepare.mjs                                          # after any change to a page; look at a new social card
LANG=C.UTF-8 bundle exec jekyll build && python3 _build/check.py # must end with "site ok"; look at each REVIEW
```

After a change to the templates, CSS or script, look at a book, a framework, the home page and a list, in light and dark, on a
desktop and at 390 px.
