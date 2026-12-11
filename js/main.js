import { icon } from './icons.js';
import { clothingVariant, layerOffset, frameCrop, faceInk } from './fitting.js';
import { originalPaint, paintKey, recolor, styleKey, swatches, toHex, toHsl, validColor } from './colors.js';
import {
  cats,
  labels,
  backgrounds,
  backdropArt,
  backdropPreview,
  backdropLabel,
  backdropNames,
  artworkURL,
  filters,
  outerwear,
  toneSwatches,
} from './catalog.js';
import './navigation.js';
const plugin = globalThis.peepolPlugin;
const app = document.querySelector('#app'),
  page = location.pathname.split('/').pop().split('.')[0] || 'index';
const $ = (s) => document.querySelector(s),
  content = $('#pageContent'),
  esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    ),
  find = (id) => assets.find((a) => a.id === id),
  pick = (cat, pose = 1, sub) =>
    assets.find(
      (a) => a.category === cat && (!a.pose || a.pose === pose) && (!sub || a.subcategory === sub)
    );
let assets = [];
const defaults = () => ({
  body: 'body-position-brown-p1-brown',
  accessories: [],
  colors: {},
  eyeContrast: 'auto',
  background: 'transparent',
});
let state = defaults();
function faceColor(s) {
  // Older saves used "original" as the default, before Auto was available.
  if (s.eyeContrast === 'lighter') return 'lighter';
  return s.eyeContrast !== 'force-original' && find(s.body)?.tone === 'black' ? 'deep' : 'original';
}
function restore() {
  try {
    const s = JSON.parse(sessionStorage.getItem('peepol'));
    if (s && (!assets.length || find(s.body)?.category === 'body')) state = { ...defaults(), ...s };
  } catch {}
}
function persist(s) {
  try {
    sessionStorage.setItem('peepol', JSON.stringify(s));
    return true;
  } catch {
    notice('This browser could not keep the current character.');
    return false;
  }
}
let past = [],
  future = [],
  category = 'clothing',
  filter = 'all',
  colorPiece,
  zoom = 1,
  offset = [0, 0],
  renderVersion = 0;
