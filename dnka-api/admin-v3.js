/* ---------- Layout v3: «Розташування» — computer and phone side by side,
   same height, each with its own settings underneath: where the text sits,
   whether the button sits on its own, the photo crop/zoom, readability.
   Nothing here is saved until the banner's «Зберегти» is pressed.

   Stored in the existing columns (text block: button_x_desktop/_y_desktop,
   button_position_mobile; phone photo: image_position_mobile_x/_mobile,
   image_zoom_mobile) plus one JSON column `layout`:
     { d: { sep, bx, by, ix, iy, iz, read }, m: { sep, bx, by, read } }
   An empty value means «as before», so untouched banners never move.

   The previews use the site's own geometry (embed/style.css) at a reference
   screen — computer 1440×900, phone 390×664 — so what is shown is where it
   lands on the site. ---------- */

const LV3 = {
  d: { W: 1440, H: 900, side: 128, head: 112, top: 24, reserved: 72, hFont: 50, dFont: 23 },
  m: { W: 390, H: 664, side: 24, head: 64, top: 16, reserved: 64, hFont: 24 + 26 * 390 / 1440, dFont: 12 + 11 * 390 / 1440 },
  previewH: 380,
};

function lv3Parse(b){
  let l = b.layout;
  if (typeof l === 'string') { try { l = JSON.parse(l); } catch (e) { l = null; } }
  if (!l || typeof l !== 'object') l = {};
  return { d: Object.assign({}, l.d || {}), m: Object.assign({}, l.m || {}) };
}
const lv3Num = v => v !== null && v !== undefined && v !== '' && isFinite(+v);
const lv3Clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Math.round(v)));

// working copy of everything the «Розташування» tab edits
function lv3State(b){
  const L = lv3Parse(b);
  return {
    d: {
      tx: lv3Num(b.button_x_desktop) && lv3Num(b.button_y_desktop) ? +b.button_x_desktop : null,
      ty: lv3Num(b.button_x_desktop) && lv3Num(b.button_y_desktop) ? +b.button_y_desktop : null,
      sep: !!L.d.sep, bx: lv3Num(L.d.bx) ? +L.d.bx : null, by: lv3Num(L.d.by) ? +L.d.by : null,
      ix: lv3Num(L.d.ix) ? +L.d.ix : null, iy: lv3Num(L.d.iy) ? +L.d.iy : null, iz: lv3Num(L.d.iz) ? +L.d.iz : null,
      read: L.d.read === 'shadow' || L.d.read === 'dark' ? L.d.read : '',
    },
    m: {
      tx: null,
      ty: lv3Num(b.button_position_mobile) ? +b.button_position_mobile : null,
      sep: !!L.m.sep, bx: lv3Num(L.m.bx) ? +L.m.bx : null, by: lv3Num(L.m.by) ? +L.m.by : null,
      ix: lv3Num(b.image_position_mobile_x) ? +b.image_position_mobile_x : null,
      iy: lv3Num(b.image_position_mobile) ? +b.image_position_mobile : null,
      iz: lv3Num(b.image_zoom_mobile) ? +b.image_zoom_mobile : null,
      read: L.m.read === 'shadow' || L.m.read === 'dark' ? L.m.read : '',
    },
  };
}

// what «Зберегти» writes for this tab (only columns this tab owns)
function lv3Payload(b, S){
  const L = lv3Parse(b); // keep any keys this version doesn't know about
  const put = (o, k, v) => { if (v === null || v === undefined || v === '' || v === false) delete o[k]; else o[k] = v; };
  for (const dev of ['d', 'm']) {
    const s = S[dev], o = L[dev];
    put(o, 'sep', s.sep && lv3Num(s.bx) && lv3Num(s.by) ? 1 : null);
    put(o, 'bx', s.sep ? s.bx : null);
    put(o, 'by', s.sep ? s.by : null);
    put(o, 'read', s.read || null);
  }
  put(L.d, 'ix', S.d.ix); put(L.d, 'iy', S.d.iy); put(L.d, 'iz', S.d.iz);
  const clean = {};
  if (Object.keys(L.d).length) clean.d = L.d;
  if (Object.keys(L.m).length) clean.m = L.m;
  const payload = {
    button_x_desktop: S.d.tx, button_y_desktop: S.d.ty,
    button_position_mobile: S.m.ty,
    layout: Object.keys(clean).length ? JSON.stringify(clean) : null,
  };
  if (b.image_url_mobile) {
    payload.image_position_mobile_x = S.m.ix;
    payload.image_position_mobile = S.m.iy;
    payload.image_zoom_mobile = S.m.iz;
  }
  return payload;
}

const LV3_ICON = {
  d: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>',
  m: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/></svg>',
};

function lv3Grid(role){
  const Y = { 0: 'вгорі', 50: 'по центру', 100: 'внизу' }, X = { 0: 'зліва', 50: 'по центру', 100: 'справа' };
  return `<div class="lv-pos9" data-role="${role}">${[0, 50, 100].map(y => [0, 50, 100].map(x =>
    `<button type="button" data-x="${x}" data-y="${y}" title="${Y[y]}, ${X[x]}"><i></i></button>`).join('')).join('')}</div>`;
}

