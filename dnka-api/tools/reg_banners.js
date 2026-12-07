// Renders each site's home page twice — live embed files vs the new ones —
// and compares the banner sections' HTML and screenshots of every slide.
const { chromium, devices } = require('playwright');
const fs = require('fs');
const D = process.env.WORK || '/vercel/';
const NEW = { js: fs.readFileSync(D + (process.env.SRC||'new') + '/embed/main.js', 'utf8'), css: fs.readFileSync(D + (process.env.SRC||'new') + '/embed/style.css', 'utf8') };
const MOCK = process.env.MOCK ? JSON.parse(fs.readFileSync(process.env.MOCK, 'utf8')) : null; // {lang: banners[]}
const OUT = D + (process.env.OUT || 'reg') + '/';
const sites = [['pl', 'https://dnka.com.pl/'], ['en', 'https://dnka.world/'], ['uk', 'https://dnka.store/']];

async function run(browser, url, lang, useNew, mobile) {
  const ctx = await browser.newContext(mobile ? { ...devices['iPhone 13'] } : { viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  if (useNew) {
    await p.route('**/dnka.pages.dev/embed/main.js*', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: NEW.js, headers: { 'access-control-allow-origin': '*' } }));
    await p.route('**/dnka.pages.dev/embed/style.css*', r => r.fulfill({ status: 200, contentType: 'text/css', body: NEW.css, headers: { 'access-control-allow-origin': '*' } }));
  }
  if (MOCK) await p.route('**/dnka-api.dnka-world.workers.dev/banners*', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MOCK[lang]), headers: { 'access-control-allow-origin': '*' } }));
  await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await p.waitForSelector('.dnka-hero-root .dnka-slide', { timeout: 45000 });
  await p.waitForTimeout(2500);
  await p.addStyleTag({ content: '*{animation-duration:0s!important;animation-delay:0s!important;transition:none!important}' });
  await p.evaluate(() => { const id = setInterval(() => {}, 1000); for (let k = 0; k <= id; k++) clearInterval(k); });
  const html = await p.evaluate(() => [...document.querySelectorAll('section.banners')].map(s => s.outerHTML.replace(/ is-active/g, '')).join('\n'));
  const n = await p.evaluate(() => document.querySelectorAll('.dnka-hero-root .dnka-slide').length);
  const shots = [];
  for (let i = 0; i < n; i++) {
    await p.evaluate(i => {
      const s = [...document.querySelectorAll('.dnka-hero-root .dnka-slide')];
      s.forEach((x, k) => x.classList.toggle('is-active', k === i));
      s[i].querySelectorAll('[data-src]').forEach(e => { e.src = e.dataset.src; });
      s[i].querySelectorAll('[data-srcset]').forEach(e => { e.srcset = e.dataset.srcset; });
    }, i);
    await p.waitForFunction(i => { const im = document.querySelectorAll('.dnka-hero-root .dnka-slide')[i].querySelector('img'); return im && im.complete && im.naturalWidth > 0; }, i, { timeout: 20000 }).catch(() => {});
    await p.mouse.move(0, 0);
    await p.waitForTimeout(150);
    const el = await p.$('.dnka-hero-root');
    shots.push(await el.screenshot());
  }
  const cats = await p.$$('.dnka-cat-root');
  for (const c of cats) {
    await c.scrollIntoViewIfNeeded();
    await p.evaluate(el => el.querySelectorAll('img').forEach(i => { if (i.dataset.src) i.src = i.dataset.src; }), c);
    await p.waitForTimeout(1200);
    await p.mouse.move(0, 0);
    shots.push(await c.screenshot());
  }
  await ctx.close();
  return { html, shots };
}

(async () => {
  const browser = await chromium.launch();
  const only = process.env.SITE;
  let fail = 0;
  fs.mkdirSync(OUT, { recursive: true });
  for (const [lang, url] of sites) {
    if (only && only !== lang) continue;
    for (const mobile of [false, true]) {
      const a = await run(browser, url, lang, false, mobile);
      const b = await run(browser, url, lang, true, mobile);
      const tag = lang + (mobile ? '-phone' : '-pc');
      const htmlSame = a.html === b.html;
      const diffShots = [];
      for (let i = 0; i < Math.max(a.shots.length, b.shots.length); i++) {
        if (process.env.KEEP) { if (b.shots[i]) fs.writeFileSync(OUT + `${tag}-${i}-new.png`, b.shots[i]); }
        if (!a.shots[i] || !b.shots[i] || !a.shots[i].equals(b.shots[i])) {
          diffShots.push(i);
          if (a.shots[i]) fs.writeFileSync(OUT + `${tag}-${i}-old.png`, a.shots[i]);
          if (b.shots[i]) fs.writeFileSync(OUT + `${tag}-${i}-new.png`, b.shots[i]);
        }
      }
      if (!htmlSame) { fs.writeFileSync(OUT + `${tag}-old.html`, a.html); fs.writeFileSync(OUT + `${tag}-new.html`, b.html); }
      console.log(tag, 'banners', a.shots.length, '| html same:', htmlSame, '| screenshots differ:', diffShots.length ? diffShots.join(',') : 'none');
      if (!htmlSame || diffShots.length) fail++;
    }
  }
  await browser.close();
  console.log(fail ? 'DIFFERENCES FOUND' : 'ALL IDENTICAL');
})();