const cache = new Map();
let noticeTimer;
let db;
const openStore = () =>
  (db ??= new Promise((resolve, reject) => {
    let r = indexedDB.open('peepol', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('items', { keyPath: 'id' });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.onblocked = () => reject(Error('Local storage blocked'));
  }).catch(() => null));
async function store(mode, fn) {
  const db = await openStore();
  return new Promise((res, rej) => {
    if (!db) return rej(Error('Local storage unavailable'));
    let t = db.transaction('items', mode),
      r = fn(t.objectStore('items'));
    t.oncomplete = () => res(r.result);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  });
}
const all = () => store('readonly', (s) => s.getAll());
function notice(s) {
  $('#notice').textContent = s;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    $('#notice').textContent = '';
  }, 3000);
}
function change(fn) {
  past.push(structuredClone(state));
  future = [];
  fn(state);
  update();
}
function update() {
  if (!plugin) persist(state);
  if ($('#character')) {
    draw();
    warmUpcomingLayers();
    showTiles();
    showTones();
    if (plugin) $('#includeBackground').disabled = state.background === 'transparent';
    $('[data-action="undo"]').disabled = !past.length;
    $('[data-action="redo"]').disabled = !future.length;
  }
}
function select(a) {
  if (a.category === 'clothing' || a.category === 'hair') colorPiece = styleKey(a);
  change((s) => {
    if (a.category === 'body') {
      s.body = a.id;
      for (let k of ['tops', 'bottoms', 'full body'])
        if (s[k]) {
          let prev = find(s[k]);
          if (!prev) {
            delete s[k];
            continue;
          }
          const next = clothingVariant(assets, prev, a.pose);
          if (next) s[k] = next.id;
        }
      const hidden = s.accessories.map(find).filter((item) => item && !layerOffset(item, a.pose));
      if (hidden.length)
        notice(`${hidden.map((item) => item.name).join(', ')} hidden: fits Pose 1 only.`);
    } else if (a.category === 'accessories') {
      s.accessories = s.accessories.includes(a.id)
        ? s.accessories.filter((x) => x !== a.id)
        : [...s.accessories, a.id];
    } else {
      let k = a.category === 'clothing' ? a.subcategory : a.category;
      if (k === 'full body') {
        delete s.tops;
        delete s.bottoms;
      } else if (['tops', 'bottoms'].includes(k)) delete s['full body'];
      s[k] = s[k] === a.id ? null : a.id;
    }
  });
}
function shuffle(s) {
  const rand = (items) => items[Math.floor(Math.random() * items.length)];
  const pose = find(s.body).pose;
  const pieces = (category, subcategory) => assets.filter((a) =>
    a.category === category && (!a.pose || a.pose === pose) &&
    (!subcategory || a.subcategory === subcategory) && layerOffset(a, pose));
  s.body = rand(pieces('body')).id;
  s.hair = rand(pieces('hair')).id;
  s.face = rand(pieces('face')).id;
  const accent = rand([null, ...pieces('accessories').filter((a) =>
    /^accessories-(glasses-|earrings|freckles|necklace)/.test(a.id))]);
  s.accessories = accent ? [accent.id] : [];
  delete s.tops;
  delete s.bottoms;
  delete s['full body'];
  const top = rand(pieces('clothing', 'tops'));
  // Pair separates that fit together, including on the seated pose.
  const matches = { top1: [1, 3, 5], top2: [2, 4], top3: [1, 3, 5], top4: [1, 2, 4, 5], top5: [1, 3, 5], top6: [2, 4], top7: [6], top8: [7], top9: [7], top10: [6] };
  const bottom = rand(pieces('clothing', 'bottoms').filter((a) =>
    matches[styleKey(top)]?.some((n) => styleKey(a) === `bottom${n}`)));
  if (bottom && Math.random() < 0.65) {
    s.tops = top.id;
    s.bottoms = bottom.id;
  } else s['full body'] = rand(pieces('clothing', 'full body')).id;

  s.colors = {};
  for (const id of [s.hair, s.tops, s.bottoms, s['full body']]) {
    const a = find(id);
    const key = paintKey(a);
    if (!key) continue;
    const color = rand([null, ...Object.values(swatches(a))]);
    if (color) s.colors[key] = color;
  }
}
function image(a, priority = 'auto') {
  if (!cache.has(a.id))
    cache.set(
      a.id,
      new Promise((res, rej) => {
        let i = new Image();
        i.fetchPriority = priority;
        i.onload = async () => {
          await i.decode().catch(() => {});
          res(i);
        };
        i.onerror = () => {
          cache.delete(a.id);
          rej(Error(`Could not load ${a.id}`));
        };
      i.src = artworkURL(a.path);
      })
    );
  return cache.get(a.id);
}
let warmKey;
function warmUpcomingLayers() {
  const connection = navigator.connection;
  if (connection?.saveData || /2g/.test(connection?.effectiveType || '')) return;
  const outfit = [state.tops, state.bottoms, state['full body']];
  const key = [state.body, ...outfit].join('/');
  if (key === warmKey) return;
  warmKey = key;
  const body = find(state.body);
  if (!body) return;
  const next = body.pose % 6 + 1;
  const candidates = [
    ...assets.filter((a) => a.category === 'body' && a.pose === body.pose && a.id !== body.id),
    assets.find((a) => a.category === 'body' && a.pose === next && a.tone === body.tone),
    ...outfit.map(find).filter(Boolean).map((a) => clothingVariant(assets, a, next)),
  ];
  const warm = async () => {
    // Load one layer at a time so speculative requests don't compete with the current edit.
    for (const asset of candidates) {
      if (key !== warmKey) break;
      if (asset && !cache.has(asset.id)) await image(asset, 'low').catch(() => {});
    }
  };
  if (window.requestIdleCallback) window.requestIdleCallback(warm, { timeout: 1000 });
  else setTimeout(warm, 200);
}
async function compose(s = state, bg = true, target, isCurrent) {
  const pose = find(s.body)?.pose || 1;
  // On the seated pose, bottoms cover the top at the lap.
  const separates = pose === 5 ? [s.tops, s.bottoms] : [s.bottoms, s.tops];
  const ids = [s.body, ...separates, s['full body'], s.face, s.hair, ...(s.accessories || [])];
  const pending = ids
    .map(find)
    .filter(Boolean)
    .flatMap((asset) => {
      const a = asset.category === 'clothing' ? clothingVariant(assets, asset, pose) : asset;
      if (!a) return [];
      const at = layerOffset(a, pose);
      return at ? [image(a).then((img) => [a, img, at])] : [];
    });
  const hair = find(s.hair);
  if (hair?.backPath) {
    pending.unshift(image({ id: hair.backPath, path: hair.backPath })
      .then((img) => [hair, img, layerOffset(hair, pose), true]));
  }
  const path = bg && backdropArt[s.background];
  const [layers, texture] = await Promise.all([
    Promise.all(pending),
    path ? image({ id: path, path }) : null,
  ]);
  if (isCurrent && !isCurrent()) return;
  const c = target || document.createElement('canvas');
  if (!target) {
    c.width = 828;
    c.height = 1296;
  }
  let ctx = c.getContext('2d');
  if (target) ctx.clearRect(0, 0, c.width, c.height);
  if (bg && backgrounds[s.background]) {
    ctx.fillStyle = backgrounds[s.background];
    ctx.fillRect(0, 0, 828, 1296);
    if (texture) ctx.drawImage(texture, 0, 0, 828, 1296);
  }
  for (const [a, img, at, back] of layers) {
    const key = paintKey(a);
    ctx.drawImage(
      a.category === 'face' ? faceInk(a, img, faceColor(s))
        : recolor(img, key, s.colors?.[key], back ? null : a.bounds),
      ...at
    );
  }
  return c;
}
async function draw() {
  let v = ++renderVersion;
  try {
    await compose(state, true, $('#character'), () => v === renderVersion);
    if (v !== renderVersion) return;
    $('#stage').dataset.pose = find(state.body).pose;
    $('#stage').classList.add('painted');
    $('#stageStatus').textContent = '';
  } catch {
    if (v === renderVersion)
      $('#stageStatus').textContent = 'Preview unavailable. Choose a different piece to retry.';
  }
}
function download(url, name) {
  let a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
}
function blobDownload(b, n) {
  let u = URL.createObjectURL(b);
  download(u, n);
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}
async function exportCanvas(s) {
  let c = await compose(s, $('#exportBg')?.checked ?? true),
    size = Number($('#resolution')?.value || 1296),
    frame = $('#frame')?.value || 'full',
    crop = frameCrop(frame, find(s.body)?.pose);
  let o = document.createElement('canvas');
  o.width = Math.round((size * crop[2]) / crop[3]);
  o.height = size;
  o.getContext('2d').drawImage(c, ...crop, 0, 0, o.width, o.height);
  return o;
}
async function downloadCanvas(canvas, type) {
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, type));
  if (!blob || blob.type !== type) throw Error('Image encoding failed');
  blobDownload(blob, `peepol.${type === 'image/webp' ? 'webp' : 'png'}`);
}
async function exportImage(s) {
  try {
    await downloadCanvas(await exportCanvas(s), 'image/png');
  } catch {
    notice('Could not export the illustration. Please try again.');
  }
}