function lv3DeviceHtml(dev){
  const pc = dev === 'd';
  return `
  <div class="lv-dev" data-dev="${dev}">
    <div class="lv-dev-title">${LV3_ICON[dev]} ${pc ? 'Комп\'ютер' : 'Телефон'}</div>
    <div class="lv-stage">
      <div class="lv-pv ${pc ? 'pc' : 'ph'}">
        <div class="lv-frame">
          <img class="lv-img" alt="" draggable="false">
          <div class="lv-grad"></div>
          <div class="lv-shade"></div>
          <div class="lv-head">${pc ? 'шапка і меню сайту' : 'шапка сайту'}</div>
          <div class="lv-col"><h2 class="lv-h"></h2><p class="lv-p"></p><span class="lv-btn"></span></div>
          <span class="lv-btn lv-free"></span>
          <div class="lv-guides"></div>
        </div>
      </div>
    </div>
    <div class="lv-hint">✥ Тягніть мишкою текст або кнопку — вони чіпляються до ліній лінійки (Alt — без чіпляння)</div>
    <div class="lv-warn" data-role="warn">Текст або кнопка заходить під шапку сайту — натисніть «Вгорі» або опустіть нижче.</div>

    <div class="lv-set lv-sepbox">
      <button type="button" class="lv-switch" data-role="sep"><span class="lv-tg"></span><span><b>Кнопка окремо від тексту</b><small data-role="sepnote"></small></span></button>
    </div>
    <div class="lv-set">
      <div class="lv-set-h"><span data-role="ttitle">Текст і кнопка</span><small data-role="tval"></small></div>
      ${pc
        ? `<div class="lv-row">${lv3Grid('tpos')}<div class="lv-note">Оберіть місце одним кліком або перетягніть текст на прев'ю.</div></div>`
        : `<div class="lv-pos3" data-role="tpos"><button type="button" data-y="0"><i></i>Вгорі</button><button type="button" data-y="50"><i></i>Центр</button><button type="button" data-y="100"><i></i>Внизу</button></div>
           <div class="lv-row lv-range"><span>Точно</span><input type="range" min="0" max="100" data-role="ty"><span class="lv-val" data-role="tyv"></span></div>`}
      <button type="button" class="lv-link" data-role="treset">Як за замовчуванням</button>
    </div>
    <div class="lv-set lv-bset">
      <div class="lv-set-h"><span>Кнопка</span><small data-role="bval"></small></div>
      <div class="lv-row">${lv3Grid('bpos')}<div class="lv-note">Оберіть місце кнопки або перетягніть саму кнопку на прев'ю.</div></div>
      <button type="button" class="lv-link" data-role="breset">Повернути кнопку під текст</button>
    </div>
    <div class="lv-set">
      <div class="lv-set-h"><span>Фото</span><small data-role="ival"></small></div>
      <div class="lv-photo-on">
        <div class="lv-row lv-range"><span>Масштаб</span><input type="range" min="100" max="300" data-role="iz"><span class="lv-val" data-role="izv"></span></div>
        <div class="lv-note">Щоб зсунути кадр — над прев'ю оберіть «Мишкою рухаю → Фото» і тягніть фото.</div>
        <button type="button" class="lv-link" data-role="ireset">Фото по центру, без збільшення</button>
      </div>
      <div class="lv-photo-off lv-note">Кадр на телефоні налаштовується, коли завантажено окреме фото для телефона (вкладка «Тексти і фото»).</div>
    </div>
    <div class="lv-set">
      <div class="lv-set-h"><span>Читабельність тексту</span></div>
      <div class="lv-opts" data-role="read">
        <button type="button" data-v="">Без підкладки</button>
        <button type="button" data-v="shadow">Тінь</button>
        <button type="button" data-v="dark">Затемнення</button>
      </div>
    </div>
  </div>`;
}

function buildLayoutEditor(card, placement, b){
  const body = card.querySelector('.card-body');
  if (!body || card.querySelector('.lv-wrap')) return;
  card.classList.add('v3');

  // old position tools are replaced by this tab
  card.querySelectorAll('.btn-pos-d, .btn-pos').forEach(el => el.remove());
  const colD = body.querySelector('.col-desk'), colM = body.querySelector('.col-mob'), fields = body.querySelector('.col-fields');

  // ---- «Тексти і фото»: the fields + simple photo cards. The original
  // upload inputs stay (hidden) so uploading works exactly as before.
  const hidden = document.createElement('div');
  hidden.className = 'lv-hidden';
  if (colD) hidden.appendChild(colD);
  if (colM) hidden.appendChild(colM);
  const photos = document.createElement('div');
  photos.className = 'lv-photos';
  photos.innerHTML = `
    <div class="lv-ph-card">
      <div class="lv-ph-t">${LV3_ICON.d} Фото для комп'ютера</div>
      <div class="lv-ph-img wide">${b.image_url ? `<img src="${escapeAttr(b.image_url)}" alt="">` : '<span>немає фото</span>'}</div>
      <div class="lv-ph-act"><button type="button" class="btn-ghost" data-act="up-d">${b.image_url ? 'Змінити фото' : 'Завантажити фото'}</button></div>
    </div>
    <div class="lv-ph-card">
      <div class="lv-ph-t">${LV3_ICON.m} Фото для телефона <small>необов'язково</small></div>
      <div class="lv-ph-img tall">${b.image_url_mobile ? `<img src="${escapeAttr(b.image_url_mobile)}" alt="">` : '<span>Без окремого фото — на телефоні показується фото для комп\'ютера</span>'}</div>
      <div class="lv-ph-act"><button type="button" class="btn-ghost" data-act="up-m">${b.image_url_mobile ? 'Змінити фото' : 'Завантажити фото'}</button>
      ${b.image_url_mobile ? '<button type="button" class="btn-ghost danger" data-act="clr-m">Прибрати</button>' : ''}</div>
    </div>`;
  photos.querySelector('[data-act=up-d]').addEventListener('click', () => card.querySelector('.file-input').click());
  photos.querySelector('[data-act=up-m]').addEventListener('click', () => card.querySelector('.file-input-mobile').click());
  const clr = photos.querySelector('[data-act=clr-m]');
  if (clr) clr.addEventListener('click', () => { if (confirm('Прибрати окреме фото для телефона? На телефоні показуватиметься фото для комп\'ютера.')) clearMobileImage(placement, card, b.id); });

  const paneTexts = document.createElement('div');
  paneTexts.className = 'lv-pane lv-pane-texts';
  paneTexts.append(photos);
  if (fields) paneTexts.append(fields);
  paneTexts.append(hidden);

  // ---- «Розташування»
  const paneLook = document.createElement('div');
  paneLook.className = 'lv-pane lv-pane-look';
  paneLook.innerHTML = `
    <div class="lv-wrap">
      <div class="lv-toolbar">
        <span class="lv-tl"><span class="lv-lbl">Тексти сайту</span><span class="lv-seg" data-role="lang"><button type="button" data-l="pl" class="on">PL</button><button type="button" data-l="en">EN</button><button type="button" data-l="uk">UA</button></span></span>
        <span class="lv-tl"><span class="lv-lbl">Мишкою рухаю</span><span class="lv-seg" data-role="mode"><button type="button" data-m="text" class="on">Текст / кнопку</button><button type="button" data-m="img">Фото</button></span></span>
        <span class="lv-tl"><button type="button" class="lv-switch lv-ruler-sw" data-role="ruler"><span class="lv-tg"></span><span><b>Лінійка</b></span></button></span>
      </div>
      <div class="lv-dirty">Є незбережені зміни — на сайті з'являться після «Зберегти» внизу.</div>
      <div class="lv-devices">${lv3DeviceHtml('d')}${lv3DeviceHtml('m')}</div>
    </div>`;

  // ---- tab bar
  const tabs = document.createElement('div');
  tabs.className = 'lv-tabs';
  tabs.innerHTML = `<button type="button" class="lv-tab" data-t="texts"><span>1</span>Тексти і фото</button><button type="button" class="lv-tab" data-t="look"><span>2</span>Розташування: комп'ютер і телефон</button>`;
  body.innerHTML = '';
  body.append(tabs, paneTexts, paneLook);

  const S = lv3State(b);
  card._lv3 = { S, dirty: false };
  let lang = 'pl', mode = 'text';
  const tabKey = 'lv3-tab';
  const setTab = t => {
    tabs.querySelectorAll('.lv-tab').forEach(x => x.classList.toggle('on', x.dataset.t === t));
    paneTexts.classList.toggle('on', t === 'texts');
    paneLook.classList.toggle('on', t === 'look');
    try { sessionStorage.setItem(tabKey, t); } catch (e) {}
    if (t === 'look') requestAnimationFrame(renderAllDev);
  };
  tabs.querySelectorAll('.lv-tab').forEach(x => x.addEventListener('click', () => setTab(x.dataset.t)));

  const markDirty = () => {
    card._lv3.dirty = true;
    paneLook.classList.add('is-dirty');
    const save = card.querySelector('.btn-save');
    if (save) save.classList.add('lv-pulse');
  };

  // texts as typed in the «Тексти» tab (falls back to PL like the site)
  const txt = (field, l) => {
    const el = card.querySelector('.f-' + field + '-' + l);
    const v = el ? el.value : '';
    if (v || l === 'pl') return v;
    const pl = card.querySelector('.f-' + field + '-pl');
    return pl ? pl.value : '';
  };
  const colorOf = (cls, def) => { const el = card.querySelector('.' + cls); return el ? el.value : def; };

  function geom(dev){ return LV3[dev]; }
  function presetY(dev, h, wantTop){
    const g = geom(dev);
    const free = g.H - g.reserved - h;
    return free > 0 ? lv3Clamp((wantTop - g.top) / free * 100) : 0;
  }

  function renderDev(dev){
    const root = paneLook.querySelector(`.lv-dev[data-dev="${dev}"]`);
    const g = geom(dev), s = S[dev], pc = dev === 'd';
    const pv = root.querySelector('.lv-pv'), fr = root.querySelector('.lv-frame');
    const k = previewScale(dev);
    pv.style.width = (g.W * k) + 'px'; pv.style.height = (g.H * k) + 'px';
    fr.style.width = g.W + 'px'; fr.style.height = g.H + 'px'; fr.style.transform = `scale(${k})`;

    // photo — the phone shows its own photo only when one is uploaded
    const img = root.querySelector('.lv-img');
    const mobImg = !pc && b.image_url_mobile;
    const src = pc ? b.image_url : (b.image_url_mobile || b.image_url);
    if (src && img.getAttribute('src') !== src) img.src = src;
    const photoOn = pc || !!mobImg;
    const ix = photoOn && lv3Num(s.ix) ? s.ix : 50, iy = photoOn && lv3Num(s.iy) ? s.iy : 50, iz = photoOn && lv3Num(s.iz) ? s.iz : 100;
    img.style.objectPosition = ix + '% ' + iy + '%';
    img.style.transform = `scale(${iz / 100})`;
    root.querySelector('.lv-photo-on').style.display = photoOn ? '' : 'none';
    root.querySelector('.lv-photo-off').style.display = photoOn ? 'none' : '';
    root.querySelector('[data-role=iz]').value = iz;
    root.querySelector('[data-role=izv]').textContent = iz + '%';
    root.querySelector('[data-role=ival]').textContent = photoOn ? (lv3Num(s.ix) || lv3Num(s.iy) || lv3Num(s.iz) ? `кадр ${ix}% · ${iy}%` : 'по центру') : '';

    // texts + button
    const col = root.querySelector('.lv-col'), free = root.querySelector('.lv-free'), inBtn = col.querySelector('.lv-btn');
    const head = txt('heading', lang), desc = txt('description', lang), bt = txt('button-text', lang), bl = txt('button-link', lang);
    const hasBtn = !!(bt && bl);
    col.querySelector('.lv-h').textContent = head; col.querySelector('.lv-h').style.display = head ? '' : 'none';
    col.querySelector('.lv-p').textContent = desc; col.querySelector('.lv-p').style.display = desc ? '' : 'none';
    col.querySelector('.lv-h').style.fontSize = g.hFont + 'px';
    col.querySelector('.lv-p').style.fontSize = g.dFont + 'px';
    for (const el of [inBtn, free]) {
      el.textContent = bt;
      el.style.color = colorOf('f-button-text-color', '#000000');
      el.style.background = colorOf('f-button-bg-color', '#ffffff');
    }
    const sep = hasBtn && s.sep && lv3Num(s.bx) && lv3Num(s.by);
    inBtn.style.display = hasBtn && !sep ? '' : 'none';
    free.style.display = sep ? '' : 'none';

    // text block, same maths as the site
    const innerW = g.W - 2 * g.side;
    const setT = lv3Num(s.ty) && (pc ? lv3Num(s.tx) : true);
    if (pc) { col.style.width = setT ? 'max-content' : '640px'; col.style.maxWidth = '640px'; }
    else { col.style.width = innerW + 'px'; col.style.maxWidth = ''; }
    const w = col.offsetWidth, h = col.offsetHeight;
    let left = g.side, top = (g.H - h) / 2;
    if (setT) {
      const fy = s.ty / 100;
      top = g.top + (g.H - g.reserved) * fy - fy * h;
      if (pc) { const fx = s.tx / 100; left = g.side + innerW * fx - fx * w; }
    }
    col.style.left = left + 'px'; col.style.top = top + 'px';
    let warn = top < g.head + 4;
    if (sep) {
      const bw = free.offsetWidth, bh = free.offsetHeight, fx = s.bx / 100, fy = s.by / 100;
      const bTop = g.top + (g.H - g.reserved) * fy - fy * bh;
      free.style.left = (g.side + innerW * fx - fx * bw) + 'px';
      free.style.top = bTop + 'px';
      if (bTop < g.head + 4) warn = true;
    }
    root.querySelector('[data-role=warn]').classList.toggle('on', warn);

    // readability
    fr.classList.toggle('read-shadow', s.read === 'shadow');
    const shade = root.querySelector('.lv-shade');
    shade.style.display = s.read === 'dark' ? '' : 'none';
    if (s.read === 'dark') {
      shade.style.background = pc
        ? `radial-gradient(ellipse 55% 70% at ${setT ? Math.round(8 + 84 * s.tx / 100) : 12}% ${setT ? Math.round(10 + 80 * s.ty / 100) : 50}%, rgba(0,0,0,.5), rgba(0,0,0,0) 72%)`
        : `radial-gradient(ellipse 95% 45% at 50% ${setT ? Math.round(8 + 84 * s.ty / 100) : 50}%, rgba(0,0,0,.5), rgba(0,0,0,0) 75%)`;
    }

    // controls
    root.querySelector('.lv-sepbox').style.display = hasBtn ? '' : 'none';
    root.querySelector('[data-role=sep]').classList.toggle('on', sep);
    root.querySelector('[data-role=sepnote]').textContent = sep ? 'Увімкнено — текст і кнопку ставите кожне на своє місце' : 'Вимкнено — кнопка рухається разом з текстом';
    root.querySelector('[data-role=ttitle]').textContent = sep || !hasBtn ? 'Текст' : 'Текст і кнопка';
    root.querySelector('.lv-bset').style.display = sep ? '' : 'none';
    root.querySelector('[data-role=tval]').textContent = setT ? (pc ? `${s.tx}% · ${s.ty}%` : `${s.ty}%`) : 'як за замовчуванням';
    const topY = presetY(dev, h, g.head + 12);
    root.querySelectorAll('[data-role=tpos] button').forEach(bn => {
      const wantY = +bn.dataset.y === 0 ? topY : +bn.dataset.y;
      bn.classList.toggle('on', setT && s.ty === wantY && (!pc || s.tx === +bn.dataset.x));
    });
    if (!pc) {
      root.querySelector('[data-role=ty]').value = setT ? s.ty : 50;
      root.querySelector('[data-role=tyv]').textContent = setT ? s.ty + '%' : 'центр';
    }
    if (sep) {
      root.querySelector('[data-role=bval]').textContent = `${s.bx}% · ${s.by}%`;
      const bTopY = presetY(dev, free.offsetHeight, g.head + 12);
      root.querySelectorAll('[data-role=bpos] button').forEach(bn => {
        const wantY = +bn.dataset.y === 0 ? bTopY : +bn.dataset.y;
        bn.classList.toggle('on', s.bx === +bn.dataset.x && s.by === wantY);
      });
    }
    root.querySelectorAll('[data-role=read] button').forEach(bn => bn.classList.toggle('on', bn.dataset.v === s.read));
    root._geom = { k, w, h, bw: free.offsetWidth, bh: free.offsetHeight, innerW, sep };
    const boxes = [{ l: parseFloat(col.style.left) || 0, t: parseFloat(col.style.top) || 0, w, h }];
    if (sep) boxes.push({ l: parseFloat(free.style.left) || 0, t: parseFloat(free.style.top) || 0, w: free.offsetWidth, h: free.offsetHeight });
    drawGuides(root, dev, boxes);
  }
  // ---- ruler & guides: margins, centre, under the site header, bottom
  // above the slider dots. The text block / button «sticks» to them while
  // dragging (and to 5% steps), so every banner gets the same spots.
  let rulerOn = true;
  try { rulerOn = localStorage.getItem('lv3-ruler') !== '0'; } catch (e) {}
  function guideLines(dev){
    const g = geom(dev);
    const top = g.head + 12, bottom = g.H - (g.reserved - g.top), mid = (g.top + bottom) / 2;
    return {
      v: [[g.side, 'відступ зліва'], [g.W / 2, 'центр'], [g.W - g.side, 'відступ справа']],
      h: [[top, 'під шапкою'], [mid, 'середина'], [bottom, 'низ']],
    };
  }
  function drawGuides(root, dev, boxes){
    const el = root.querySelector('.lv-guides');
    el.style.display = rulerOn ? '' : 'none';
    if (!rulerOn) return;
    const g = geom(dev), L = guideLines(dev), pc = dev === 'd';
    const fs = pc ? 15 : 13;
    const near = (a, b) => Math.abs(a - b) < 1.5;
    const hitV = x => boxes.some(bx => near(bx.l, x) || near(bx.l + bx.w / 2, x) || near(bx.l + bx.w, x));
    const hitH = y => boxes.some(bx => near(bx.t, y) || near(bx.t + bx.h / 2, y) || near(bx.t + bx.h, y));
    let html = '';
    for (const [x, label] of L.v) {
      if (!pc && label === 'центр') continue; // on phones the text spans the width
      html += `<div class="lv-gv${hitV(x) ? ' hit' : ''}" style="left:${x}px">${pc ? `<span class="${x > g.W / 2 ? 'r' : ''}" style="font-size:${fs}px;top:${g.head + 48}px">${label}</span>` : ''}</div>`;
    }
    for (const [y, label] of L.h) html += `<div class="lv-gh${hitH(y) ? ' hit' : ''}" style="top:${y}px"><span style="font-size:${fs}px">${label}</span></div>`;
    // ruler along the top and the left edge, 0–100 % of the text area
    const innerW = g.W - 2 * g.side, y0 = g.top, y1 = g.H - (g.reserved - g.top);
    let rt = '', rl = '';
    for (let i = 0; i <= 20; i++) {
      const big = i % 5 === 0, x = g.side + innerW * i / 20, y = y0 + (y1 - y0) * i / 20;
      rt += `<i class="${big ? 'b' : ''}" style="left:${x}px">${big && pc ? `<em style="font-size:${fs}px">${i * 5}</em>` : ''}</i>`;
      rl += `<i class="${big ? 'b' : ''}" style="top:${y}px">${big && pc ? `<em style="font-size:${fs}px">${i * 5}</em>` : ''}</i>`;
    }
    // phones: the text always spans the width, so only the up/down scale
    html += (pc ? `<div class="lv-rt">${rt}</div>` : '') + `<div class="lv-rl${pc ? '' : ' thin'}">${rl}</div>`;
    el.innerHTML = html;
  }
  // snapping: preset spots first, then 5% steps; hold Alt for free movement
  function snap(v, targets, free){
    if (free) return v;
    for (const t of targets) if (Math.abs(v - t) <= 2.5) return t;
    return Math.max(0, Math.min(100, Math.round(v / 5) * 5));
  }

  // the computer preview fills the width of its box; the phone takes the
  // same height (or less, if its narrower box can't fit that)
  function stageInner(dev){
    const st = paneLook.querySelector(`.lv-dev[data-dev="${dev}"] .lv-stage`);
    const cs = getComputedStyle(st);
    return st.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  }
  function previewScale(dev){
    const D = LV3.d, M = LV3.m;
    const deskH = Math.max(160, stageInner("d")) / D.W * D.H;
    if (dev === 'd') return deskH / D.H;
    const phoneH = Math.min(deskH, Math.max(120, stageInner('m') - 12) / M.W * M.H);
    return phoneH / M.H;
  }
  function renderAllDev(){ if (paneLook.classList.contains('on')) { renderDev('d'); renderDev('m'); } }
  card._lv3.render = renderAllDev;

  // re-render on any text/colour edit in the other tab
  paneTexts.addEventListener('input', () => setTimeout(renderAllDev, 0));

  paneLook.querySelectorAll('[data-role=lang] button').forEach(bn => bn.addEventListener('click', () => {
    lang = bn.dataset.l;
    paneLook.querySelectorAll('[data-role=lang] button').forEach(x => x.classList.toggle('on', x === bn));
    renderAllDev();
  }));
  paneLook.querySelectorAll('[data-role=mode] button').forEach(bn => bn.addEventListener('click', () => {
    mode = bn.dataset.m;
    paneLook.querySelectorAll('[data-role=mode] button').forEach(x => x.classList.toggle('on', x === bn));
    paneLook.querySelectorAll('.lv-hint').forEach(x => x.textContent = mode === 'text' ? '✥ Тягніть мишкою текст або кнопку — вони чіпляються до ліній лінійки (Alt — без чіпляння)' : '✥ Тягніть фото, щоб зсунути кадр');
    paneLook.classList.toggle('mode-img', mode === 'img');
  }));
  const rulerSw = paneLook.querySelector('[data-role=ruler]');
  rulerSw.classList.toggle('on', rulerOn);
  rulerSw.addEventListener('click', () => {
    rulerOn = !rulerOn;
    rulerSw.classList.toggle('on', rulerOn);
    try { localStorage.setItem('lv3-ruler', rulerOn ? '1' : '0'); } catch (e) {}
    renderAllDev();
  });

  for (const dev of ['d', 'm']) {
    const root = paneLook.querySelector(`.lv-dev[data-dev="${dev}"]`);
    const s = S[dev], pc = dev === 'd', g = geom(dev);
    const upd = () => { markDirty(); renderDev(dev); };

    root.querySelectorAll('[data-role=tpos] button').forEach(bn => bn.addEventListener('click', () => {
      const h = root.querySelector('.lv-col').offsetHeight;
      s.ty = +bn.dataset.y === 0 ? presetY(dev, h, g.head + 12) : +bn.dataset.y;
      if (pc) s.tx = +bn.dataset.x;
      upd();
    }));
    const tyR = root.querySelector('[data-role=ty]');
    if (tyR) tyR.addEventListener('input', () => { s.ty = +tyR.value; upd(); });
    root.querySelector('[data-role=treset]').addEventListener('click', () => { s.tx = null; s.ty = null; upd(); });

    root.querySelector('[data-role=sep]').addEventListener('click', () => {
      if (s.sep && lv3Num(s.bx)) { s.sep = false; upd(); return; }
      s.sep = true;
      // start where the button is now: under the text block
      const G = root._geom || {};
      const fx = pc ? (lv3Num(s.tx) ? s.tx : 0) : 0;
      const col = root.querySelector('.lv-col');
      const btnTop = (parseFloat(col.style.top) || 0) + col.offsetHeight - (G.bh || 44);
      const free = g.H - g.reserved - (G.bh || 44);
      s.bx = fx;
      s.by = free > 0 ? lv3Clamp((btnTop - g.top) / free * 100) : 50;
      upd();
    });
    root.querySelectorAll('[data-role=bpos] button').forEach(bn => bn.addEventListener('click', () => {
      s.bx = +bn.dataset.x;
      s.by = +bn.dataset.y === 0 ? presetY(dev, root.querySelector('.lv-free').offsetHeight, g.head + 12) : +bn.dataset.y;
      upd();
    }));
    root.querySelector('[data-role=breset]').addEventListener('click', () => { s.sep = false; upd(); });

    const izR = root.querySelector('[data-role=iz]');
    izR.addEventListener('input', () => { s.iz = +izR.value; if (!lv3Num(s.ix)) s.ix = 50; if (!lv3Num(s.iy)) s.iy = 50; upd(); });
    root.querySelector('[data-role=ireset]').addEventListener('click', () => {
      if (pc) { s.ix = s.iy = s.iz = null; } else { s.ix = 50; s.iy = 50; s.iz = 100; }
      upd();
    });
    root.querySelectorAll('[data-role=read] button').forEach(bn => bn.addEventListener('click', () => { s.read = bn.dataset.v; upd(); }));

    // drag on the preview: text block, the separate button, or the photo
    const pv = root.querySelector('.lv-pv');
    let drag = null;
    pv.addEventListener('pointerdown', e => {
      e.preventDefault();
      const G = root._geom; if (!G) return;
      const onFree = mode === 'text' && G.sep && root.querySelector('.lv-free').contains(e.target);
      if (mode === 'img' && !pc && !b.image_url_mobile) { toast('Спершу завантажте окреме фото для телефона'); return; }
      drag = { x: e.clientX, y: e.clientY, what: mode === 'img' ? 'img' : onFree ? 'btn' : 'text',
        tx: lv3Num(s.tx) ? s.tx : 0, ty: lv3Num(s.ty) ? s.ty : 50, bx: s.bx, by: s.by,
        ix: lv3Num(s.ix) ? s.ix : 50, iy: lv3Num(s.iy) ? s.iy : 50 };
      // the default text spot isn't on the 0–100 scale; start from where it is drawn
      if (drag.what === 'text' && !(lv3Num(s.ty) && (!pc || lv3Num(s.tx)))) {
        const col = root.querySelector('.lv-col');
        const free = g.H - g.reserved - G.h;
        drag.ty = free > 0 ? lv3Clamp(((parseFloat(col.style.top) || 0) - g.top) / free * 100) : 50;
        drag.tx = 0;
      }
      pv.setPointerCapture(e.pointerId);
      pv.classList.add('dragging');
    });
    pv.addEventListener('pointermove', e => {
      if (!drag) return;
      const G = root._geom, dx = (e.clientX - drag.x) / G.k, dy = (e.clientY - drag.y) / G.k;
      if (drag.what === 'img') {
        s.ix = lv3Clamp(drag.ix - dx / g.W * 100);
        s.iy = lv3Clamp(drag.iy - dy / g.H * 100);
        if (!lv3Num(s.iz)) s.iz = 100;
      } else if (drag.what === 'btn') {
        const fw = Math.max(1, G.innerW - G.bw), fh = Math.max(1, g.H - g.reserved - G.bh);
        const topY = presetY(dev, G.bh, g.head + 12);
        s.bx = lv3Clamp(snap(drag.bx + dx / fw * 100, [0, 50, 100], e.altKey));
        s.by = lv3Clamp(snap(drag.by + dy / fh * 100, [topY, 50, 100], e.altKey));
      } else {
        const fw = Math.max(1, G.innerW - G.w), fh = Math.max(1, g.H - g.reserved - G.h);
        const topY = presetY(dev, G.h, g.head + 12);
        if (pc) s.tx = lv3Clamp(snap(drag.tx + dx / fw * 100, [0, 50, 100], e.altKey));
        s.ty = lv3Clamp(snap(drag.ty + dy / fh * 100, [topY, 50, 100], e.altKey));
      }
      markDirty();
      renderDev(dev);
    });
    const end = () => { if (!drag) return; drag = null; pv.classList.remove('dragging'); };
    pv.addEventListener('pointerup', end);
    pv.addEventListener('pointercancel', end);
  }

  paneLook.querySelectorAll('.lv-img').forEach(im => im.addEventListener('load', renderAllDev));
  if (window.ResizeObserver) new ResizeObserver(() => renderAllDev()).observe(paneLook);

  let startTab = 'texts';
  try { startTab = sessionStorage.getItem(tabKey) || 'texts'; } catch (e) {}
  setTab(startTab === 'look' ? 'look' : 'texts');
}

