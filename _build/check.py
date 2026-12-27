#!/usr/bin/env python3
"""Checks the built site before a push. Standard library only.

    LANG=C.UTF-8 bundle exec jekyll build
    python3 _build/check.py            # reads _site/, must end with "site ok"

ERROR: fix before pushing (one h1 a page, JSON-LD and XML parse, links and pictures exist,
hreflang pairs point at each other, no working file of the book-summary repo published ...).
REVIEW: look at it (a long title, a missing description, a picture without alt text).
"""
import html.parser
import json
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import unquote, urlparse

ROOT = Path(__file__).resolve().parent.parent
SITE = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "_site"
HOST = "https://book.adjiebrotots.com"
NEVER = re.compile(r"(review-kit|(^|/)figures/|(^|/)_work/|\.(epub|pdf|mobi|azw3?|docx)$)", re.I)
errors, reviews = [], []


class Page(html.parser.HTMLParser):
    """One page's title, headings, links, pictures, metadata and structured data."""

    def __init__(self, text):
        super().__init__()
        self.h1, self.title, self.ids, self.links, self.files, self.noalt = 0, "", [], [], [], []
        self.meta, self.alternate, self.canonical, self.ld, self.ads = {}, {}, None, [], 0
        self._in = None
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get("id"):
            self.ids.append(a["id"])
        if tag == "h1":
            self.h1 += 1
        elif tag in ("title", "script"):
            self._in = "ld" if a.get("type") == "application/ld+json" else tag
            if self._in == "ld":
                self.ld.append("")
            if a.get("src"):
                self.files.append(a["src"])
        elif tag == "a" and a.get("href"):
            self.links.append(a["href"])
        elif tag == "meta" and (a.get("name") or a.get("property")):
            self.meta[a.get("name") or a.get("property")] = a.get("content", "")
        elif tag == "link":
            if a.get("rel") == "canonical":
                self.canonical = a["href"]
            elif a.get("hreflang"):
                self.alternate[a["hreflang"]] = a["href"]
            elif a.get("rel") in ("stylesheet", "icon", "preload", "apple-touch-icon"):
                self.files.append(a["href"])
        elif tag == "ins":
            self.ads += 1
        if tag in ("img", "source"):
            for key in ("src", "srcset"):
                if a.get(key):
                    self.files.append(a[key].split(" ")[0])
            if tag == "img" and "alt" not in a:
                self.noalt.append(a.get("src"))

    def handle_data(self, data):
        if self._in == "title":
            self.title += data
        elif self._in == "ld":
            self.ld[-1] += data

    def handle_endtag(self, tag):
        if tag in ("title", "script"):
            self._in = None


def url_of(path):
    u = "/" + path.relative_to(SITE).as_posix()
    return u[: -len("index.html")] if u.endswith("/index.html") else u


def exists(url):
    p = SITE / unquote(url).lstrip("/")
    return (p / "index.html").is_file() if url.endswith("/") else p.is_file()


def main():
    if not SITE.is_dir():
        sys.exit(f"{SITE} not found: build the site first")
    texts = {url_of(p): p.read_text("utf-8") for p in sorted(SITE.rglob("*.html"))}
    # An old address kept by redirect_from is a stub, not a page.
    texts = {u: t for u, t in texts.items() if 'http-equiv="refresh"' not in t}
    pages = {u: Page(t) for u, t in texts.items()}

    for u, p in pages.items():
        err = lambda m: errors.append(f"{u}  {m}")
        if p.h1 != 1:
            err(f"{p.h1} h1 headings, not 1")
        body = re.sub(r"<script.*?</script>", "", texts[u], flags=re.S)
        for bad in ("Liquid error", "¦", "‖", "<h0", "[title]", "[author]", "[problem]", "[source]"):
            if bad in body:
                err(f"template text left in the page: {bad}")
        for block in p.ld:
            try:
                json.loads(block)
            except ValueError as e:
                err(f"JSON-LD does not parse: {e}")
        if not p.ld:
            err("no JSON-LD")
        if len(p.ids) != len(set(p.ids)):
            err("an id is used twice: " + ", ".join(sorted({i for i in p.ids if p.ids.count(i) > 1})))
        if u != "/404.html" and p.canonical != HOST + u:
            err(f"canonical is {p.canonical}")
        if not p.meta.get("description"):
            err("no meta description")
        elif len(p.meta["description"]) > 200:
            reviews.append(f"{u}  description of {len(p.meta['description'])} characters (a result shows about 155)")
        if len(p.title) > 70:
            reviews.append(f"{u}  title of {len(p.title)} characters (a result shows about 60)")
        for f in set(p.files) | set(p.links):
            parts = urlparse(f)
            if parts.scheme in ("mailto", "tel"):
                continue
            if parts.netloc and f"{parts.scheme}://{parts.netloc}" != HOST:
                continue
            path = parts.path or u
            if not path.startswith("/"):
                err(f"relative address: {f}")
            elif not exists(path):
                err(f"goes nowhere: {f}")
            elif parts.fragment and path in pages and unquote(parts.fragment) not in pages[path].ids:
                err(f"no such heading: {f}")
        for src in p.noalt:
            reviews.append(f"{u}  picture without alt: {src}")
        for lang, href in p.alternate.items():
            other = pages.get(urlparse(href).path)
            if not other:
                err(f"hreflang {lang} goes nowhere: {href}")
            elif HOST + u not in other.alternate.values():
                err(f"hreflang {lang}: {href} does not point back")
        if "noindex" in p.meta.get("robots", "") and p.ads:
            err("ads on a page kept out of the index")

    trees = {}
    for f in sorted(SITE.rglob("*.xml")):
        try:
            trees[f.name] = ET.parse(f)
        except ET.ParseError as e:
            errors.append(f"/{f.relative_to(SITE)}  does not parse: {e}")
    if "sitemap.xml" in trees:
        locs = [e.text for e in trees["sitemap.xml"].iter("{http://www.sitemaps.org/schemas/sitemap/0.9}loc")]
        listed = {urlparse(x).path for x in locs}
        wanted = {u for u, p in pages.items() if "noindex" not in p.meta.get("robots", "")}
        for u in sorted(listed ^ wanted):
            errors.append(f"{u}  " + ("in the sitemap but not an indexed page" if u in listed else "missing from the sitemap"))

    for f in SITE.rglob("*"):
        rel = f.relative_to(SITE).as_posix()
        if f.is_file() and (NEVER.search(rel) or rel.endswith(".md")):
            errors.append(f"/{rel}  must not be published")
    for name in ("CNAME", "ads.txt", "robots.txt", "llms.txt", "llms-full.txt", "404.html"):
        if not (SITE / name).is_file():
            errors.append(f"/{name}  missing")
    for f in [ROOT / "_data/i18n.yml", *(ROOT / "pages").rglob("*.html")]:
        if "\u2014" in f.read_text("utf-8"):
            errors.append(f"{f.relative_to(ROOT)}  em-dash in the site's own text")

    for r in reviews:
        print("REVIEW ", r)
    for e in errors:
        print("ERROR  ", e)
    n = sum(1 for u in pages if u != "/404.html")
    print(f"{n} pages, {len(errors)} errors, {len(reviews)} to review")
    print("site ok" if not errors else "NOT ok")
    sys.exit(bool(errors))


if __name__ == "__main__":
    main()