const exportDialog = $('#exportDialog');
let exportVersion = 0;
async function refreshExport() {
  const version = ++exportVersion;
  const status = $('#exportStatus');
  const preview = $('#exportPreview');
  const confirm = $('.export-confirm');
  confirm.disabled = true;
  status.textContent = 'Updating preview…';
  try {
    const image = await exportCanvas(state);
    if (!exportDialog.open || version !== exportVersion) return;
    preview.width = image.width;
    preview.height = image.height;
    preview.getContext('2d').drawImage(image, 0, 0);
    preview.hidden = false;
    status.textContent = `${image.width} × ${image.height} px`;
    confirm.disabled = false;
  } catch {
    if (!exportDialog.open || version !== exportVersion) return;
    preview.hidden = true;
    status.textContent = 'Preview unavailable. Change a setting to try again.';
  }
}
function save(s = state) {
  const dialog = $('#saveDialog');
  const form = $('#saveForm');
  const input = $('#saveName');
  const status = $('#saveStatus');
  const preview = $('#savePreview');
  const submit = form.querySelector('[type="submit"]');
  const close = dialog.querySelector('.export-close');
  const snapshot = structuredClone(s);
  form.reset();
  status.textContent = '';
  preview.hidden = true;
  const submitSet = async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    const name = input.value.trim();
    if (!name) {
      status.textContent = 'Enter a name for your set.';
      input.focus();
      return;
    }
    submit.disabled = close.disabled = true;
    status.textContent = 'Saving…';
    try {
      await store('readwrite', (o) =>
        o.put({ id: crypto.randomUUID(), name, state: snapshot, type: 'character' })
      );
      dialog.close();
      notice('Creation saved');
      if (page === 'collections') await collections();
    } catch {
      status.textContent = 'Could not save in this browser. Try again.';
    } finally {
      submit.disabled = close.disabled = false;
    }
  };
  form.onsubmit = submitSet;
  dialog.oncancel = (event) => { if (submit.disabled) event.preventDefault(); };
  dialog.showModal();
  compose(snapshot).then((image) => {
    if (!dialog.open || form.onsubmit !== submitSet) return;
    preview.width = 207;
    preview.height = 324;
    preview.getContext('2d').drawImage(image, 0, 0, preview.width, preview.height);
    preview.hidden = false;
  }).catch(() => {});
}
const poseNumber = () => find(state.body).pose;
function tile(a) {
  if (a.category === 'body') {
    const pressed = a.pose === poseNumber();
    return `<button class="tile${pressed ? ' active' : ''}" data-pose="${a.pose}" aria-pressed="${pressed}"><img loading="lazy" decoding="async" src="${artworkURL(a.thumbnail)}" alt=""><span>Pose ${a.pose}</span></button>`;
  }
  const selected = Object.values(state).flat().includes(a.id);
  const poseOneOnly = a.category === 'accessories' && !layerOffset(a, poseNumber());
  const hint = poseOneOnly ? 'Pose 1 only' : '';
  const label = hint ? `${a.name} · ${hint}` : a.name;
  return `<button class="tile${selected ? ' active' : ''}" data-asset="${a.id}" aria-label="${esc(label)}" aria-pressed="${selected}" ${poseOneOnly ? `data-pose-restricted ${selected ? '' : 'disabled'}` : ''} title="${esc(label)}"><img loading="lazy" decoding="async" src="${artworkURL(a.thumbnail)}" alt=""><span>${esc(a.name)}${hint ? `<small>${hint}</small>` : ''}</span></button>`;
}
function setPressed(button, pressed) {
  button.classList.toggle('active', pressed);
  button.setAttribute('aria-pressed', pressed);
}
function showColors() {
  const controls = $('#pieceColors');
  const ids = category === 'hair' ? [state.hair] : category === 'clothing'
    ? [state['full body'], state.tops, state.bottoms] : [];
  const pieces = ids.map(find).filter((a) => (paintKey(a) || styleKey(a) === 'top3') && (
    category === 'hair' || filter === 'all' || (filter === 'outerwear' ? outerwear(a) : a.subcategory === filter)
  ));
  const key = pieces.map(styleKey).join('/');
  controls.hidden = !key;
  const active = pieces.find((a) => styleKey(a) === colorPiece) || pieces[0];
  const labelFor = (a) => styleKey(a) === 'top3' ? 'School uniform'
    : esc(a.name.replace(/^P\d+ /, '').replace(/([a-z])(\d)/i, '$1 $2'));
  if (controls.dataset.pieces !== key) {
    controls.dataset.pieces = key;
    controls.innerHTML = !active ? '' : `<div class="color-heading"><div class="color-title"><strong>Piece color</strong><output class="color-status"></output></div>
      ${pieces.length > 1 ? `<select id="colorPiece" aria-label="Piece to recolor">${pieces.map((a) =>
        `<option value="${styleKey(a)}">${labelFor(a)}</option>`).join('')}</select>` : `<span>${labelFor(active)}</span>`}
      </div>${pieces.map((a) => {
      const k = paintKey(a);
      if (!k) return `<p class="color-locked" data-palette="top3">${icon('lock')} Original school colors are locked.</p>`;
      const label = labelFor(a);
      return `<div class="color-options" data-palette="${k}" role="group" aria-label="${label} colors">
        <div class="color-swatches">${Object.entries(swatches(a)).map(([name, color]) => `<button type="button" data-paint="${k}" data-color="${color}" aria-label="${label}: ${name}" title="${name}"><span class="swatch" style="--tone:${color}">${icon('check')}</span></button>`).join('')}</div>
        <div class="color-actions"><button type="button" class="custom-color" data-custom-paint="${k}" aria-label="Custom ${label} color" aria-haspopup="dialog"><span aria-hidden="true"></span>Custom</button>
        <button type="button" data-paint="${k}" aria-label="Reset ${label} to original color" class="original-color">Reset</button></div>
      </div>`;
    }).join('')}`;
  }
  if (!active) return;
  if ($('#colorPiece')) $('#colorPiece').value = styleKey(active);
  const output = controls.querySelector('output');
  output.hidden = !paintKey(active);
  for (const palette of controls.querySelectorAll('[data-palette]')) {
    palette.hidden = palette.dataset.palette !== styleKey(active);
    if (palette.hidden || !paintKey(active)) continue;
    const k = paintKey(active);
    const color = state.colors?.[k];
    const current = validColor(color);
    palette.querySelector('.custom-color').style.setProperty('--color-chip', current ? color : originalPaint(k));
    palette.querySelector('.original-color').setAttribute('aria-disabled', !current);
    for (const button of palette.querySelectorAll('[data-color]')) setPressed(button, color === button.dataset.color);
    const preset = Object.entries(swatches(active)).find(([, value]) => value === color);
    const status = preset?.[0] || (current ? color.toUpperCase() : 'Original');
    if (output.value !== status) output.value = status;
  }
}
function setColor(key, color) {
  if ((state.colors?.[key] || '') === color) return;
  change((s) => {
    s.colors = { ...s.colors };
    if (validColor(color)) s.colors[key] = color;
    else delete s.colors[key];
  });
}
function openColorPicker(button) {
  const key = button.dataset.customPaint;
  const original = state.colors?.[key];
  const dialog = $('#colorDialog');
  const form = $('#colorForm');
  const preview = $('#colorPreview');
  const status = $('#colorPreviewStatus');
  const hex = $('#colorHex');
  const dials = [$('#colorHue'), $('#colorSat'), $('#colorLight')];
  const apply = $('#applyColor');
  const startingColor = validColor(original) ? original : originalPaint(key);
  let frame, version = 0, draft = null;
  $('#colorTitle').textContent = button.getAttribute('aria-label');
  const syncDials = (color) => toHsl(color).forEach((v, i) => { dials[i].value = v; });
  const refresh = () => {
    const current = ++version;
    const color = draft ?? startingColor;
    const [h, s, l] = dials.map((dial) => dial.valueAsNumber);
    dialog.style.setProperty('--picker-hue', h);
    dialog.style.setProperty('--picker-sat', `${s}%`);
    dialog.style.setProperty('--picker-light', `${l}%`);
    $('#colorChip').style.backgroundColor = color;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(async () => {
      const isCurrent = () => dialog.open && current === version;
      const sample = draft === null ? state : { ...state, colors: { ...state.colors, [key]: color } };
      try {
        await compose(sample, true, preview, isCurrent);
        if (isCurrent() && status.textContent !== 'Live preview') status.textContent = 'Live preview';
      } catch {
        if (isCurrent()) status.textContent = 'Preview unavailable';
      }
    });
  };
  hex.value = startingColor;
  syncDials(startingColor);
  apply.disabled = false;
  status.textContent = 'Loading preview…';
  preview.getContext('2d').clearRect(0, 0, preview.width, preview.height);
  form.oninput = ({ target }) => {
    if (target === hex) {
      apply.disabled = !validColor(hex.value);
      if (apply.disabled) return;
      draft = hex.value.toLowerCase();
      syncDials(draft);
    } else if (dials.includes(target)) {
      draft = toHex(...dials.map((dial) => dial.valueAsNumber));
      hex.value = draft;
      apply.disabled = false;
    } else return;
    refresh();
  };
  $('#cancelColor').onclick = () => dialog.close();
  form.onsubmit = (event) => {
    event.preventDefault();
    dialog.close();
    if (draft !== null) setColor(key, draft);
  };
  // The plugin iframe can disallow native form submission.
  if (plugin) apply.onclick = (event) => {
    if (form.reportValidity()) form.onsubmit(event);
    else event.preventDefault();
  };
  dialog.onclose = () => { version++; cancelAnimationFrame(frame); };
  dialog.showModal();
  refresh();
}
function showTiles() {
  const tiles = $('#tiles');
  if (!tiles) return;
  for (const [selector, key, value] of [
    ['[data-cat]', 'cat', category],
    ['[data-filter]', 'filter', filter],
  ]) {
    app.querySelectorAll(selector).forEach((b) => {
      b.classList.toggle('active', b.dataset[key] === value);
      b.setAttribute('aria-pressed', b.dataset[key] === value);
    });
  }
  $('#filters').hidden = category !== 'clothing';
  $('#eyeContrast').parentElement.hidden = category !== 'face';
  $('#eyeContrast').value = ['lighter', 'force-original'].includes(state.eyeContrast) ? state.eyeContrast : 'auto';
  $('#fitNote').hidden = category !== 'accessories' || poseNumber() === 1;
  $('#fitNote').textContent = 'Bracelet, Goth Bracelet and Arm Crystal fit Pose 1 only.';
  showColors();
  const key = `${category}/${filter}/${['clothing', 'accessories'].includes(category) ? poseNumber() : ''}`;
  if (tiles.dataset.renderKey === key) {
    const selected = new Set(Object.values(state).flat());
    for (const button of tiles.children) {
      const pressed = button.dataset.pose ? Number(button.dataset.pose) === poseNumber()
        : button.dataset.bg ? button.dataset.bg === state.background : selected.has(button.dataset.asset);
      setPressed(button, pressed);
      if (button.hasAttribute('data-pose-restricted')) button.disabled = !pressed;
    }
    return;
  }
  tiles.dataset.renderKey = key;
  tiles.dataset.category = category;
  const scrollTop = $('#tiles').scrollTop;
  const focused = document.activeElement.closest('#tiles [data-asset], #tiles [data-bg]');
  $('#tiles').innerHTML =
    category === 'backgrounds'
      ? backdropNames
          .map(
            (b) =>
              `<button class="tile${state.background === b ? ' active' : ''}" data-bg="${b}" aria-pressed="${state.background === b}">${backdropPreview(b)}<span>${backdropLabel(b)}</span></button>`
          )
          .join('')
      : assets
          .filter(
            (a) =>
              a.category === category &&
              (category !== 'body' || a.tone === 'brown') &&
              (category !== 'clothing' || a.pose === poseNumber()) &&
              (filter === 'all' ||
                category !== 'clothing' ||
                (filter === 'outerwear' ? outerwear(a) : a.subcategory === filter))
          )
          .sort((a, b) =>
            category === 'clothing'
              ? Object.keys(filters).indexOf(a.subcategory) -
                Object.keys(filters).indexOf(b.subcategory)
              : 0
          )
          .map(tile)
          .join('');
  $('#tiles').scrollTop = scrollTop;
  if (focused)
    [...$('#tiles').children]
      .find(
        (el) => el.dataset.asset === focused.dataset.asset && el.dataset.bg === focused.dataset.bg
      )
      ?.focus({ preventScroll: true });
}
function showTones() {
  const tones = $('#tones');
  if (!tones) return;
  const pose = poseNumber();
  if (tones.dataset.pose === `${pose}`) {
    for (const button of tones.querySelectorAll('[data-asset]'))
      setPressed(button, button.dataset.asset === state.body);
    return;
  }
  const active = document.activeElement.closest('#tones [data-asset], #tones .shuffle');
  const index = active ? [...$('#tones').children].indexOf(active) : -1;
  tones.dataset.pose = pose;
  tones.innerHTML = toneSwatches(pose, state.body);
  if (index >= 0) $('#tones').children[index]?.focus({ preventScroll: true });
}
function studio() {
  showTiles();
  showTones();
  const firstPaint = draw();
  let c = $('#character');
  let drag = null;
  c.onpointerdown = (e) => {
    drag = [e.clientX - offset[0], e.clientY - offset[1]];
    c.setPointerCapture(e.pointerId);
  };
  c.onpointermove = (e) => {
    if (drag) {
      offset = [e.clientX - drag[0], e.clientY - drag[1]];
      view();
    }
  };
  c.onpointerup = c.onpointercancel = () => (drag = null);
  return firstPaint.then(warmUpcomingLayers);
}
function view() {
  if ($('#character'))
    $('#character').style.transform = `translate(${offset[0]}px,${offset[1]}px) scale(${zoom})`;
}
let selected = new Set();
function library() {
  category = new URLSearchParams(location.search).get('category') || 'all';
  if (!cats.slice(0, 5).includes(category)) category = 'all';
  content.innerHTML = `<div class="library-caption"><h2>All the pieces</h2><span id="resultCount" role="status"></span></div><div class="bar"><input id="search" placeholder="Search artwork" aria-label="Search artwork"><select id="libcat" aria-label="Artwork category"><option value="all">All categories</option>${cats
    .slice(0, 5)
    .map((c) => `<option value="${c}">${labels[c]}</option>`)
    .join(
      ''
    )}</select><select id="libsub" aria-label="Artwork type"><option value="all">All types</option>${Object.entries(
    filters
  )
    .slice(1)
    .map(([key, label]) => `<option value="${key}">${label}</option>`)
    .join(
      ''
    )}</select><button data-action="zip">Download selected ZIP</button><button data-action="zipall">Download all ZIP</button></div><div class="tiles library" id="library"></div>`;
  $('#libcat').value = category;
  $('#search').value = new URLSearchParams(location.search).get('q') || '';
  for (let id of ['search', 'libcat', 'libsub']) $('#' + id).oninput = libRender;
  libRender();
}
function libRender() {
  const searchable = (text) => text.toLowerCase().trim().replace(/([a-z])\s+(\d)/g, '$1$2');
  let q = searchable($('#search').value),
    c = $('#libcat').value,
    s = $('#libsub').value;
  const results = assets.filter(
    (a) =>
      (c === 'all' || a.category === c) &&
      (s === 'all' || (s === 'outerwear' ? outerwear(a) : a.subcategory === s)) &&
      searchable(`${a.name} ${a.category} ${a.subcategory}`).includes(q)
  );
  $('#resultCount').textContent =
    `${results.length} illustration${results.length === 1 ? '' : 's'}`;
  $('#library').innerHTML =
    results
      .map(
        (a) =>
          `<article class="asset-card"><button class="tile" data-preview="${a.id}"><img loading="lazy" decoding="async" src="${a.thumbnail}" alt="${esc(a.name)}">${esc(a.name)}</button><div class="asset-meta"><p class="muted">${a.backPath ? 'Two PNG layers · ZIP' : `${a.pose ? 'Pose ' + a.pose : 'Shared layer'} · PNG`}</p><label><input type="checkbox" data-check="${a.id}" ${selected.has(a.id) ? 'checked' : ''}> Select</label></div><div class="asset-actions"><button data-add="${a.id}">Use piece</button><button data-download="${a.id}" aria-label="Download ${esc(a.name)}" title="Download">${icon('download')}</button><button data-favorite="${a.id}" aria-label="Save ${esc(a.name)}" title="Save">${icon('heart')}</button></div></article>`
      )
      .join('') ||
    '<div class="empty-state"><h2>No matching pieces</h2><p>Try a different search or category.</p></div>';
}
function downloadPiece(asset) {
  return asset.backPath ? zipFiles([asset], `${asset.id}.zip`) : download(asset.path, asset.path.split('/').pop());
}
async function zipFiles(list, name = 'peepol-components.zip') {
  if (!list.length) return notice('Select some components first');
  try {
    const { zip } = await import('./zip.js');
    blobDownload(await zip(list), name);
  } catch {
    notice('ZIP download failed');
  }
}
const pendingPreviews = new WeakMap();
const previewQueue = [];
let activePreviews = 0;
function loadPreviews() {
  while (activePreviews < 2 && previewQueue.length) {
    const target = previewQueue.shift();
    if (!target.isConnected) continue;
    activePreviews++;
    compose(pendingPreviews.get(target))
      .then((c) => {
        if (target.isConnected) target.replaceChildren(c);
      })
      .catch(() => {
        target.textContent = 'Preview unavailable';
      })
      .finally(() => {
        activePreviews--;
        loadPreviews();
      });
  }
}
const observer = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      previewQueue.push(target);
    }
    loadPreviews();
  },
  { rootMargin: '140px' }
);
function lazyPreview(el, state) {
  pendingPreviews.set(el, state);
  observer.observe(el);
}
function edit(s) {
  if (persist(s)) location.href = 'studio.html';
}
function gallery() {
  content.innerHTML = '<div class="tiles library lookbook" id="gallery"></div>';
  for (let pose = 1; pose <= 6; pose++) {
    let s = defaults();
    s.body = pick('body', pose).id;
    s.tops = pick('clothing', pose, 'tops')?.id;
    s.bottoms = pick('clothing', pose, 'bottoms')?.id;
    s.hair = assets.filter((a) => a.category === 'hair')[(pose * 2 - 2) % 15].id;
    s.face = assets.filter((a) => a.category === 'face')[pose % 8].id;
    s.tops = assets.filter(
      (a) => a.category === 'clothing' && a.pose === pose && a.subcategory === 'tops'
    )[pose - 1]?.id;
    s.body = assets.filter((a) => a.category === 'body' && a.pose === pose)[(pose - 1) % 3].id;
    let el = document.createElement('article');
    el.innerHTML = `<div class="look-preview" role="img" aria-label="Pose ${pose} preview"></div><h3>Look ${pose}</h3>`;
    for (let [label, fn] of [
      ['Edit', () => edit(s)],
      ['Download', () => exportImage(s)],
      ['Save', () => save(s)],
    ]) {
      let b = document.createElement('button');
      b.textContent = label;
      b.onclick = fn;
      el.append(b);
    }
    $('#gallery').append(el);
    lazyPreview(el.firstElementChild, s);
  }
}
async function collections() {
  content.innerHTML =
    '<div id="saved" class="tiles library lookbook" aria-busy="true"><p class="loading-copy" role="status">Opening your saved pieces…</p></div>';
  try {
    let items = await all();
    $('#saved').replaceChildren();
    if (!items.length)
      $('#saved').innerHTML =
        `<div class="empty-state"><div class="empty-art">${icon('save')}${icon('spark')}</div><h2>Your collection starts here.</h2><p>Save a character or favorite a component to keep it for later.</p><a class="button-link" href="studio.html">Make a character ${icon('arrow')}</a></div>`;
    for (let item of items) {
      let el = document.createElement('article');
      const asset = find(item.asset);
      const character = item.type === 'character';
      el.innerHTML = `<div class="look-preview" role="img" aria-label="${esc(item.name)} preview">${asset ? `<img src="${asset.thumbnail}" loading="lazy" decoding="async" alt="">` : character ? '' : 'Preview unavailable'}</div><h3>${esc(item.name)}</h3>`;
      let actions =
        item.type === 'character'
          ? [
              ['Edit', () => edit(item.state)],
              ['Download', () => exportImage(item.state)],
              ['Duplicate', () => save(item.state)],
            ]
          : !asset
            ? []
            : [['Download', () => downloadPiece(asset)]];
      actions.push(
        [
          'Rename',
          async () => {
            let n = prompt('New name', item.name);
            if (n) {
              item.name = n;
              await store('readwrite', (o) => o.put(item));
              collections();
            }
          },
        ],
        [
          'Delete',
          async () => {
            if (confirm('Delete this saved item?')) {
              await store('readwrite', (o) => o.delete(item.id));
              collections();
            }
          },
        ]
      );
      for (let [label, fn] of actions) {
        let b = document.createElement('button');
        b.textContent = label;
        b.onclick = async () => {
          try {
            await fn();
          } catch {
            notice(`Could not ${label.toLowerCase()} this item.`);
          }
        };
        el.append(b);
      }
      $('#saved').append(el);
      if (character) lazyPreview(el.firstElementChild, item.state);
    }
  } catch {
    $('#saved').innerHTML =
      '<p class="loading-copy" role="status">Saved collections are unavailable in this browser.</p>';
  } finally {
    $('#saved').setAttribute('aria-busy', 'false');
  }
}
async function showcase() {
  content.innerHTML =
    '<div class="bar"><label>Preview layout <select id="template">' +
    [
      'Website hero',
      'About us',
      'Mobile onboarding',
      'Empty dashboard',
      'Error page',
      'Profile card',
      'Blog illustration',
      'Team member',
    ]
      .map((x) => `<option>${x}</option>`)
      .join('') +
    '</select></label><button id="dark" aria-pressed="false">Dark background</button></div><section class="preview" id="preview"><div><h2 id="previewTitle">Make something lovely.</h2><p id="previewText">A little illustration makes a big difference.</p><a href="studio.html">Edit your character →</a></div><canvas width="828" height="1296" aria-label="Your illustration" id="previewImg"></canvas></section>';
  $('#template').onchange = () => {
    let t = $('#template');
    $('#previewTitle').textContent = [
      'Make something lovely.',
      'Meet our little team.',
      'Welcome aboard!',
      'Nothing here yet.',
      'Oops, lost our way.',
      'Hello, friend.',
      'Notes from the studio',
      'Meet the team',
    ][t.selectedIndex];
    $('#preview').style.maxWidth = t.selectedIndex === 2 ? '360px' : 'none';
    $('#preview').style.flexDirection = [2, 5, 7].includes(t.selectedIndex) ? 'column' : 'row';
  };
  $('#dark').onclick = (e) =>
    e.currentTarget.setAttribute('aria-pressed', $('#preview').classList.toggle('dark'));
  $('#previewImg')
    .getContext('2d')
    .drawImage(await compose(state, false), 0, 0);
}
function showBackdropState() {
  document.querySelectorAll('.backdrop-card').forEach((el) => {
    const active = el.dataset.bg === state.background;
    el.classList.toggle('active', active);
    el.setAttribute('aria-pressed', active);
  });
}