const enhanceCardV2 = enhanceCard;
enhanceCard = function(card, placement, b){
  enhanceCardV2(card, placement, b);
  buildLayoutEditor(card, placement, b);
};

// «Зберегти» saves the «Розташування» tab too (only when something there changed)
const saveBannerV2 = saveBanner;
saveBanner = async function(placement, card, id){
  const st = card._lv3;
  if (st && st.dirty) {
    const b = groups[placement].list.find(x => x.id === id);
    if (!b) return;
    const payload = lv3Payload(b, st.S);
    const { error } = await sb.from('banners').update(payload).eq('id', id);
    if (error) { toast('Помилка: ' + error.message); return; }
    Object.assign(b, payload);
    st.dirty = false;
    card.querySelector('.lv-pane-look')?.classList.remove('is-dirty');
    card.querySelector('.btn-save')?.classList.remove('lv-pulse');
  }
  return saveBannerV2(placement, card, id);
};

/* ---------- Header: DNKa' logo; a click on it returns to the start page of
   the admin (first tab, top of the page). Logo = the sites' own logo. ---------- */
const DNKA_LOGO = 'data:image/webp;base64,UklGRuAeAABXRUJQVlA4WAoAAAAwAAAATwIApwAASUNDUMgBAAAAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADZBTFBIBxwAAA3Qvf//2ja29dFPli1zYjtx4pDjcNI20DRlmHYx7LXmMDMz/hPnOVebmXnvxcNcnHKggYbJAScxs2XpdyHZsWT5rFNfRcQEoJ7YbDFxDC3mC7lCfQg/enXEx2dPtpfm1nJ1INbB60wwD1jcTleb4cnzSN3HyEQrFDlvR1t/eO6pWOfBfa0LZX/XvfswV9fBX86ifO5m6zvRug7n7eApJNel1fW6joZRnJKAvXa4XMfB+5KnAQx9sYM6jnZP+HRsQz5Vx9HXnDkdRII6zkGXVAFWonUbbLsDFaR5A+o2rV/fqIRwaK7faLycrwReN9ZtOIYKqGTk2Fi38d0psRLRFSfqNXu7UNHH23y9Rtf1lUqkd9Y5pk6j9xpFBYUXP/GgPtN+o/cA5eb3soWkkN4+aHWgHpMxNw6fzQISASAUsrn4USJXzAuZEOo0bTevmTIouffy+ULB43Hydt7M1GM4upr8baETyAmCL18avD7UDTJUFcbEMQYGoJKkYGAYlmUtHR6nGyWFneWlFOoJKWM3Srm8WCHz2dZGJycxhWxOAmBoZA1dNt4eiqaFUu9/4OZQX2j/bnt6/nWoEl3jvZ5QKisUGRADxwAS8kWaKKDs9F/mzdCk19NoMxRPQqHCGzDjlMfsasLaZvCgUA5r72kPuKHIgDPJCE4vzn4ODXJ2e1OT08KzxXQ0tnOUfePl9MIQ8PkykXByZbcM/z/piOah/tNFhxba/tZZcyiWTAvGtv6W/EfvCW+47F1hyAeHz5772e+Xuja1AQ2KR68ERr3A9cByHorEQJzdvY4vXqffaAWa4wpGM8nkoMx3nbdCi7n70GDHRC/Kt1ya3J+Zf6PV05JXANIftpfo+ZdhaDL9oVW9oYs2nLrx70ceBukbrPYWlMzddSsFBhLQ5noOarPeCzZU0Ph170+P3lixXidKbyShfLGtoI39sEc1/roZkMip0HNz+VXiTRU/dVRqd9+lwLV1QKOhqEM18zczAEEF3X9v/u6bKtPgSamFoEXBeDmulf24RS1ugKLC5on8Qo6+mfL0C6WWooyCc+pEK+EEp1ZXa7RSMA1xc/k3UrzPCGUxmIRyuw9aFSXVvM5kxTDa917mjZTXeVIi9VFAye0KayaVY1Sz5SvX1Xaw+Uaq25suEX7CK7W4oppJi1DbbipUDoHW4PabqD6XoJTeFKDcak9rpgDVJYZRwfLNjek3UHwHSk5vWks02fKakdQrFk1M5Uxj0ZU3T5xPKCPElGiwiZohkmr5gpVUDqbe7Lb4psl4LqQkHkRR2mqCZo0F1VKFBjVw49wfJN80mW+eKOWet5ZhhnZNTE6tvegAp4bfv7Px8xpDq4uhmmJoTXG3QVl45C2DaMhgyFOVdiP9ZjXQ3bm7oU+c2ayOKBVFURR0grHwBmSzgkY4J6uQSqEKGYuVkxWzSQmq2x1Khlw2KaGW8q2ZEqFdlFkwaofjMlA5EXPZVLH+k+2PBT1im+5czlMVmHQ4fnAQOyzog+XKWCd5+nmQaqPjn/oyAGP+yYfVYLlyfbhIGcPes58mVeO+/10DQwFi2n7wYbKmdLrDSsFVbzkCNWqmwXwiqISD7T63Gpz/nOnHGR0i1u52SCqA4012i5kNHW6upavPFGjmpTb2p8facI1aRICQ12vVwDY3WwhDkT85ENTq+U5KoJQBweJymkdNHerIK82v8uVkijaiFY91X7Xog/ZxNYDrw7MzOf1hDBaYWDXMdpvTZfEZ46GjrZNcrsoYBw/0jmy/imiBMVthBwAuXQ1gCAgARmKgrrGvvx/Ku09SqLFDLihPx1BuJN7OaaXRdqha9p71TIMq7Mjfe/pj/YEEAi16esbOemY/mK4yUIkFvP9p4QeCBgCRhZyiKikYAKBQibl+1SQprd5HjWUaeSjmX5pRdjLrZrXidW4U1aLJ+0ffb1QD1qFR+sOY7miVNfB2b3en5YPn1aXIBcbYn6S1oPcMheNaWxSKwvMFK8DQWmKZPFbKfdBeXjyvneaG7bxawPMXgf4Gs7FyYN86P70czQq1SDEwcTb4NBgTqw24eub5q0LNozBf8guQCID04rQJAEUtNV/eVQq9QvkH8YBRK8bWcEo9bPzf4tT1PlI5oPt/G798f79mAeQff+3hR2tgaJWxQ28/+hQMrW3g/pmzABAA+NnnLtRc0pNXCG/4TrEfHWS1gkb/dkQ9IbEQ3M22uBwWzmqWLBYK1saVxzmG/YH46s5RtHAqxuk2wGhihXw+GS1UgbT7w2PT6SjhbDarp81vKgFT7xg//4QytLpgH3NvzlLU9t6vR/OARIDojyUWNZcbgPLyrvUU2QO3UzPc5YNV9YDc4tJGwWExciaOMXKQWN7j5FiO44kCYBoe6wiHk8m9FCBKDMAQxgDO2mCxseA4Ji8V88mTdE7IZammsP5HyJ8OkkB4U0ODx+c2WViZRAYumh4tSqh20/W2+xs1jWu+0QoABAjPPkMNdnAbFskEYC7CnQLxgw6rVvjBk6AW5OGDo2Q2kUQixZBCNEZ8be3+s40lADjHhv3N7sgRm0pQEIvR5rIZkTw5KSKdKVp5c2NbY3bv9eu5qLYMXBYVTcbim2uzWd9bVzwyAngvX/v4QzC0uhAYsz5drmWB/3IkyYDoz1b5WhSe/ch77YwZ2zGcOnXPP6wVbqi4kafaoHlJpEUKSQQgZqPRTDwRb/Kc7StBeBPLO7xmiTMyFIIkCCiXYQjLmj2uRo9zf2kurSEYipWhRVHMC4cHO0edN/xQdJ9r2nomodq7rqSehmoWe3UsCkAiyM89dqE2hxeCoVBfC+k6XfaL5vNaIeZhdjqvjdMnTiKhlYi7I+Br4AhKm+ywWMCg0o3t7YPO7e2ZTJ5qRuWTxbnwud5+kwymt9o/3aw2iQyczX4ZqVGu3rMEAAiEueVj1OrE5now3uqugLAfb/Sx2gAu9/1lrjoUj7c+mR186wpXhhZ9ty7zv/cypw8ANn+XvfA1TobWUfPsRpUR4OLlD1/TmuSdupmGonR/jkNN318wc6cD7u2+bdGKp5+ZzlQPzRcOXwe5b/u0xPKewZH4oyW9oJkHB62XnDK0Xd1+UmWARIa/svBpzWEoBi7xAgCJIPlg1w3dZMwNdojJkMaEAiq6MN0/atII2i9tPa8e+f6zrd6hDk47AKy3AqEn2zoBpO8f9F7iZGTSurMlVo8EAhCwf5N7vlmoMRSBi2bICbKPN1nop2mk1Soh8SKsrYpv/M7U97Ri/Zvh+4mqAjZ/xfO1s5yWgP4r0pNlvYDwwUHL102Q3xn8w2T1iBIHxe9N/fZmjcHo9QyUhT+IGqGj1n/tjjH27N2FpB5kF6YNbzdoQiLka20/DleXmP705FaftuC/mn+5SfWBocL9w8l+hUBncK16dg4DLiJrHB14/qKmcBODCSgv/6yVBxiqF/wQARh0DS4v6wHEz59PDDSYjeoR4Nzl5blIVYE5/sQ+2KMpiQyMZh9E9YEC6Ue03y+D37e3XTV7W4LfL4P7u5EHUVo7rCMTMUAigBD69AAAKPRy2B+H/Ovh57oAbP4fcep6H1FN7v/Xcz8Uqooi/WuB7xiIhghwZvjhnj7IU3945oaC5ZtbL6rGsPuHg9/iZGi85P7rXM3gvj8VBUAAbPyyB/o6FhBlnK8hti/ogpCcD+4m3W5WJlktIscbbFZbo7ECJv8F/oeRagJwNCPd4TQEgAyMzy7oBt0Md3pYANxQdLdq2Oz6y9zfs8pwrj/xOAGG1gLX3yyKUBQfzrigq0xzK0qeb/60oAtAbnFpJ+4wigBgNBJCOJOJt3msnMHEc6Qc4MqF+flooarwcuVWi7bg+G7wrm4AcydXeADEwScy1QLgxZeT4yaZaXRg55FAof9M09kRKCeXForQV9u1UKlh/9MTnZAXgjkWAJNIMIVcLh6NHhzDHRjp9bvKQ+Dfx9+drq7IKh+wa4v1uZK7gm6sH0zKgH7HfK5qWHHjdybflsH0de/hh4Ua0P69HkEps/ADC3TWfStdytqD9bR+QKCQixKoRItULArpcCxykrJ0BM5YyuB84x2RLzeqCaGNVr+2gB7rkn7sHXZ5FNobVgpVA2RfHbiuEgDgrnYtzeV0jaGwXjh/iJJCchM66xmKo0zP1PaCjlRUONo6PDiytLb7PRZOCWi/2XCwuh8Tq0d83Nyntc6W+YxuYJO2mWSehp1qAr2/fa1bBvsl5+t5XaPgJvvtKG202II6M+ZLl2O8E3qpb4q5zRefGae+4SsFnL/aufLZWvXkFuz9WutrexXWj+J0k1/mtuyL1YT9mfDUgAymvxt+GNMzsN/y51GmeeDis5d6wvADNrEcztcQ2xd0D4Vc4fXWWsv5YWsJo7erqyW6sbJfJcjEjY1EW2hHSNANYdfWLLNbj6sLe/e5yS4Zcd5w/TSsY65bDXFAIiXguhV+mtURbohALiWXvV0AcL7504L+Acgtzh36uvu9SoCl+0r73uFeMCUUqgEHyW5OY2Zf4lg3iiFrg4w4s7nqwvIce7kV8vGp5bmIbllvdEgACCAWTTLS0ZuZyeqHffJEIb72enhcNux/elITAOw8eHH+Ww0lALReuNy5srC4kauGzfCIWWNcT+xQN2jUZJXBZg1VGWYedZ5vlcH/r5/9WJ8oPP+xUIDy/tE5AvmNs38W0Y/2vozCq2nL8LDM2oP1dI2g0cNnh5fPW0uxPOft87ob8olIPhvOZSPxjHbSGQ+jMUNb+kQ3hIjFrsAyIq0uhq497rhOZCb/BP1ZWn8olc5+cx2ARADh2Yw0MuGU2c8N3FvTC197HIqzQUSkIQ6AZ2p7oUYAmP2gaXjCWELe4W9vcfKJXDFVKKRy6VCmkBY0UaAGVnPJiG5IKSOvAI4Wq4sC9xKtw2bIb5+5tyDoDqyByUYAIEB6cUYARs/K0PR28D29GGpJy8RgFJjbuWUDYLwTelk7QP/8pPtrxnIUjW12a5vN3tpsx9Hse/uaSOVcRGOcT0fAUChyjdlkdcnfffUPOhVI/9XZ57pDev/JLpSFn37pAn5sn3ASAMQ3wN7L6QLf7xRlqY8CwOLWJRcAztcQ2xdqBUMLD/aGzppOA44QAyEcw3udzb3R6ZmkesmM26AxcBD0ozRjKharLzY7c3lKhsaL/NKy3njaLFCO/jVhAcTuR952QH6x68G+HvCXilAMP+EBun7U7wGA880fF2sFBZIP40PnTlVuY9d469HKcki1bMFOtGYQqX4YRCWaN0AHwz9ouOlhAaB1yvxwV2carVAUIvMLUHwxe2mQyLxj+eUDHXDeCimkNwUASH7ROSob7p7erxXy3O+1vOUgFQPQdOXqzAcRtaqQmElSN4iphBDl9ADiXy38h1YZBi5mXm7oS+mVd4KcEvYeDozK4P3n8+/oQFs/FKc3rbLs3ZYxmbWvaXGvdjBU+PDkbzjUIPa287Z3dlWymBJaAwxFHSkq0ST0cW8xO+mTIXBj/15ObySC+KOVVpSO3jNONBEAnL8j9YxWWyAQV5o5ZGQ0tcYOcQCar6/O1Q4KvHpyZZCoAGD8ysr8gTrmapCgm6ytoCTldQJ7n7bdYgFI5Fx3eDapMwT5Jysol27Ps9fskE/5H+xX22R7XiZuR1ByJnjLBsB4OfmydsgP7g+MqgPPv5p/Rx1KifaKOtKeViJpvRBebvHf4gAC3L76g2VRXyD+dYgrC3j66qudCoFz4YVIdXEjZsiTf+Avtbh1yQUA3Ih5OldLoncbLpiJKpy/Iz1dUMPOR7QmRVgd8SWUDhv1Ari/2XXBAgDGc5OvHurL3IcuK8DQcsSlufMDkAjgf2vtflXxl2NQXA+iNF0/6vcAwETnu0ItoTtbtnOcKsCFjk8SarhsMa0JQad+GH1phVjcqx+JL096pggAWN4WpzcE/chvPAkBAEXZyXfcd1gCgL3Dvd6gVeS8HVTY3nOVgeQXnaOyQM/Cfi0BZta/aVGpx/cqpoaVT2qtGLLqB+nPK0TSHv1A7gfi0BgHANzfPPOLR7ohrf6RBxUUgy/Sf9MC+Z3+P0pVUVs/FGdX+XKyd1vGZGibWFyvKdvB5h6iDjpcmwkVXHxWc4uN+tEN5eOYQz8YKnwRutkhQ+PZ3ntrIJIuRHZzqOzTrYlehUAvfZKomkAgLpMSqwxTDk2tsUMcgMavbD2rKdiMtvhUsg4c76rQ6BC0llyz60ZbS1gpFOH1gwL7TxoGfDJ43j54l4qsLoQTrgplpjM9ARn6J7ceVc1ke16WfWTGKV/u3HYA4MaxlKwpwqKnTSVDSzasCrR+cALd7PGmSzH6IT/6/f5vczLSNuH8MwG6yLAirQySf9x/R8H0rfxCUKwObsQMefQvcNqlpSstkJ/z3cvUktxT74BKxFHIVIyxuKD1g32XfpxplmTiUQQ6K2w+z/49K+QXBo6fBc2MDqhIN15zd1gAILebfpquCv5yDIrWi/3GU+SO1iUiG+38IllLhFXabVGHIRArZuqLa27pyKoXbI8birlHjXoDPHx5Ydwks57v3phOQ9/vr73ll2FofHFBqAbn7aCS8x+2F09hisXznMzTf7ROawiwHh8xqaIq2xPTmCS8TnB64fwfcaXCc6/+YOO3r38TEgGM32g4iOpcZCF8LiCD/xem71dDWz+UiZVIp2BAJSi6Lm0t1pSVo/NmdYhUOdNwWGPicwa6yFBYpwQoiqsJRodyc8GOCwQAjBca8zqH/Qf+KQX7FPd6m2ouEIiXAEHlbbeCMzVl+2jEoo5AKmftETQWetqiDxTc9eaM0tq6A7r8yebtHhm8Xug9fZbo6DYCQMOk9V5Uc5Pt+VJqckPsWorWkETUZVdFjJkq12yFtqMLx9BJ9lstAgBIBE9es/p0MB2eGpDVxB+9/A+tMowOPNzTGjdihjbHWu5mawjCuWZOjeKOvWK93TGNPVhldaL5mjMOOcFqCHq9d5+b7KoVkaX0qFdGBi/NvtAWfzkGefJgJ8dWRGItA17ZaOcXyVqSCjma1MhuVu5ce15T6e0V6KO5ecwtQnn3fpduYXnWcNVbIxD5rPWqDI63I/fjVEvO20GFrZlDgVQEMI5OyTz9R+u0hhTWXV41ktuouMclaSn/8k+t+sCP/+1YHsrbzzLQ8dnH/WONNSJ3T+rs4wAQ53jD+1kttfVD8cVzKy9WhBSP3P1tHADXpa3FGlLccLSokA42V4ppdkPLW59HOWi0qIqrr62nGEfJ0KMEwFC9YujKw65bpDYAHwe/64F8wv9qVUOBQFwmHe8DkCoC4FnsthGA7VZwpoYIG041VvcaKmW5cawdobgzfwyNUsacNVaCMITlTDa/z8Oi9MGLFMBI0GsK+nG6c9hcI7aedJ6xy6zj5o117Uy252XZe81QcWlzygOAG2LXUrR2HJi8lZII5tbYSpm+ndbO/jvPvaxWRFMnuNNJBp63tbX6uk/ieanU9pc7ACh0/d1X/6CzRuDkL87egEQA+79be0fQCjdihsL7VjXS6+ixAsBYy91szUBhozDCVoZgNYRKOyYi0Ob+0cqSoYMDGKoNtuPbrsLpGFEUC8l0AuWKc7MEYCj0PTY7c3mqRmRnkv5eAwDiuWh4R9AGfzkGeX6JhaonT/3DstHOL5K1A8/3rzdWBtsPuit2KZBRRRKLkiQWRWkrktjJQk6hEe8lByqAU4uJlSUAjAS9D/+g4WYTqQnIPjj5ShPk50fubmvDeTuosLjlUKfwafN5maf/aJ3Wjtdr/b2kIisPGVSavdQCVdPHe6lc9HB31+FpMEKH93827WIACv0X/3L5f1slUguwNNM3ZJVZ+9sXNjTR1g/FmQ1WHWE/1uDjALimdhZrh7jyoPcmOZ00N2cEGFoR7u8eo8Lx6PHhSSQKi40zmK026HJ68UWkEzVzfz52uxm1kKEbD4YuyOD95vYXVAOBQFwmHR9A9ZehO0YAjm8EH9UOJN6RAt0ujpQhCcX06goPgKKivbfE00n5fDERjqdSkWQWui0WCkJ0Z/sI1c5QBQZUA9j9oP1rLACGVgWjxICqRyG8w19wEQDsSGfoVU69y60FWfZes3oL21MeAGxP825QrBko/PDjrotTjWVkVza/DDWwqPTA2BFOH1le3NhOej0OM4eqJKwmDtZ2nmz47Fy1MYRV4IqaEF5u8d9hAUOxOgwKnCRR1QAIH+3+Mx7yb07+XlAtrqsDioV3rOql15l+EwBc6H0vXjuQ21neCZu9Do6ASUSyMXuDFxVnuiYN0imk+b1gyNbsQBXT9K6Qo5WThEIulUxFuEaHCzpY2DshImU46rNqAfhyydZhsFhRjeLxPiNQhqVuBzS5sii2MxSAo68tnlNtZSlNweCgCxo8fgC/QEHah+NSDQH2Fl6HjTYjBbLJNFR13TACEiklZlLbW0cZVHkxOb/CouIMkxeFXCEDvSzMb8UIILUEjNqIPN5hTMJkVQjrG4cEkBq6eW0IS08Fi4x6p5wZlRjy+JmZAZM281rIf3ZEAUjNfQ7U2uzhUYaC8izUHbwGgKD0/r3HEZeZqzYaW1rhmIpRxmoyG1noZv71doJhqGg1MtoAfRbMCHx1bK+HWIZSK89oA8J0MEMAFMw8C5UzT0MCASQLz2hBDL/e4Bggb2dqDoQihermr3QJKFOafhrqckEPaU5AzaR5UYS2cwIFGFoFVBBEaDsnUGiUZkRoWcwXAUACGFprtOg504sy8/HV9QP8vEzxcyHF/1syFF3Xx6QypPsfBx3sz03/X5pidALl7t9NNKOuk+H6LgCQiIKw/2IPdZ6Nb0+FJYBAcePXnMb6DveFsYiAMh89c6Gek7M3DPqcKDO/9SyHus7hm1dCGZS79Vsu1G9yvp5xEpRQWiJ4cd+FOk3WZGjsdDf5UDaB9N4e6jWbz4x2m6NpqTxk/roddZh8i7up04fjkyROv/bSWl/BmHkD1+B22exeVHZr1YL6SsvF/kAvFzmJpcUK3Ztn6ym6xns8wUgMKkrHQdRPsvae9oAHKmfvNddR+P9JRzQP1d631k34rgY2oH52wYR6Sc+FXmhxdd9RL+EeH4Umd8PmeolL3ZI2Nk6Y+giurY/VRn4PdZLmbxxDk4XNhnqJ5smCNrKLzXUSfIcV2hReN9ZJdLmjGhEPLHUS3e60RtIh1En63IJGToR6CZcV2owlvPUSPDQaz3rqJUxayWQb6ySsRCupgqM+gjEWtZLOWOsjUGQZrRQsdRIGERrNi3x9BI2azRopFuskgKRdIzmBq5dIEYs2UhmmXiKbdbKaOEHdZCTrNWhAOpbqJ7ZPRngNCGvu+omt8KhBA4VlZ/1EKNTZoIHUkqd+AgexTqt6h5uoo4x9MngGElFne8VRT5H51HGNJVBVehTh6ylo9MvI3zKrItyPo87yxVrPOKuCMDPnqbdIPz/uGDdWTJjZMKHuMvtHseFvkUrdnTOh7pKhuScrhdtDFVn6lPEADK2zoEDs8ULT2SY7b2DLEQqJ0NwRAFDUY+7/6G7z2bEeTxnC4dPHO1ZWVp8p5EJbR8dR0eXmDeZsKhWLO1o8qPNMr60fnaTsvMFQTOdE1IsW9pK5NM8xeFMPAFZQOCDiAAAA8BgAnQEqUAKoAD4pFIlDoaEhEBQAGAKEtLdwu7CNoAT2Ae+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtjgAD+//mlwAAAAAAAAAAAAAAAAA==';
(function brandHeader(){
  const top = document.querySelector('header.top');
  if (!top || top.querySelector('.brand-logo')) return;
  const titleBox = top.querySelector('h1') && top.querySelector('h1').parentElement;
  const a = document.createElement('a');
  a.href = '#';
  a.className = 'brand-logo';
  a.title = 'На головну';
  a.innerHTML = '<img src="' + DNKA_LOGO + '" alt="DNKa\'">';
  a.addEventListener('click', e => {
    e.preventDefault();
    const first = document.querySelector('.tab-btn[data-tab="hero"]');
    if (first) first.click();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  const sep = document.createElement('span');
  sep.className = 'brand-sep';
  if (titleBox) { top.insertBefore(a, titleBox); top.insertBefore(sep, titleBox); titleBox.classList.add('brand-title'); }
  else top.prepend(a);
})();
