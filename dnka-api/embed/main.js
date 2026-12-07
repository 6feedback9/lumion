/* Data source: the DNKa' API on Cloudflare (dnka-api Worker). The embeds below
   still build their old Supabase URLs, so they're mapped here; if the API is
   unreachable, the last exported copy on dnka.pages.dev/fallback/ is used so
   the sites never lose their banners / partners / instructors. */
(function () {
  if (window.__dnkaFallback) return;
  window.__dnkaFallback = true;
  var S = 'https://okayenoycyzjufxgflhs.supabase.co/rest/v1/';
  var API = 'https://dnka-api.dnka-world.workers.dev/';
  var F = 'https://dnka.pages.dev/fallback/';
  var orig = window.fetch.bind(window);
  function route(p) {
    var m;
    if (p.indexOf('rpc/live_banners') === 0) {
      m = /p_lang=([a-z]+)/.exec(p);
      var lang = m ? m[1] : 'pl';
      return { api: 'banners?lang=' + lang, fb: 'banners_' + lang + '.json' };
    }
    if (p.indexOf('instructors') === 0) {
      var pl = /country_code=eq\.PL/.test(p);
      return { api: 'instructors' + (pl ? '?country=PL' : ''), fb: 'instructors' + (pl ? '_pl' : '') + '.json' };
    }
    if (p.indexOf('partners') === 0) return { api: 'partners', fb: 'partners.json' };
    if (p.indexOf('site_settings') === 0) {
      m = /key=eq\.([^&]+)/.exec(p);
      if (!m) return null;
      var key = decodeURIComponent(m[1]);
      return { api: 'settings/' + encodeURIComponent(key), fb: 'settings_' + key + '.json' };
    }
    return null;
  }
  window.fetch = function (input, init) {
    var u = typeof input === 'string' ? input : (input && input.url) || '';
    if (u.indexOf(S) !== 0) return orig(input, init);
    var p = u.slice(S.length);
    var method = ((init && init.method) || 'GET').toUpperCase();
    if (method === 'POST' && p.indexOf('partner_applications') === 0) {
      return orig(API + 'applications', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: init && init.body });
    }
    var r = method === 'GET' ? route(p) : null;
    if (!r) return orig(input, init);
    return orig(API + r.api).then(
      function (res) { return res.ok ? res : orig(F + r.fb); },
      function () { return orig(F + r.fb); }
    );
  };
})();