let ready = false;
async function start() {
  try {
    if (plugin) assets = plugin.assets;
    else if (page !== 'backgrounds') {
      const response = await fetch('data/assets.json');
      if (!response.ok) throw Error('Artwork list unavailable');
      assets = await response.json();
    }
    if (!plugin) restore();
    ready = true;
    if ($('#character')) await studio();
    else if (page === 'components') library();
    else if (page === 'explore') gallery();
    else if (page === 'collections') await collections();
    else if (page === 'showcase') await showcase();
    else if (page === 'backgrounds') showBackdropState();
    app.querySelectorAll('[inert]').forEach((el) => (el.inert = false));
  } catch {
    const status = $('#stageStatus') || content?.querySelector('[role="status"]');
    if (status) status.textContent = 'Artwork could not load. Refresh to try again.';
    else notice('Artwork could not load. Refresh to try again.');
  } finally {
    if ($('#opening')?.open) $('#opening').close();
  }
}
app.addEventListener('change', (e) => {
  if (!ready) return;
  if (e.target.id === 'eyeContrast') change((s) => (s.eyeContrast = e.target.value));
  if (e.target.id === 'colorPiece') {
    colorPiece = e.target.value;
    showColors();
  }
  if (e.target.id === 'format') {
    const label = `Download ${e.target.selectedOptions[0].textContent}`;
    $('#exportLabel').textContent = label;
    $('#exportConfirmLabel').textContent = label;
  }
  if (exportDialog?.open && exportDialog.contains(e.target)) refreshExport();
  if (e.target.dataset.check) {
    let id = e.target.dataset.check;
    e.target.checked ? selected.add(id) : selected.delete(id);
  }
});
app.addEventListener('click', async (e) => {
  let b = e.target.closest('button');
  if (!b) return;
  if (!ready) return;
  let d = b.dataset;
  if (d.asset) select(find(d.asset));
  if (d.pose && Number(d.pose) !== poseNumber()) {
    const tone = find(state.body).tone;
    select(assets.find((a) => a.category === 'body' && a.pose === Number(d.pose) && a.tone === tone));
  }
  if (d.paint) setColor(d.paint, d.color || '');
  if (d.customPaint) openColorPicker(b);
  if (d.cat) {
    category = d.cat;
    filter = 'all';
    $('#tiles').scrollTop = 0;
    showTiles();
  }
  if (d.filter) {
    filter = d.filter;
    $('#tiles').scrollTop = 0;
    showTiles();
  }
  if (d.bg) {
    change((s) => (s.background = d.bg));
    showBackdropState();
    notice('Background selected');
  }
  if (d.download) await downloadPiece(find(d.download));
  if (d.preview) {
    let a = find(d.preview),
      dlg = document.createElement('dialog');
    dlg.innerHTML = `<h3>${esc(a.name)}</h3><img src="${a.thumbnail}" alt="" style="width:240px;height:260px;object-fit:contain"><p>828 × 1296 · ${a.backPath ? 'Two PNG layers' : 'PNG'} · <a href="license.html">Peepol Artwork License</a></p><form method="dialog"><button>Close</button></form>`;
    document.body.append(dlg);
    dlg.onclose = () => dlg.remove();
    dlg.showModal();
  }
  if (d.add) {
    const a = find(d.add);
    if (a.category === 'accessories' && !layerOffset(a, poseNumber())) {
      select(
        assets.find(
          (x) => x.category === 'body' && x.pose === 1 && x.tone === find(state.body).tone
        )
      );
    }
    if (a.pose && a.category !== 'body' && a.pose !== find(state.body).pose) {
      let body = assets.find(
        (x) => x.category === 'body' && x.pose === a.pose && x.tone === find(state.body).tone
      );
      if (body) select(body);
    }
    if (!Object.values(state).flat().includes(a.id)) select(a);
    edit(state);
  }
  if (d.favorite) {
    let a = find(d.favorite);
    try {
      await store('readwrite', (o) =>
        o.put({ id: a.id, name: a.name, type: 'asset', asset: a.id })
      );
      notice('Component saved');
    } catch {
      notice('Storage unavailable');
    }
  }
  switch (d.action) {
    case 'insert-figma':
      if (plugin) {
        b.disabled = true;
        try {
          const canvas = await compose(state, $('#includeBackground').checked);
          await plugin.insert(canvas);
          notice('Peepol added to Figma.');
        } catch {
          notice('Could not add your Peepol. Please try again.');
        } finally {
          b.disabled = false;
        }
      }
      break;
    case 'undo':
      if (past.length) {
        future.push(state);
        state = past.pop();
        update();
      }
      break;
    case 'redo':
      if (future.length) {
        past.push(state);
        state = future.pop();
        update();
      }
      break;
    case 'reset':
      change((s) => {
        for (let k of Object.keys(s)) delete s[k];
        Object.assign(s, defaults());
      });
      if (exportDialog?.open) refreshExport();
      break;
    case 'random':
      change(shuffle);
      break;
    case 'plus':
      zoom = Math.min(3, zoom + 0.2);
      view();
      break;
    case 'minus':
      zoom = Math.max(0.5, zoom - 0.2);
      view();
      break;
    case 'fit':
      zoom = 1;
      offset = [0, 0];
      view();
      break;
    case 'fullscreen':
      if (document.fullscreenElement) document.exitFullscreen();
      else $('#stage').requestFullscreen?.();
      break;
    case 'open-export':
      $('#exportPreview').hidden = true;
      exportDialog.showModal();
      refreshExport();
      break;
    case 'export': {
      const version = exportVersion;
      b.disabled = true;
      try {
        await downloadCanvas($('#exportPreview'), $('#format').value);
      } catch {
        if (exportDialog.open && version === exportVersion)
          $('#exportStatus').textContent = 'Could not download the image. Try again or change the format.';
      } finally {
        if (exportDialog.open && version === exportVersion) b.disabled = false;
      }
      break;
    }
    case 'save':
      save();
      break;
    case 'json':
      blobDownload(
        new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }),
        'peepol.json'
      );
      break;
    case 'zip':
      zipFiles(assets.filter((a) => selected.has(a.id)));
      break;
    case 'zipall':
      zipFiles(assets);
      break;
  }
});
start();
