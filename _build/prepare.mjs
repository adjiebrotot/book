// Run after adding or changing a page, before the push:
//   node _build/prepare.mjs          # what changed
//   node _build/prepare.mjs --all    # every social card again (after a change to the design)
// It writes three things the site reads. A page also works without them, only with less to show:
//   _data/content.json    when each page was first seen here and when its text last changed: the
//                         dates in JSON-LD, the sitemap, the feeds and "newest first". `date:` and
//                         `last_modified_at:` in a page's front matter win over these.
//   _data/figures.json    the size of every SVG, so the text does not jump while pictures load
//   assets/img/og/*.jpg   the social card (1200 x 630) of each page, and book.jpg, the site's own
//                         (needs Playwright: npm i playwright && npx playwright install chromium)
// A card is read at about 400 px wide in a chat, so it follows the rules the sister sites share: one
// subject, a few bold words, strong contrast, nothing that matters in the bottom-left corner (X lays
// the domain over it). Its words are `og_hook: ["Line one", "line two"]` in the front matter, else
// the title. This folder starts with _, so Jekyll does not publish it.
import { createRequire } from 'module';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
const require = createRequire(import.meta.url);

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'assets/img/og');
const all = process.argv.includes('--all');
const at = f => path.join(ROOT, f);
const url = f => pathToFileURL(at(f)).href;
const sha = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Perth' }).format(new Date());
const ls = d => fs.existsSync(at(d)) ? fs.readdirSync(at(d)).sort() : [];
const readJson = f => { try { return JSON.parse(fs.readFileSync(at(f), 'utf8')); } catch { return {}; } };
const writeJson = (f, o) => {
  const lines = Object.keys(o).sort().map(k => `  ${JSON.stringify(k)}: ${JSON.stringify(o[k])}`);
  fs.writeFileSync(at(f), lines.length ? `{\n${lines.join(',\n')}\n}\n` : '{}\n');
};
let problems = 0;
const warn = m => { problems++; console.log('CHECK   ' + m); };

