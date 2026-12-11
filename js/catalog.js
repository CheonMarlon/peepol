import { icon } from './icons.js';

export const cats = ['body', 'clothing', 'face', 'hair', 'accessories', 'backgrounds'];
export const labels = {
  body: 'Body Bases',
  clothing: 'Clothing',
  face: 'Face',
  hair: 'Hair',
  accessories: 'Accessories',
  backgrounds: 'Backgrounds',
};
export const backgrounds = {
  'Rainy bookshop': '#c6c4d0',
  'Orchard morning': '#e8e4bd',
  'Seaside postcard': '#c8dfdc',
  'Window seat': '#f1dfbe',
  'Pressed flowers': '#f5e3cc',
  'Blue hour': '#dbc9d7',
  'Paper studio': '#f5dfc1',
  'Notebook grid': '#fff0da',
  transparent: null,
  'Paper cream': '#faebd8',
  'Dusty rose': '#e8b39b',
  Sage: '#c7cdb1',
  Lavender: '#d9c5d5',
};
export const backdropArt = {
  'Paper studio': 'assets/ui/note.webp',
  'Pressed flowers': 'assets/ui/pressed-flowers.svg',
  'Blue hour': 'assets/ui/blue-hour.svg',
  'Notebook grid': 'assets/ui/notebook-grid.svg',
  'Window seat': 'assets/ui/window-seat.svg',
  'Seaside postcard': 'assets/ui/seaside-postcard.svg',
  'Orchard morning': 'assets/ui/orchard-morning.svg',
  'Rainy bookshop': 'assets/ui/rainy-bookshop.svg',
};
export const backdropLabel = name => name === 'transparent' ? 'Transparent' : name;
export const backdropNames = Object.keys(backgrounds);
export const artworkURL = path => globalThis.peepolPlugin?.artwork[path] ?? path;
export const backdropPreview = name =>
  `<span class="backdrop-sample${name === 'transparent' ? ' checkerboard' : ''}${backdropArt[name] ? ' illustrated' : ''}" style="--sample:${backgrounds[name] || '#fff'}" aria-hidden="true">${backdropArt[name] ? `<img src="${artworkURL(backdropArt[name])}" width="828" height="1296" loading="lazy" decoding="async" alt="">` : ''}</span>`;
export const outerwear = (a) => /^clothes-tops-top[14]-/.test(a.id);
export const thumb = (id) => `assets/thumbnails/${id}.webp`;
export const cards = {
  body: [
    'body-position-white-p1-white',
    'body-position-brown-p1-brown',
    'body-position-black-p1-black',
  ],
  hair: ['hairstyles-hair1', 'hairstyles-hair5', 'hairstyles-hair9'],
  face: ['face-emotion-default', 'face-emotion-blush', 'face-emotion-smirk'],
  clothing: [
    'clothes-tops-top1-p1-top1',
    'clothes-full-body-cloth1-p1-cloth1',
    'clothes-tops-top4-p1-top4',
  ],
  accessories: ['accessories-glasses-1', 'accessories-headband', 'accessories-scarf'],
};
export function categoryCards() {
  return Object.entries(cards)
    .map(
      ([c, ids]) =>
        `<a class="category cat-${c}" href="components.html?category=${c}"><div class="card-art">${ids.map((id) => `<img src="${thumb(id)}" loading="lazy" decoding="async" alt="">`).join('')}</div><strong>${c === 'face' ? 'Faces' : labels[c]}</strong></a>`
    )
    .join('');
}
export const wardrobeTabs = ['clothing', 'hair', 'face', 'accessories']
  .map(
    (c) =>
      `<button type="button" data-cat="${c}" ${c === 'clothing' ? 'class="active"' : ''} aria-pressed="${c === 'clothing'}">${icon(c)}<span>${labels[c]}</span></button>`
  )
  .join('');
export const filters = {
  all: 'All',
  tops: 'Tops',
  bottoms: 'Bottoms',
  outerwear: 'Outerwear',
  'full body': 'Sets',
};
export const wardrobeFilters = Object.entries(filters)
  .map(
    ([id, label]) =>
      `<button type="button" data-filter="${id}" ${id === 'all' ? 'class="active"' : ''} aria-pressed="${id === 'all'}">${label}</button>`
  )
  .join('');
const tones = {
  white: ['Light', '#f4c5ab'],
  brown: ['Warm', '#d68a67'],
  black: ['Deep', '#713b2b'],
};
export function toneSwatches(pose, active) {
  return (
    Object.entries(tones)
      .map(([tone, [name, color]]) => {
        const id = `body-position-${tone}-p${pose}-${tone}`;
        return `<button data-asset="${id}" aria-label="${name} skin tone" data-tip="${name} skin tone" aria-pressed="${id === active}" class="${id === active ? 'active' : ''}"><span class="swatch" style="--tone:${color}"></span></button>`;
      })
      .join('') +
    `<button class="shuffle" data-action="random" data-tip="Shuffle appearance" aria-label="Shuffle appearance">${icon('random')}<span>Shuffle</span></button>`
  );
}
