/* Adjie Brobooks: the only script on the page, most of it the blog's
   (assets/js/blog.js in the blog repo).
   1. The theme button: flips light / dark and remembers the pick.
   2. On a book or framework, a reading guide built from its headings: a floating list at
      the left on a wide screen, a bar split by section length on a narrow one. Added
      here, never in the HTML, so crawlers and feeds see the same page as before.
   3. The Share menu (_includes/share.html).
   4. A list of six or more gets a search box, and its genres to filter by.
   5. In-feed ads balance a list's uneven last row (`adsense.in_feed` in _config.yml).
   UI words come from _data/i18n.yml through data-* attributes. */
(function () {
  var root = document.documentElement;
  var words = document.body.dataset;
  var prose = document.querySelector('.prose');

  var btn = document.getElementById('themeToggle');
  /* 1. The toggle says what a press will do, as on www, the blog and the tools. */
  function theme() { return root.classList.contains('light') ? 'light' : 'dark'; }
  function labelTheme() {
    if (!btn) return;
    var text = theme() === 'light' ? btn.dataset.toDark : btn.dataset.toLight;
    if (text) { btn.setAttribute('aria-label', text); btn.title = text; }
  }
  labelTheme();
  if (btn) btn.addEventListener('click', function () {
    var next = theme() === 'light' ? 'dark' : 'light';
    root.classList.remove('light', 'dark');
    root.classList.add(next);
    try { localStorage.setItem('book-theme', next); } catch (e) {}
    // The pick is shared with www, the blog and the tools through one cookie on the
    // parent domain (see tool.adjiebrotots.com theme.js).
    if (/(^|\.)adjiebrotots\.com$/.test(location.hostname)) {
      document.cookie = 'abt-theme=' + next + '; max-age=31536000; path=/; SameSite=Lax; domain=adjiebrotots.com' + (location.protocol === 'https:' ? '; Secure' : '');
    }
    labelTheme();
  });

  /* 2. Reading guide, the blog's, with the chapters (h3) under their section (h2).
     CSS shows the rail or the bar, never both. The active one is the last heading
     above a line a third down the screen. The rail waits until the page's own contents
     (or, without them, its header) have scrolled under the site bar, so the two lists
     never show together. The bar hangs from the bottom of the site bar and travels with it. */
  var heads = prose ? Array.prototype.filter.call(
    prose.querySelectorAll('h2, h3'), function (h) { return h.id && h.parentNode === prose; }) : [];
  if (heads.length > 1) {
    var rail = document.createElement('nav');
    rail.className = 'toc-rail';
    rail.setAttribute('aria-label', words.contents);
    var list = document.createElement('ol');
    var bar = document.createElement('div');
    bar.className = 'read-bar';
    bar.setAttribute('aria-hidden', 'true');
    var tip = document.createElement('div');
    tip.className = 'read-tip';
    var thumb = document.createElement('div');
    thumb.className = 'read-thumb';
    var links = [], fills = [];
    heads.forEach(function (h) {
      var li = document.createElement('li'), a = document.createElement('a');
      a.href = '#' + h.id; a.textContent = h.textContent;
      if (h.tagName === 'H3') li.className = 'is-sub';
      li.appendChild(a); list.appendChild(li); links.push(a);
      var seg = document.createElement('span'), fill = document.createElement('i');
      seg.appendChild(fill); bar.appendChild(seg); fills.push(fill);
    });
    rail.appendChild(list);
    bar.appendChild(thumb);
    bar.appendChild(tip);
    document.body.appendChild(rail);
    var header = document.querySelector('.site-header');
    (header || document.body).appendChild(bar);
    var gate = document.getElementById('toc') || document.querySelector('.post-header');

    var queued = false, current = -1;
    var update = function () {
      queued = false;
      var vh = window.innerHeight, line = vh / 3, end = prose.getBoundingClientRect().bottom;
      var tops = heads.map(function (h) { return h.getBoundingClientRect().top; });
      var atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      var top = header ? header.getBoundingClientRect().bottom : 0;
      rail.classList.toggle('is-shown', !gate || gate.getBoundingClientRect().bottom <= top);
      var active = -1;
      tops.forEach(function (t, i) {
        var next = i + 1 < tops.length ? tops[i + 1] : end, len = next - t;
        if (t <= line) active = i;
        /* Each part fills as its section scrolls into view. */
        var seen = Math.min(Math.max((vh - t) / len, 0), 1);
        // While a finger slides along the bar, the fill follows the finger.
        if (pick < 0) fills[i].style.transform = 'scaleX(' + seen + ')';
        if (!fills[i].parentNode.style.flexGrow) fills[i].parentNode.style.flexGrow = Math.max(len, 1);
      });
      if (atEnd) active = heads.length - 1;
      if (active !== current) {
        if (current > -1) links[current].removeAttribute('aria-current');
        if (active > -1) {
          links[active].setAttribute('aria-current', 'true');
          // A long book: keep the chapter being read inside the rail.
          var y = links[active].offsetTop, h = links[active].offsetHeight;
          if (y < rail.scrollTop + 24 || y + h > rail.scrollTop + rail.clientHeight - 24) rail.scrollTop = y - rail.clientHeight / 2;
        }
        // On a phone, the section just entered says its name for a moment.
        if (current > -1 && active > -1 && pick < 0) showTip(active);
        current = active;
      }
    };

    /* On a phone the bar is also the contents: slide a finger along it to
       pick a section (its name pops down under the bar), let go to jump
       there. A tap on a part jumps to it too. */
    var pick = -1, startX = null, tipTimer = null;
    var showTip = function (i, x) {
      tip.innerHTML = '';
      var n = document.createElement('b');
      n.textContent = (i + 1) + '/' + heads.length;
      tip.appendChild(n);
      tip.appendChild(document.createTextNode(heads[i].textContent));
      var seg = fills[i].parentNode.getBoundingClientRect(), half = tip.offsetWidth / 2, vw = root.clientWidth;
      if (x == null) x = seg.left + seg.width / 2;
      tip.style.left = Math.min(Math.max(x, half + 16), vw - half - 16) + 'px';
      tip.classList.add('is-shown');
      clearTimeout(tipTimer);
      if (pick < 0) tipTimer = setTimeout(function () { tip.classList.remove('is-shown'); }, 1200);
    };
    var partAt = function (x) {
      for (var i = 0; i < fills.length; i++) {
        if (x < fills[i].parentNode.getBoundingClientRect().right) return i;
      }
      return fills.length - 1;
    };
    /* While picking, the bar becomes a slider: a dot under the finger, and
       the fill runs from the start up to the dot, backwards as well as
       forwards. Letting go hands the fill back to the reading progress. */
    var slide = function (x) {
      var r = bar.getBoundingClientRect(), half = thumb.offsetWidth / 2;
      x = Math.min(Math.max(x, r.left + half), r.right - half);
      thumb.style.left = (x - r.left) + 'px';
      fills.forEach(function (f) {
        var s = f.parentNode.getBoundingClientRect();
        f.style.transform = 'scaleX(' + Math.min(Math.max((x - s.left) / s.width, 0), 1) + ')';
      });
    };
    var choose = function (x) {
      var i = partAt(x);
      if (pick > -1) fills[pick].parentNode.classList.remove('is-pick');
      pick = i;
      fills[i].parentNode.classList.add('is-pick');
      slide(x);
      showTip(i, x);
    };
    var release = function (jump) {
      if (pick > -1) {
        fills[pick].parentNode.classList.remove('is-pick');
        if (jump) heads[pick].scrollIntoView({ block: 'start' });
      }
      pick = -1; startX = null;
      bar.classList.remove('is-scrub');
      queue();
      tipTimer = setTimeout(function () { tip.classList.remove('is-shown'); }, 900);
    };
    bar.addEventListener('pointerdown', function (e) { startX = e.clientX; });
    bar.addEventListener('pointermove', function (e) {
      if (startX === null) return;
      if (pick < 0 && Math.abs(e.clientX - startX) < 6) return;
      if (pick < 0) { bar.classList.add('is-scrub'); try { bar.setPointerCapture(e.pointerId); } catch (err) {} }
      choose(e.clientX);
    });
    bar.addEventListener('pointerup', function (e) {
      if (startX === null) return;
      if (pick < 0) choose(e.clientX);
      release(true);
    });
    bar.addEventListener('pointercancel', function () { release(false); });
    var queue = function () { if (!queued) { queued = true; requestAnimationFrame(update); } };
    /* Section lengths change as images, diagrams and embeds load. */
    var resize = function () { fills.forEach(function (f) { f.parentNode.style.flexGrow = ''; }); queue(); };
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', resize);
    window.addEventListener('load', resize);
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(prose);
    update();
  }

  /* 3. Share. The menu works as the tool site's Share menu does (shared.js
     SharedShare): opened under its button, arrow keys between rows, Escape
     or Tab back to the button. Its list moves to the body when it opens, so
     no box can clip it. */
  var shareMenus = document.querySelectorAll('.share-menu');
  var openShare = null;
  function shareRows(m) { return Array.prototype.slice.call(m.list.querySelectorAll('.share-opt')); }
  /* Below the button, right edges lined up; above it when there is no room. */
  function placeList(btn, list) {
    var r = btn.getBoundingClientRect(), vw = root.clientWidth, vh = window.innerHeight;
    var w = Math.min(292, vw - 16);
    list.style.width = w + 'px';
    list.style.left = Math.max(8, Math.min(r.right - w, vw - w - 8)) + 'px';
    var below = vh - r.bottom - 12, above = r.top - 12, cap = 420;
    if (below < Math.min(cap, 260) && above > below) {
      list.style.top = ''; list.style.bottom = (vh - r.top + 4) + 'px'; list.style.maxHeight = Math.min(cap, above) + 'px';
    } else {
      list.style.bottom = ''; list.style.top = (r.bottom + 4) + 'px'; list.style.maxHeight = Math.min(cap, Math.max(below, 160)) + 'px';
    }
  }
  function closeShare(m, refocus) {
    m.list.classList.remove('is-open');
    m.btn.setAttribute('aria-expanded', 'false');
    if (openShare === m) openShare = null;
    if (refocus) m.btn.focus({ preventScroll: true });
  }
  function showShare(m) {
    if (openShare && openShare !== m) closeShare(openShare);
    if (m.list.parentNode !== document.body) document.body.appendChild(m.list);
    m.list.classList.add('is-open');
    m.btn.setAttribute('aria-expanded', 'true');
    placeList(m.btn, m.list);
    openShare = m;
  }
  /* The button's own words say "Link copied" for a moment. */
  function flashShare(m) {
    var el = m.btn.querySelector('.share-label');
    if (el.__t) clearTimeout(el.__t); else el.__text = el.textContent;
    el.textContent = m.box.dataset.copied;
    el.__t = setTimeout(function () { el.textContent = el.__text; el.__t = null; }, 1600);
  }
  function copyText(text) {
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) {}
      ta.remove();
      return ok ? Promise.resolve() : Promise.reject(new Error('copy'));
    }
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).catch(fallback);
    return fallback();
  }

  Array.prototype.forEach.call(shareMenus, function (box) {
    var m = { box: box, btn: box.querySelector('.share-toggle'), list: box.querySelector('.share-list') };
    box.hidden = false;
    m.btn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (openShare === m) { closeShare(m); return; }
      showShare(m);
      shareRows(m)[0].focus({ preventScroll: true });
    });
    m.btn.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      showShare(m);
      var r = shareRows(m);
      r[e.key === 'ArrowDown' ? 0 : r.length - 1].focus({ preventScroll: true });
    });
    m.list.addEventListener('click', function (e) {
      e.stopPropagation();
      var b = e.target.closest('.share-opt');
      if (!b) return;
      closeShare(m, true);
      // The three networks are plain links and open on their own.
      if (b.tagName === 'BUTTON') copyText(m.box.dataset.url).then(function () { flashShare(m); }, function () {});
    });
    m.list.addEventListener('mousemove', function (e) {
      var b = e.target.closest('.share-opt');
      if (b && b !== document.activeElement && m.list.contains(document.activeElement)) b.focus({ preventScroll: true });
    });
    m.list.addEventListener('keydown', function (e) {
      var r = shareRows(m), i = r.indexOf(document.activeElement), to = null;
      if (e.key === 'ArrowDown') to = r[(i + 1) % r.length];
      else if (e.key === 'ArrowUp') to = r[(i - 1 + r.length) % r.length];
      else if (e.key === 'Home') to = r[0];
      else if (e.key === 'End') to = r[r.length - 1];
      else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); closeShare(m, true); return; }
      else return;
      e.preventDefault();
      to.focus();
    });
  });
  if (shareMenus.length) {
    document.addEventListener('click', function () { if (openShare) closeShare(openShare); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && openShare) closeShare(openShare, true); });
    window.addEventListener('scroll', function (e) { if (openShare && !openShare.list.contains(e.target)) closeShare(openShare); }, true);
    window.addEventListener('resize', function () { if (openShare) closeShare(openShare); });
  }

  /* The floating Share shows while neither the header's nor the footer's
     Share is on screen, so the reader can share from anywhere in the post. */
  var shareFloat = document.querySelector('.share-float');
  if (shareFloat && 'IntersectionObserver' in window) {
    var seen = new Set();
    var fio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) seen.add(en.target); else seen.delete(en.target); });
      var on = seen.size === 0;
      shareFloat.classList.toggle('is-shown', on);
      if (!on && openShare && shareFloat.contains(openShare.btn)) closeShare(openShare);
    });
    Array.prototype.forEach.call(document.querySelectorAll('.post-actions'), function (el) { fio.observe(el); });
  }

  /* 4. Lists: search by title or author, filter by genre. */
  var tools = document.querySelector('.list-tools');
  var grid = document.querySelector('main > .card-grid');
  var cards = grid ? Array.prototype.slice.call(grid.querySelectorAll('.card')) : [];
  if (tools && cards.length >= 6) {
    var find = document.getElementById('find'), none = document.getElementById('find-none');
    var box = tools.querySelector('.genres'), genre = '';
    var fold = function (s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
    var apply = function () {
      var q = fold(find.value.trim()), n = 0;
      cards.forEach(function (c) {
        var on = (!genre || c.dataset.genre === genre) && (!q || fold(c.dataset.find).indexOf(q) > -1);
        c.hidden = !on; if (on) n++;
      });
      none.hidden = n > 0;
      window.dispatchEvent(new Event('resize'));   // the row an ad balances has changed
    };
    var names = cards.map(function (c) { return c.dataset.genre; })
      .filter(function (g, i, all) { return g && all.indexOf(g) === i; }).sort();
    if (names.length > 1) [''].concat(names).forEach(function (g) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = g || box.dataset.all;
      b.setAttribute('aria-pressed', g === '' ? 'true' : 'false');
      b.addEventListener('click', function () {
        genre = g;
        Array.prototype.forEach.call(box.children, function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        apply();
      });
      box.appendChild(b);
    });
    find.addEventListener('input', apply);
    tools.hidden = false;
  }
})();