/* ── The pages: the same files _config.yml gives a layout ── */
const unq = s => s.trim().replace(/^"(.*)"$/, '$1').replace(/^'(.*)'$/, '$1').replace(/\\"/g, '"');
function read(file, kind, lang, slug) {
  const src = fs.readFileSync(at(file), 'utf8').replace(/\r\n/g, '\n');
  const m = src.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) { warn(`${file}: no front matter, so it is not a page`); return null; }
  const get = k => unq((m[1].match(new RegExp(`^${k}:(.*)$`, 'm')) || [, ''])[1]);
  const p = { file, kind, lang, src, title: get('title'), author: get('author'), cover: get('cover'), image: get('image') };
  for (const k of kind === 'book' ? ['title', 'author', 'genre'] : ['title', 'source']) if (!get(k)) warn(`${file}: no ${k}: in the front matter`);
  if (/\{\{|\{%/.test(src)) warn(`${file}: {{ or {% runs as Jekyll template code; put {% raw %} before it and {% endraw %} after it`);
  p.hook = [...(m[1].match(/^og_hook:(.*)$/m) || [, ''])[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map(x => x[1].replace(/\\"/g, '"')).slice(0, 2);
  p.card = (kind === 'framework' ? 'fw-' : '') + slug + (lang === 'en' ? '' : '-' + lang);
  // the picture of a framework: its light desktop SVG
  const pic = src.match(/<img[^>]*\ssrc="([^"]+)"/);
  p.pic = pic && !/^(https?:)?\//.test(pic[1]) ? path.posix.join(path.posix.dirname(file), pic[1]) : '';
  for (const x of src.matchAll(/\s(?:src|srcset)="([^"]+)"|!\[[^\]]*\]\(([^)\s]+)/g)) {
    const f = x[1] || x[2];
    if (!/^(https?:)?\//.test(f) && !fs.existsSync(at(path.posix.join(path.posix.dirname(file), f)))) warn(`${file}: picture not found: ${f}`);
  }
  return p;
}
const pages = [];
for (const slug of ls('books')) {
  for (const [f, lang] of [['README.md', 'en'], ['README.id.md', 'id'], ['README.en.md', 'en']]) {
    const file = `books/${slug}/${f}`;
    if (fs.existsSync(at(file))) pages.push(read(file, 'book', lang, slug));
  }
}
for (const [dir, lang] of [['frameworks', 'en'], ['frameworks/id', 'id']]) {
  for (const f of ls(dir)) if (f.endsWith('.md') && f !== 'README.md') pages.push(read(`${dir}/${f}`, 'framework', lang, f.slice(0, -3)));
}
const docs = pages.filter(Boolean);

/* ── Sizes of the pictures ── */
const sizes = {};
(function walk(d) {
  for (const f of ls(d)) {
    const p = `${d}/${f}`;
    if (fs.statSync(at(p)).isDirectory()) { if (f !== 'figures') walk(p); continue; }
    if (!f.endsWith('.svg')) continue;
    const head = fs.readFileSync(at(p), 'utf8').slice(0, 2000).match(/<svg[^>]*>/);
    const box = head && head[0].match(/viewBox="[-\d.]+ [-\d.]+ ([\d.]+) ([\d.]+)"/);
    if (box) sizes[p] = [Math.round(+box[1]), Math.round(+box[2])];
  }
  if (d === 'books') walk('frameworks');
})('books');
writeJson('_data/figures.json', sizes);

/* ── Dates ── */
const old = readJson('_data/content.json'), content = {};
for (const p of docs) {
  const was = old[p.file], hash = sha(p.src);
  content[p.file] = !was ? { published: today, updated: today, hash }
    : { published: was.published, updated: was.hash === hash ? was.updated : today, hash };
  if (!was) console.log(`new     ${p.file}`); else if (was.hash !== hash) console.log(`changed ${p.file}`);
  if (was && was.card) content[p.file].card = was.card;
}

/* ── Social cards ── */
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const PALETTE = ['#0052CC', '#1F7F63', '#B45309', '#A84D63', '#7E3F99', '#C6382F'];   // cover.html's
const colour = p => p.cover || PALETTE[[...p.title].length % 6];
const cover = p => `<span class="cover${p.title.length > 30 ? ' is-long' : p.title.length > 18 ? ' is-mid' : ''}" style="--cover:${esc(colour(p))}"><span class="cover-title">${esc(p.title)}</span><span class="cover-author">${esc(p.author)}</span></span>`;
const WORDS = { en: { book: 'Summary and review', framework: 'Framework' }, id: { book: 'Ringkasan dan ulasan', framework: 'Framework' } };

function html(p) {
  const words = p.hook && p.hook.length ? p.hook : [p.title, p.kind ? WORDS[p.lang][p.kind] : ''];
  const side = !p.kind ? `<div class="stack">${[0, 1, 2].map(i => `<i style="--c:${['#C6382F', '#0052CC', '#1F7F63'][i]};--x:${[0, 36, -14][i]}px;--w:${[470, 430, 500][i]}px"></i>`).join('')}</div>`
    : p.kind === 'book' ? `<div class="bk">${cover(p)}</div>`
    : p.pic && fs.existsSync(at(p.pic)) ? `<div class="pic"><img src="${url(p.pic)}" alt=""></div>` : '';
  return `<!DOCTYPE html><html lang="${p.lang}" class="dark"><head><meta charset="utf-8">
<link rel="stylesheet" href="${url('assets/css/fonts.css')}"><link rel="stylesheet" href="${url('assets/css/site.css')}">
<style>
  html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; }
  body { position: relative; font-family: 'DM Sans', system-ui, sans-serif; background: #14203A; color: #fff; }
  .txt { position: absolute; left: 60px; top: 50px; bottom: 50px; width: ${p.kind === 'framework' ? 440 : 600}px; display: flex; flex-direction: column; }
  .lab { display: flex; align-items: center; gap: 12px; font-size: 25px; font-weight: 700; }
  .lab img { width: 38px; height: 38px; background: #fff; border-radius: 50%; padding: 3px; }
  h1 { margin: auto 0; padding-bottom: 34px; font-weight: 800; letter-spacing: -.035em; line-height: 1; }
  h1 span { display: block; }
  .h1 { color: #FFD28C; font-size: 112px; }
  .h2 { font-size: ${p.hook && p.hook.length ? 80 : 44}px; margin-top: 18px; letter-spacing: -.02em; }
  .bk { position: absolute; right: 96px; top: 62px; width: 336px; transform: rotate(4deg); }
  .bk .cover { border-color: #0B1428; box-shadow: 14px 16px 0 rgba(0,0,0,.35); }
  .pic { position: absolute; right: -40px; top: 60px; bottom: 60px; width: 700px; padding: 26px; display: flex; align-items: center; background: #fff; border-radius: 28px; box-shadow: 0 0 0 1px rgba(255,255,255,.1); }
  .pic img { width: 640px; height: auto; }
  .stack { position: absolute; right: 74px; top: 158px; width: 500px; }
  .stack i { position: relative; display: block; box-sizing: border-box; width: var(--w); height: 96px; margin: 0 0 10px auto; transform: translateX(calc(var(--x) * -1)); background: linear-gradient(90deg, transparent 0 40px, rgba(255,255,255,.35) 40px 46px, transparent 46px calc(100% - 46px), rgba(255,255,255,.35) calc(100% - 46px) calc(100% - 40px), transparent calc(100% - 40px)), var(--c); border: 4px solid #0B1428; border-radius: 12px; box-shadow: 8px 8px 0 rgba(0,0,0,.35); }
  .stack i::after { content: ''; position: absolute; left: 86px; top: 36px; width: 42%; height: 12px; border-radius: 6px; background: rgba(255,255,255,.75); }
</style></head><body>
  <div class="txt"><div class="lab"><img src="${url('assets/img/logo.svg')}" alt="">Adjie Brobooks</div>
  <h1><span class="h1">${esc(words[0])}</span>${words[1] ? `<span class="h2">${esc(words[1])}</span>` : ''}</h1></div>
  ${side}
<script>
  document.fonts.ready.then(() => {
    // the first line as big as fits: whole words, three lines at most
    const el = document.querySelector('.h1'), W = document.querySelector('.txt').clientWidth;
    let s = 124; const lh = () => parseFloat(getComputedStyle(el).lineHeight);
    do el.style.fontSize = (s -= 2) + 'px'; while (s > 40 && (el.scrollWidth > W || el.offsetHeight > lh() * 3 + 2 || el.offsetHeight > 330));
    document.body.dataset.ready = '1';
  });
</script></body></html>`;
}

const jobs = docs.filter(p => !p.image).map(p => ({ ...p, key: sha(JSON.stringify([p.title, p.author, p.cover, p.hook, p.pic && fs.existsSync(at(p.pic)) ? sha(fs.readFileSync(at(p.pic))) : ''])) }));
const stale = jobs.filter(p => all || content[p.file].card !== p.key || !fs.existsSync(path.join(OUT, p.card + '.jpg')));
if (all || !fs.existsSync(path.join(OUT, 'book.jpg'))) stale.push({ card: 'book', lang: 'en', hook: ['Ideas that', 'shape my mind.'] });
if (stale.length) {
  let pw;
  for (const from of [import.meta.url, '/opt/node22/lib/node_modules/']) { try { pw ||= createRequire(from)('playwright'); } catch { /* next */ } }
  if (!pw) console.log(`SKIPPED ${stale.length} social card(s): Playwright is not installed, so those pages use the site's own card`);
  else {
    fs.mkdirSync(OUT, { recursive: true });
    const browser = await pw.chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    const tmp = at('_build/.card.html');   // a file next to the site, so its fonts and pictures load
    for (const p of stale) {
      fs.writeFileSync(tmp, html(p));
      await page.goto(url('_build/.card.html'), { waitUntil: 'load' });
      await page.waitForSelector('body[data-ready]', { state: 'attached' });
      await page.screenshot({ path: path.join(OUT, p.card + '.jpg'), type: 'jpeg', quality: 86 });
      if (p.file) content[p.file].card = p.key;
      console.log(`card    assets/img/og/${p.card}.jpg`);
    }
    fs.unlinkSync(tmp);
    await browser.close();
  }
}
writeJson('_data/content.json', content);
console.log(`${docs.length} pages, ${Object.keys(sizes).length} pictures measured, ${problems} to check`);