(function () {
  'use strict';

  var SUPABASE_URL = 'https://okayenoycyzjufxgflhs.supabase.co';
  var SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rYXllbm95Y3l6anVmeGdmbGhzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI0ODQ5MTQsImV4cCI6MjEwODA2MDkxNH0.OkAqjC42pnfpKeU1XYqj_eL7hIyZKmNblq0P3-sEFT4';
  var AUTOPLAY_MS = 6000;

  // Domain -> language map. 'pl' is the default/fallback (also the base fields
  // with no suffix). Falls back to <html lang="..">, then to 'pl', for any
  // domain not listed here.
  var LANG_BY_HOST = {
    'dnka.com.pl': 'pl',
    'www.dnka.com.pl': 'pl',
    'dnka.store': 'uk',
    'www.dnka.store': 'uk',
    'dnka.world': 'en',
    'www.dnka.world': 'en'
  };

  function detectLang() {
    var byHost = LANG_BY_HOST[location.hostname];
    if (byHost) return byHost;
    var htmlLang = (document.documentElement.lang || '').toLowerCase().slice(0, 2);
    if (htmlLang === 'en') return 'en';
    if (htmlLang === 'uk' || htmlLang === 'ua') return 'uk';
    return 'pl';
  }

  // 'pl' fields have no suffix (heading, description, button_text, button_link).
  // EN/UK fields are heading_en/heading_uk etc. Falls back to the PL field
  // whenever a translation is missing, so an untranslated banner never renders blank.
  function pick(b, field, lang) {
    if (lang !== 'pl') {
      var v = b[field + '_' + lang];
      if (v) return v;
    }
    return b[field] || '';
  }

  // Extra per-banner look settings from the admin (all optional; a banner
  // without them renders exactly as before). Stored as JSON in b.layout:
  //   d / m = computer / phone: { sep, bx, by } button placed on its own
  //   (0-100 across the same box as the text block), { ix, iy, iz } computer
  //   photo crop + zoom, { read: 'shadow' | 'dark' } text readability.
  function layoutOf(b) {
    var l = b && b.layout;
    if (typeof l === 'string') { try { l = JSON.parse(l); } catch (e) { l = null; } }
    if (!l || typeof l !== 'object') l = {};
    return { d: l.d && typeof l.d === 'object' ? l.d : {}, m: l.m && typeof l.m === 'object' ? l.m : {} };
  }
  function num(v) { return v !== null && v !== undefined && v !== '' && isFinite(+v); }
  function frac01(v) { return Math.max(0, Math.min(100, +v)) / 100; }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c];
    });
  }

  // Desktop photos are usually wide/landscape and crop badly into a tall
  // mobile box. If a banner has a separate mobile-cropped image saved,
  // serve it under 768px via <picture> — the browser picks it natively,
  // no JS/resize-listener needed. Falls back to the one image otherwise.
  // The mobile-image crop focus (0-100 each axis, from dragging the photo
  // in the admin) is passed through as CSS vars so it only takes effect
  // under the same 768px breakpoint (see style.css) — same <img>, so it
  // can't be an inline object-position or it'd win on desktop too.
  // loading 'deferred': the URLs go into data-src/data-srcset and nothing is
  // fetched until loadSlideImages() swaps them in. Hero slides need this —
  // they're all stacked in the same box, so to the browser every one of them
  // is "in the viewport" and loading="lazy" downloaded all ~15 at once.
  // 'deferred-lazy' is the same, but becomes loading="lazy" once swapped in
  // (category banners, which sit below the fold). 'priority' is the LCP
  // image: eager + fetchpriority=high so it isn't queued behind fonts/scripts.
  function imgMarkup(cls, url, mobileUrl, mobilePosX, mobilePosY, mobileZoom, alt, loading, desk) {
    var style = mobileUrl ? ' style="--pos-mobile-x:' + (mobilePosX == null ? 50 : mobilePosX) + '%;--pos-mobile-y:' + (mobilePosY == null ? 50 : mobilePosY) + '%;--zoom-mobile:' + (mobileZoom == null ? 100 : mobileZoom) + '"' : '';
    // computer photo crop/zoom (admin) — only for banners where it was set
    if (desk && (num(desk.ix) || num(desk.iy) || num(desk.iz))) {
      var dv = '--pos-desk-x:' + (num(desk.ix) ? Math.max(0, Math.min(100, +desk.ix)) : 50) + '%;--pos-desk-y:' + (num(desk.iy) ? Math.max(0, Math.min(100, +desk.iy)) : 50) + '%;--zoom-desk:' + (num(desk.iz) ? Math.max(100, Math.min(300, +desk.iz)) : 100);
      style = style ? style.slice(0, -1) + ';' + dv + '"' : ' style="' + dv + '"';
      cls += ' has-desk-img';
    }
    var deferred = loading === 'deferred' || loading === 'deferred-lazy';
    var srcAttr = deferred ? 'data-src' : 'src';
    var loadingAttr = loading === 'deferred-lazy' ? 'lazy' : (deferred || loading === 'priority') ? 'eager' : loading;
    var img = '<img class="' + cls + '" ' + srcAttr + '="' + escapeHtml(url) + '" alt="' + escapeHtml(alt) + '" loading="' + loadingAttr + '"' + (loading === 'priority' ? ' fetchpriority="high"' : '') + style + '>';
    if (!mobileUrl) return img;
    return '<picture><source media="(max-width: 768px)" ' + (deferred ? 'data-srcset' : 'srcset') + '="' + escapeHtml(mobileUrl) + '">' + img + '</picture>';
  }

  function loadSlideImages(slide) {
    if (!slide) return;
    slide.querySelectorAll('source[data-srcset]').forEach(function (el) {
      el.setAttribute('srcset', el.getAttribute('data-srcset'));
      el.removeAttribute('data-srcset');
    });
    slide.querySelectorAll('img[data-src]').forEach(function (el) {
      el.setAttribute('src', el.getAttribute('data-src'));
      el.removeAttribute('data-src');
    });
  }

  // live_banners() checks the per-language on/off flag and the scheduled
  // show-from/show-until window against the database clock, so a banner
  // scheduled for 12:00 appears at 12:00 regardless of the visitor's own
  // clock, and its content isn't served at all before then.
  // The key goes in the query string rather than apikey/Authorization
  // headers: custom headers make it a non-simple CORS request, so the browser
  // sent an OPTIONS preflight first and waited a whole extra round trip
  // before the banners (and so the LCP image) could even be requested.
  function fetchBanners(lang) {
    var url = SUPABASE_URL + '/rest/v1/rpc/live_banners?p_lang=' + encodeURIComponent(lang) + '&apikey=' + SUPABASE_ANON_KEY;
    return fetch(url).then(function (res) {
      if (!res.ok) throw new Error('banners fetch failed: ' + res.status);
      return res.json();
    });
  }

  // Per-language visibility: 'active' is the PL flag, 'active_en'/'active_uk' the others.
  function isActiveForLang(b, lang) {
    return b['active' + (lang === 'pl' ? '' : '_' + lang)] !== false;
  }

  function contentMarkup(b, lang) {
    var heading = pick(b, 'heading', lang);
    var description = pick(b, 'description', lang);
    var buttonText = pick(b, 'button_text', lang);
    var buttonLink = pick(b, 'button_link', lang);
    var hasButton = buttonText && buttonLink;
    // where the heading/text/button block sits on phones (0 = top, 100 = bottom),
    // set per banner in the admin; null keeps it vertically centred
    var y = b.button_position_mobile;
    var hasY = !(y === null || y === undefined || y === '');
    // on desktop the block can be dropped anywhere on the banner (admin drag
    // → x/y 0–100); null on either axis keeps the default spot
    var dx = b.button_x_desktop, dy = b.button_y_desktop;
    var hasXY = dx !== null && dx !== undefined && dy !== null && dy !== undefined;
    var frac = function (v) { return Math.max(0, Math.min(100, +v)) / 100; };
    var vars = (hasY ? '--btn-y:' + frac(y) + ';' : '') +
      (hasXY ? '--btn-dx:' + frac(dx) + ';--btn-dy:' + frac(dy) + ';' : '');
    // optional extras (admin): button on its own spot, text readability
    var L = layoutOf(b), extra = '';
    var sepD = hasButton && L.d.sep && num(L.d.bx) && num(L.d.by);
    var sepM = hasButton && L.m.sep && num(L.m.bx) && num(L.m.by);
    if (sepD) { extra += ' btn-sep-d'; vars += '--bx-d:' + frac01(L.d.bx) + ';--by-d:' + frac01(L.d.by) + ';'; }
    if (sepM) { extra += ' btn-sep-m'; vars += '--bx-m:' + frac01(L.m.bx) + ';--by-m:' + frac01(L.m.by) + ';'; }
    var readD = L.d.read === 'shadow' || L.d.read === 'dark' ? L.d.read : '';
    var readM = L.m.read === 'shadow' || L.m.read === 'dark' ? L.m.read : '';
    if (readD) extra += ' read-d-' + readD;
    if (readM) extra += ' read-m-' + readM;
    var btnHtml = hasButton ? '<a class="btn dnka-slide-btn" style="color:' + escapeHtml(b.button_text_color || '#000000') + ';background:' + escapeHtml(b.button_bg_color || '#ffffff') + ';" href="' + escapeHtml(buttonLink) + '"><span class="btn-content">' + escapeHtml(buttonText) + '</span></a>' : '';
    var freeBtn = (sepD || sepM) ? btnHtml.replace('class="btn dnka-slide-btn"', 'class="btn dnka-slide-btn dnka-btn-free"') : '';
    // the darkening sits behind wherever the text block is on each device
    var shade = (readD === 'dark' || readM === 'dark')
      ? '<div class="dnka-shade' + (readD === 'dark' ? ' on-d' : '') + (readM === 'dark' ? ' on-m' : '') + '" style="' +
        '--sx-d:' + (hasXY ? Math.round(8 + 84 * frac(dx)) : 12) + '%;--sy-d:' + (hasXY ? Math.round(10 + 80 * frac(dy)) : 50) + '%;' +
        '--sy-m:' + (hasY ? Math.round(8 + 84 * frac(y)) : 50) + '%"></div>'
      : '';
    return (
      shade +
      '<div class="dnka-content' + (hasY ? ' has-btn-y' : '') + (hasXY ? ' has-btn-xy' : '') + extra + '"' +
        (vars ? ' style="' + vars + '"' : '') + '>' +
        '<div class="dnka-col">' +
          (heading ? '<h2 class="dnka-heading">' + escapeHtml(heading) + '</h2>' : '') +
          (description ? '<p class="dnka-desc">' + escapeHtml(description).replace(/\n/g, '<br>') + '</p>' : '') +
          btnHtml +
        '</div>' +
        freeBtn +
      '</div>'
    );
  }

  function heroSlideMarkup(b, i, lang) {
    return (
      '<div class="dnka-slide' + (i === 0 ? ' is-active' : '') + '" data-index="' + i + '">' +
        imgMarkup('dnka-slide-img', b.image_url, b.image_url_mobile, b.image_position_mobile_x, b.image_position_mobile, b.image_zoom_mobile, pick(b, 'heading', lang), i === 0 ? 'priority' : 'deferred', layoutOf(b).d) +
        contentMarkup(b, lang) +
      '</div>'
    );
  }

  function renderHero(section, banners, lang) {
    if (!banners.length) { section.style.display = 'none'; return; }
    section.classList.add('dnka-hero-root');

    var slidesHtml = banners.map(function (b, i) { return heroSlideMarkup(b, i, lang); }).join('');
    var dotsHtml = banners.map(function (_, i) {
      return '<button type="button" class="dnka-dot' + (i === 0 ? ' is-active' : '') + '" data-index="' + i + '" aria-label="Slajd ' + (i + 1) + '"></button>';
    }).join('');

    section.innerHTML =
      '<div class="dnka-slider">' +
        slidesHtml +
        (banners.length > 1
          ? '<button type="button" class="dnka-arrow dnka-arrow--prev" aria-label="Poprzedni">&#8249;</button>' +
            '<button type="button" class="dnka-arrow dnka-arrow--next" aria-label="Następny">&#8250;</button>' +
            '<div class="dnka-dots">' + dotsHtml + '</div>'
          : '');

    if (banners.length <= 1) return;

    var track = section.querySelector('.dnka-slider');
    var slides = Array.prototype.slice.call(section.querySelectorAll('.dnka-slide'));
    var dots = Array.prototype.slice.call(section.querySelectorAll('.dnka-dot'));
    var current = 0;
    var timer = null;

    function goTo(index) {
      index = (index + slides.length) % slides.length;
      slides[current].classList.remove('is-active');
      dots[current].classList.remove('is-active');
      current = index;
      loadSlideImages(slides[current]);
      slides[current].classList.add('is-active');
      dots[current].classList.add('is-active');
      // fetch the one after this while this one is on screen (6s of autoplay)
      loadSlideImages(slides[(current + 1) % slides.length]);
    }
    function next() { goTo(current + 1); }
    function prev() { goTo(current - 1); }
    function startAutoplay() { stopAutoplay(); timer = setInterval(next, AUTOPLAY_MS); }
    function stopAutoplay() { if (timer) clearInterval(timer); timer = null; }

    section.querySelector('.dnka-arrow--next').addEventListener('click', function () { next(); startAutoplay(); });
    section.querySelector('.dnka-arrow--prev').addEventListener('click', function () { prev(); startAutoplay(); });
    dots.forEach(function (dot) {
      dot.addEventListener('click', function () { goTo(parseInt(dot.dataset.index, 10)); startAutoplay(); });
    });

    track.addEventListener('mouseenter', stopAutoplay);
    track.addEventListener('mouseleave', startAutoplay);

    var touchStartX = null;
    track.addEventListener('touchstart', function (e) { touchStartX = e.touches[0].clientX; }, { passive: true });
    track.addEventListener('touchend', function (e) {
      if (touchStartX === null) return;
      var dx = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(dx) > 40) { dx < 0 ? next() : prev(); startAutoplay(); }
      touchStartX = null;
    }, { passive: true });

    // second slide starts downloading once the first one is in, so it doesn't
    // compete with the image the visitor actually sees first
    var firstImg = slides[0].querySelector('img');
    var preloadSecond = function () { loadSlideImages(slides[1]); };
    if (!firstImg || firstImg.complete) preloadSecond();
    else { firstImg.addEventListener('load', preloadSecond); firstImg.addEventListener('error', preloadSecond); }

    startAutoplay();
  }

  function renderCategory(section, b, lang) {
    if (!b) { section.style.display = 'none'; return; }
    section.classList.add('dnka-cat-root');
    section.innerHTML =
      imgMarkup('dnka-cat-img', b.image_url, b.image_url_mobile, b.image_position_mobile_x, b.image_position_mobile, b.image_zoom_mobile, pick(b, 'heading', lang), 'deferred-lazy', layoutOf(b).d) +
      contentMarkup(b, lang);
  }

  // "Kupić stacjonarnie" (dnka.com.pl/kupic-stacjonarnie/): the voivodeship
  // <select> filters the stores list but never touched the URL. Same idea as
  // the partners page's ?country= — the choice goes into ?wojewodztwo=<slug>,
  // and opening such a link pre-selects it. Lives here rather than in
  // native-enhancer because this script is the one loaded on dnka.com.pl.
  // The change listener is delegated on document so it survives the widget
  // re-rendering its <select>.
  var VOIVODESHIP_SLUGS = ['dolnoslaskie', 'kujawsko-pomorskie', 'lubelskie', 'lubuskie', 'lodzkie', 'malopolskie', 'mazowieckie', 'opolskie', 'podkarpackie', 'podlaskie', 'pomorskie', 'slaskie', 'swietokrzyskie', 'warminsko-mazurskie', 'wielkopolskie', 'zachodniopomorskie'];
  var REGION_PARAM = 'wojewodztwo';

  function voivodeshipSlug(text) {
    if (!text) return null;
    var s = String(text).toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/^\s*(wojewodztwo|woj\.?)\s*/, '').replace(/\s*-\s*/g, '-').replace(/\s+/g, ' ').trim();
    return VOIVODESHIP_SLUGS.indexOf(s) !== -1 ? s : null;
  }

  function optionSlug(opt) { return voivodeshipSlug(opt.textContent) || voivodeshipSlug(opt.value); }

  function isRegionSelect(el) {
    if (!el || el.tagName !== 'SELECT') return false;
    var hits = 0;
    for (var i = 0; i < el.options.length; i++) if (optionSlug(el.options[i])) hits++;
    return hits >= 3;
  }

  function initStoresRegionLink() {
    if (location.pathname.indexOf('kupic-stacjonarnie') === -1) return;

    document.addEventListener('change', function (e) {
      if (!isRegionSelect(e.target)) return;
      var opt = e.target.options[e.target.selectedIndex];
      var slug = opt ? optionSlug(opt) : null;
      var url = new URL(location.href);
      if (slug) url.searchParams.set(REGION_PARAM, slug);
      else url.searchParams.delete(REGION_PARAM);
      history.replaceState(null, '', url.toString());
    });

    var wanted = voivodeshipSlug(new URLSearchParams(location.search).get(REGION_PARAM));
    if (!wanted) return;

    function findSelect() {
      var selects = document.querySelectorAll('select');
      for (var i = 0; i < selects.length; i++) if (isRegionSelect(selects[i])) return selects[i];
      return null;
    }

    // The options may be static HTML while the stores list (partners_new.php)
    // arrives later, so the widget may not be listening yet on the first
    // try — re-apply a few times while the visitor hasn't picked anything else.
    var userChanged = false;
    var applying = false;
    document.addEventListener('change', function (e) { if (!applying && isRegionSelect(e.target)) userChanged = true; });

    function apply() {
      if (userChanged) return true;
      var select = findSelect();
      if (!select) return false;
      for (var i = 0; i < select.options.length; i++) {
        if (optionSlug(select.options[i]) === wanted) {
          select.selectedIndex = i;
          applying = true;
          try { select.dispatchEvent(new Event('change', { bubbles: true })); } finally { applying = false; }
          return true;
        }
      }
      return false;
    }

    [0, 600, 1500, 3000].forEach(function (ms) { setTimeout(apply, ms); });
    var observer = new MutationObserver(function () {
      if (apply()) observer.disconnect();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    setTimeout(function () { observer.disconnect(); }, 20000);
  }

  // "Our technologists / instructors" (dnka.world/our-instructors/): the
  // country and category <select>s go into ?country=<slug>&category=<slug>,
  // and opening such a link pre-selects them. The widget's markup isn't
  // ours, so the selects are taken in page order: first = country,
  // second = category; option 0 is the "All ..." choice.
  var INSTRUCTOR_PARAMS = ['country', 'category'];

  function slugify(text) {
    return String(text || '').toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  function initInstructorsLink() {
    if (location.pathname.indexOf('our-instructors') === -1) return;

    function filterSelects() {
      return Array.prototype.filter.call(document.querySelectorAll('select'), function (s) {
        return s.options.length > 1 && !s.closest('header, footer');
      }).slice(0, INSTRUCTOR_PARAMS.length);
    }

    var applying = false;
    var userChanged = false;

    document.addEventListener('change', function (e) {
      var i = filterSelects().indexOf(e.target);
      if (i === -1) return;
      if (!applying) userChanged = true;
      var s = e.target;
      var url = new URL(location.href);
      if (s.selectedIndex > 0) url.searchParams.set(INSTRUCTOR_PARAMS[i], slugify(s.options[s.selectedIndex].textContent));
      else url.searchParams.delete(INSTRUCTOR_PARAMS[i]);
      history.replaceState(null, '', url.toString());
    });

    var query = new URLSearchParams(location.search);
    var wanted = INSTRUCTOR_PARAMS.map(function (p) { return slugify(query.get(p)); });
    if (!wanted.some(Boolean)) return;

    // The options arrive with the widget's data, and its listeners may attach
    // later still — re-apply a few times until the visitor picks something.
    function apply() {
      if (userChanged) return true;
      var selects = filterSelects();
      var done = true;
      wanted.forEach(function (slug, i) {
        if (!slug) return;
        var s = selects[i];
        if (!s) { done = false; return; }
        for (var j = 1; j < s.options.length; j++) {
          if (slugify(s.options[j].textContent) === slug || slugify(s.options[j].value) === slug) {
            s.selectedIndex = j;
            applying = true;
            try { s.dispatchEvent(new Event('change', { bubbles: true })); } finally { applying = false; }
            return;
          }
        }
        done = false;
      });
      return done;
    }

    [0, 600, 1500, 3000].forEach(function (ms) { setTimeout(apply, ms); });
    var observer = new MutationObserver(function () { if (apply()) observer.disconnect(); });
    observer.observe(document.body, { childList: true, subtree: true });
    setTimeout(function () { observer.disconnect(); }, 20000);
  }

  // Product-card videos. Content editors paste YouTube links in two broken
  // ways: an embed iframe with the watch page's "&t=38s" glued onto the
  // video id (".../embed/ID&t=38s" — YouTube shows its error screen), or a
  // plain watch link instead of the embed code (renders as bare text). Both
  // are normalised into the same player markup the working cards use.
  var YT_ID = /^[A-Za-z0-9_-]{11}$/;

  function parseYouTube(raw) {
    var u;
    try { u = new URL(raw, location.href); } catch (e) { return null; }
    var host = u.hostname.replace(/^(www\.|m\.)/, '');
    var id = null;
    if (host === 'youtu.be') {
      id = u.pathname.split('/')[1];
    } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      var parts = u.pathname.split('/');
      if (parts[1] === 'watch') id = u.searchParams.get('v');
      else if (parts[1] === 'embed' || parts[1] === 'shorts' || parts[1] === 'live') id = parts[2];
    }
    if (!id) return null;
    // ".../embed/ID&t=38s" — the bogus suffix ends up inside the path segment
    var glued = id.split('&');
    id = glued[0];
    if (!YT_ID.test(id)) return null;
    var t = u.searchParams.get('start') || u.searchParams.get('t');
    for (var i = 1; i < glued.length && !t; i++) {
      var kv = glued[i].split('=');
      if (kv[0] === 't' || kv[0] === 'start') t = kv[1];
    }
    return { id: id, start: parseStart(t) };
  }

  // "38", "38s", "1m2s", "1h2m3s" -> seconds
  function parseStart(t) {
    if (!t) return 0;
    if (/^\d+$/.test(t)) return +t;
    var m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(t);
    return m ? (+(m[1] || 0)) * 3600 + (+(m[2] || 0)) * 60 + (+(m[3] || 0)) : 0;
  }

  function embedSrc(v) {
    return 'https://www.youtube.com/embed/' + v.id + (v.start ? '?start=' + v.start : '');
  }

  function makePlayer(v) {
    var f = document.createElement('iframe');
    f.src = embedSrc(v);
    f.width = '100%';
    f.height = '315';
    f.title = 'YouTube video player';
    f.setAttribute('frameborder', '0');
    f.setAttribute('loading', 'lazy');
    f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    f.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');
    f.setAttribute('allowfullscreen', '');
    return f;
  }

  function fixProductVideos() {
    // broken embeds — only rewrite when the id has junk glued onto it, so
    // well-formed embeds (with their own query params) are left untouched
    document.querySelectorAll('iframe[src*="youtube"]').forEach(function (f) {
      var src = f.getAttribute('src') || '';
      if (!/\/embed\/[A-Za-z0-9_-]{11}&/.test(src)) return;
      var v = parseYouTube(src);
      if (v) f.setAttribute('src', embedSrc(v));
    });

    // bare links: a description paragraph that holds nothing but one YouTube
    // URL (linked or plain text). Links inside running text stay links.
    document.querySelectorAll('.product__section .text p, .product-description p').forEach(function (p) {
      if (p.querySelector('iframe, img, video')) return;
      var text = p.textContent.trim();
      var links = p.querySelectorAll('a');
      var raw = null;
      if (links.length === 1 && links[0].textContent.trim() === text) raw = links[0].getAttribute('href');
      else if (!links.length && /^https?:\/\/\S+$/.test(text)) raw = text;
      if (!raw) return;
      var v = parseYouTube(raw);
      if (!v) return;
      p.textContent = '';
      p.appendChild(makePlayer(v));
    });
  }

  // embed/ folder this script was loaded from (currentScript is only set
  // while the script first runs, so it's captured here, not in init)
  var EMBED_BASE = (document.currentScript && document.currentScript.src || '').replace(/[^\/]*$/, '') ||
    'https://dnka.pages.dev/embed/';

  // "Instruktorzy" page (dnka.com.pl/instruktorzy-dnka/): the cards live in
  // instructors.js, fetched only on that page so no other page pays for it.
  // Recognised by URL as well as by <div id="dnka-instructors">, because
  // Horoshop's page editor drops an empty div on save.
  function loadInstructors() {
    if (!document.getElementById('dnka-instructors') && !/^\/instruktorzy/.test(location.pathname)) return;
    var s = document.createElement('script');
    s.src = EMBED_BASE + 'instructors.js';
    s.charset = 'utf-8';
    s.async = true;
    document.head.appendChild(s);
  }

  function init() {
    initStoresRegionLink();
    initInstructorsLink();
    fixProductVideos();
    loadInstructors();

    // Horoshop only puts 'banners--cover' on the first (hero) section — the
    // category banner slots after it carry 'banners--wide' instead. Match on
    // the shared 'banners' class alone so category sections aren't skipped
    // (that was the actual bug: sections.length was always 1, so the
    // category-rendering loop below never ran at all, on any device).
    var sections = document.querySelectorAll('section.banners');
    if (!sections.length) return;

    var lang = detectLang();

    fetchBanners(lang).then(function (all) {
      var hero = all.filter(function (b) { return b.placement === 'hero' && isActiveForLang(b, lang); });
      var category = all.filter(function (b) { return b.placement === 'category' && isActiveForLang(b, lang); });

      renderHero(sections[0], hero, lang);
      for (var i = 0; i < sections.length - 1; i++) {
        renderCategory(sections[i + 1], category[i], lang);
      }

      // category banners are close enough below the fold that the browser
      // fetched them right alongside the first hero slide, splitting a slow
      // mobile connection three ways. Hold them until that slide is in.
      var loadCategories = function () {
        for (var j = 1; j < sections.length; j++) loadSlideImages(sections[j]);
      };
      var firstHeroImg = sections[0].querySelector('.dnka-slide-img');
      if (!firstHeroImg || firstHeroImg.complete) loadCategories();
      else {
        firstHeroImg.addEventListener('load', loadCategories);
        firstHeroImg.addEventListener('error', loadCategories);
        setTimeout(loadCategories, 4000);
      }
    }).catch(function (err) {
      console.error('[dnka-banners]', err);
      // our stylesheet hides these sections until dnka-hero-root/dnka-cat-root
      // is added — if the fetch itself fails, undo that so visitors at least
      // see Horoshop's own native content instead of a permanently blank box
      sections.forEach(function (s) { s.style.visibility = 'visible'; });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
