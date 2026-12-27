# Adjie Brobooks

*ideas that shape my mind*

The website [book.adjiebrotots.com](https://book.adjiebrotots.com): book summaries and frameworks by Adjie Brotosukmono.
Upload a Markdown file and GitHub Pages turns it into a page.

## Publish a page

The files are the ones the `book-summary` repo makes, unchanged.

| What | Upload to | Its address |
| --- | --- | --- |
| A book summary | `books/<slug>/README.md` | `/books/<slug>/` |
| The same book in Indonesian | `books/<slug>/README.id.md` | `/id/books/<slug>/` |
| Its pictures | `books/<slug>/img/` | |
| A framework | `frameworks/<slug>.md` | `/frameworks/<slug>/` |
| The same framework in Indonesian | `frameworks/id/<slug>.md` | `/id/frameworks/<slug>/` |

The slug is the address, so choose it once: small letters and hyphens, and never changed after it is live.

**Leave out** `review-kit.md`, `figures/` and the book itself. This repo is public.

Then, on a computer or in a Claude session:

```sh
node _build/prepare.mjs
```

It notes the dates, measures the pictures, draws the social cards and says what is missing. A page uploaded on github.com
without it still works, only without its dates and with the site's own social card.

### Front matter

| Key | For | |
| --- | --- | --- |
| `title`, `author`, `genre` | book | needed |
| `year`, `structure`, `language` | book | as in `book-summary` |
| `title`, `source`, `author` | framework | `source` is the book's title, or several with commas, or `adjiebrotot` for Adjie's own idea |
| `description` | both | the text in search results; else the *Problem* line of the book card, or the first paragraph |
| `seo_title` | both | the title in search results |
| `cover: "#0052CC"` | book | another colour for the drawn cover |
| `og_hook: ["Line one", "line two"]` | both | the words on the social card, instead of the title |
| `image` | both | another social card |
| `date`, `last_modified_at` | both | instead of the dates `prepare.mjs` keeps |
| `ads: false` | both | no ads on the page |
| `noindex: true` | both | not for search engines (and no ads) |
| `redirect_from: [/books/old-slug/]` | both | an old address that must keep working |

**A framework and its book link to each other by themselves** when `source:` holds the book's exact title. In the text, link
as on GitHub: `[Rich Dad Poor Dad](../books/rich-dad-poor-dad/README.md)`.

## Ads

The six AdSense units are set in `_config.yml` (`adsense:`) and place themselves.

| Unit | Where |
| --- | --- |
| Display | the home page, the list pages, under a framework |
| In-article | inside a page, before a heading, spaced by words read (5 at most) |
| Multiplex | under a book summary, and on the home page from 6 pages on |
| In-feed (image on the side, image above, text only) | the empty end of a list's last row |

A page with nothing on it shows none, and a unit AdSense leaves empty disappears.

## Run it here

```sh
bundle install
LANG=C.UTF-8 bundle exec jekyll serve      # http://localhost:4000
LANG=C.UTF-8 bundle exec jekyll build && python3 _build/check.py
```

## First set-up

1. GitHub, **Settings > Pages**: *Deploy from a branch*, `main`, `/ (root)`. The custom domain comes from `CNAME`. Tick
   *Enforce HTTPS* once it can be ticked.
2. DNS of adjiebrotots.com: a `CNAME` record, name `book`, value `adjiebrotot.github.io`.
3. AdSense: `book.adjiebrotots.com` is covered by adjiebrotots.com if that site is approved. `ads.txt` is here.
4. Google Search Console and Bing Webmaster Tools: submit `https://book.adjiebrotots.com/sitemap.xml`.
5. Analytics, if wanted: the Google Tag Manager id in `gtm:` in `_config.yml`.