/* 5. Ads only balance an uneven list; the lists hold pages alone. A grid's last row, when
   it is short, gets one in-feed tile spanning the empty cells. The gap follows the number
   of columns, so it is worked out again on a resize. A tile is pushed to AdSense the first
   time it is shown, and one that comes back unfilled is replaced by the next unit (it
   waits invisible until it is filled, so nothing shows a bare box). */
(function () {
  var d = document.body.dataset;
  if (!d.adUnits) return;
  var units;
  try { units = JSON.parse(d.adUnits); } catch (e) { return; }
  if (!units) return;

  function push() { try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {} }
  function shown(el) { return getComputedStyle(el).display !== 'none'; }
  function isAd(el) { return el.classList.contains('ad-slot'); }
  function columns(grid) {
    return getComputedStyle(grid).gridTemplateColumns.split(' ').filter(function (c) { return c && c !== 'none'; }).length || 1;
  }
  function unfilled(aside) { var i = aside.querySelector('ins'); return i && i.getAttribute('data-ad-status') === 'unfilled'; }

  function makeTile(unit) {
    var aside = document.createElement('aside');
    aside.className = 'ad-slot ad-feed';
    aside.setAttribute('aria-label', d.adLabel);
    aside.hidden = true;
    var label = document.createElement('p');
    label.className = 'ad-label';
    label.textContent = d.adLabel;
    var ins = document.createElement('ins');
    ins.className = 'adsbygoogle';
    ins.style.display = 'block';
    ins.dataset.adFormat = 'fluid';
    ins.dataset.adLayoutKey = unit.key;
    ins.dataset.adClient = d.adClient;
    ins.dataset.adSlot = unit.slot;
    aside.appendChild(label);
    aside.appendChild(ins);
    return aside;
  }

  // One list and its filler. The kind of page it lists picks the units to try.
  function Filler(list) {
    this.list = list;
    this.units = units[list.dataset.kind] || [];
    this.tiles = [];
    this.failed = 0;
    var self = this;
    new MutationObserver(function () { self.update(); })
      .observe(list, { subtree: true, attributes: true, attributeFilter: ['data-ad-status'] });
  }
  Filler.prototype.items = function () {
    return Array.prototype.filter.call(this.list.children, function (el) {
      return !isAd(el) && shown(el);
    });
  };
  // Show `want` tiles at the end of the list, making new ones as needed.
  Filler.prototype.show = function (want) {
    var self = this;
    this.tiles = this.tiles.filter(function (t) {
      if (!unfilled(t)) return true;
      t.remove(); self.failed++;
      return false;
    });
    // Never an ad beside a lone card.
    if (this.items().length < 2) want = 0;
    // A tile left unfilled is replaced by the next unit; once each unit has
    // failed here, the gap stays.
    while (this.tiles.length < want && this.failed < this.units.length) {
      var t = makeTile(this.units[this.failed]);
      this.list.appendChild(t);
      this.tiles.push(t);
    }
    var span = this.span || 1;
    this.tiles.forEach(function (t, i) {
      var on = i < want;
      t.hidden = !on;
      t.style.gridColumn = on && span > 1 ? 'span ' + span : '';
      if (on && !t.dataset.pushed) { t.dataset.pushed = '1'; push(); }
    });
  };
  // The cells left empty in the grid's last row.
  Filler.prototype.update = function () {
    if (this.busy) return;
    this.busy = true;
    var cols = columns(this.list), pos = this.items().length % cols;
    // One tile, as wide as the gap: a row needs balancing, not filling up.
    this.span = cols > 1 && pos ? cols - pos : 0;
    this.show(this.span ? 1 : 0);
    this.busy = false;
  };

  var grids = Array.prototype.map.call(document.querySelectorAll('.card-grid[data-kind]'), function (g) { return new Filler(g); });
  function all() { grids.forEach(function (g) { g.update(); }); }
  all();
  var t;
  window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(all, 150); });
})();
