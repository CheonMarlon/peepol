import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { icon } from '../js/icons.js';
import {
  cards,
  cats,
  labels,
  thumb,
  categoryCards,
  wardrobeTabs,
  wardrobeFilters,
  backdropPreview,
  backdropLabel,
  backdropNames,
  toneSwatches,
} from '../js/catalog.js';

const file = (path) => new URL(`../${path}`, import.meta.url);
const assets = JSON.parse(readFileSync(file('data/assets.json'), 'utf8'));
const base = assets.find((a) => a.id === 'body-position-brown-p1-brown');
const primary = { studio: 'Create', components: 'Components', explore: 'Explore', about: 'About' };
const more = {
  backgrounds: 'Paper backdrops',
  showcase: 'Design preview',
  collections: 'Saved collections',
  license: 'Artwork licensing',
};
const pages = {
  index: ['Build your little Peepol'],
  studio: ['Paper doll studio', 'Choose a pose, dress it up, and make it your own.'],
  components: [
    'Browse components',
    'Pick a piece, mix it into a character, or download the original transparent PNG.',
  ],
  explore: ['Explore looks', 'Six starting poses to try. Make each look yours in the studio.'],
  about: [
    'Made of little pieces',
    'A paper doll studio for designers, developers, and the quietly creative.',
  ],
  backgrounds: [
    'Paper backdrops',
    'Choose a backdrop for your character. You can include it in your exported image.',
  ],
  showcase: ['Design preview', 'Try your current character in a real interface composition.'],
  collections: ['Saved collections', 'Characters and pieces you save are kept in this browser.'],
  license: [
    'Artwork licensing',
    'Peepol illustrations are free to use in personal and commercial designs.',
  ],
};
const seo = {
  index: ['Peepol — Free Paper Doll & Avatar Maker', 'Create a custom paper doll with hand-drawn outfits, hairstyles, faces, and accessories. Download your Peepol avatar as a PNG or WebP.'],
  studio: ['Paper Doll Studio — Peepol', 'Dress up a paper doll in the Peepol studio. Mix poses, skin tones, hairstyles, outfits, and accessories, then export your character.'],
  components: ['Hand-Drawn Avatar Components — Peepol', 'Browse hand-drawn paper doll bodies, outfits, hairstyles, faces, and accessories. Download individual pieces as transparent PNGs.'],
  explore: ['Paper Doll Looks & Outfit Ideas — Peepol', 'Explore six ready-made paper doll looks, then open a look in the Peepol studio and customize it with your own colors and pieces.'],
  about: ['About Peepol — A Hand-Drawn Paper Doll Studio', 'Meet Peepol, a digital paper doll studio and collection of original mix-and-match illustrations by Jaynie Claire Q. Correa.'],
  backgrounds: ['Paper Backdrops for Avatars — Peepol', 'Browse illustrated and textured paper backdrops for your Peepol avatar, and choose a background to include in your exported character.'],
  showcase: ['Avatar Design Preview — Peepol', 'Preview your Peepol character in a sample interface composition.'],
  collections: ['Saved Collections — Peepol', 'Open the paper doll characters and illustration pieces you saved in this browser.'],
  license: ['Illustration License & Usage — Peepol', 'Learn how you can use Peepol’s hand-drawn illustrations in personal and commercial designs, including attribution and redistribution terms.'],
};
const privateViews = new Set(['collections', 'showcase']);
const siteUrl = process.env.SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
if (!siteUrl && process.env.VERCEL) throw new Error('Set SITE_URL to your public HTTPS origin.');
const site = siteUrl ? new URL(siteUrl) : null;
if (site && (site.protocol !== 'https:' || site.href !== `${site.origin}/` ||
  !/^[a-z\d.-]+$/i.test(site.hostname))) {
  throw new Error('SITE_URL must be a public HTTPS origin without a path, query, or fragment.');
}
const pagePath = (page) => page === 'index' ? '/' : `/${page}.html`;
const coverPath = '/assets/brand/share-cover.jpg';
const coverAlt = 'Peepol logo on textured paper, with the words Mix, match & make a paper doll';
const escapeHtml = (text) => text.replace(/[&<>"]/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;',
})[char]);

function metadata(page) {
  const [title, description] = seo[page].map(escapeHtml);
  return [`<title>${title}</title>`,
    `<meta name="description" content="${description}">`,
    '<link rel="icon" href="assets/brand/favicon.png" type="image/png" sizes="96x96">',
    ...(privateViews.has(page) ? ['<meta name="robots" content="noindex">'] : []),
    ...(site ? [
      `<link rel="canonical" href="${site.origin}${pagePath(page)}">`,
      `<meta property="og:url" content="${site.origin}${pagePath(page)}">`,
    ] : []),
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="Peepol">',
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${description}">`,
    `<meta property="og:image" content="${site ? site.origin : ''}${coverPath}">`,
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    `<meta property="og:image:alt" content="${escapeHtml(coverAlt)}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    ...(site && page === 'index' ? [`<script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org', '@type': 'WebSite', name: 'Peepol', url: site.href,
    })}</script>`] : []),
  ].join('\n  ');
}

const art = (id, cls = '') =>
  `<img ${cls ? `class="${cls}" ` : ''}src="${thumb(id)}" decoding="async" alt="">`;
const intro = `<div class="intro">
  <div class="note"><h1>Build Your<br>Paper Doll</h1><span class="note-heart">${icon('heart')}</span></div>
  <div class="intro-copy"><p>A cozy collection of mix-and-match illustrations to dress up, customize, and download your own characters.</p>
  <a class="primary" href="studio.html">${icon('magic')} Create an Avatar</a><a class="outline" href="components.html">${icon('download')} Browse Components</a></div>
  <div class="scraps" aria-hidden="true"><div class="polaroid first">${art('clothes-tops-top4-p1-top4')}</div><div class="polaroid second">${art('clothes-bottoms-bottom1-p1-bottom1')}</div>${art('accessories-glasses-1', 'loose-sticker')}<span class="scrap-heart">${icon('heart')}</span></div>
  <span class="cut-mark" aria-hidden="true">${icon('scissors')}</span>
</div>`;
const tool = (id, label) =>
  `<button type="button" data-action="${id}" aria-label="${label}" data-tip="${label}"${['undo', 'redo'].includes(id) ? ' disabled' : ''}>${icon(id)}</button>`;
const initialTiles = assets
  .filter((a) => a.category === 'clothing' && a.pose === 1)
  .sort(
    (a, b) =>
      ['tops', 'bottoms', 'full body'].indexOf(a.subcategory) -
      ['tops', 'bottoms', 'full body'].indexOf(b.subcategory)
  )
  .slice(0, 9)
  .map(
    (a, i) =>
      `<button class="tile" data-asset="${a.id}" disabled><img src="${a.thumbnail}" loading="${i < 3 ? 'eager' : 'lazy'}" decoding="async" alt=""><span>${a.name}</span></button>`
  )
  .join('');
export const worktable = (home, figma = false) => `<section class="hero" aria-label="Paper doll worktable">
  ${home ? intro : ''}
  <div class="canvas-column"><div class="stage" id="stage">
    <div class="tools toptools" inert>${tool('undo', 'Undo')}${tool('redo', 'Redo')}</div>${figma ? '' : `<div class="tools fullscreen" inert>${tool('fullscreen', 'Fullscreen')}</div>
    <div class="tools side" inert>${cats.map((c) => `<button type="button" data-cat="${c}" aria-label="${labels[c]}" data-tip="${labels[c]}">${icon(c)}</button>`).join('')}</div>`}
    <img class="stage-image" src="${base.path}" width="828" height="1296" fetchpriority="high" alt="Plain paper doll preview">
    <canvas id="character" width="828" height="1296" aria-label="Character preview"></canvas><p id="stageStatus" role="status"></p>
    <div class="tools zoom" inert>${tool('plus', 'Zoom in')}${tool('minus', 'Zoom out')}${tool('fit', 'Fit to canvas')}</div>
  </div><div class="bar tone-bar" id="tones" inert>${toneSwatches(1, base.id)}</div></div>
  <div class="wardrobe-column" inert><section class="panel" aria-label="Wardrobe"><div class="tabs" id="tabs">${figma ? `<button type="button" data-cat="body" aria-pressed="false">${icon('body')}<span>Poses</span></button>` : ''}${wardrobeTabs}${figma ? `<button type="button" data-cat="backgrounds" aria-pressed="false">${icon('backgrounds')}<span>Backgrounds</span></button>` : ''}</div><div id="wardrobeControls"><div class="filters" id="filters">${wardrobeFilters}</div><label class="eye-control" hidden>Eye contrast <select id="eyeContrast"><option value="auto">Auto</option><option value="force-original">Original</option><option value="lighter">Lighter</option></select></label><p class="fit-note" id="fitNote" hidden></p><div id="pieceColors" hidden></div></div><div class="tiles" id="tiles">${initialTiles}</div></section>${figma ? '' : `
    <div class="bar export-bar"><button class="primary" data-action="open-export" aria-haspopup="dialog">${icon('download')} <span id="exportLabel">Download PNG</span></button><button class="save-button" data-action="save" aria-haspopup="dialog">${icon('save')} Save Set</button></div>`}
  </div>${figma ? `
  <div class="bar export-bar figma-export" inert><label><input type="checkbox" id="includeBackground" disabled> Include background</label><button type="button" data-action="reset">Reset doll</button><button type="button" class="primary" data-action="insert-figma">Add to Figma</button></div>` : ''}
  <dialog id="colorDialog" class="export-dialog color-dialog" aria-labelledby="colorTitle" aria-describedby="colorIntro">
    <h2 id="colorTitle">Custom color</h2>
    <p id="colorIntro">Drag the sliders to see the color on your character.</p>
    <form id="colorForm">
      <div class="color-layout">
        <figure class="export-preview color-preview"><div class="export-mat"><canvas id="colorPreview" width="828" height="1296" role="img" aria-label="Live character preview"></canvas></div><figcaption id="colorPreviewStatus" role="status">Live preview</figcaption></figure>
        <div class="color-dials">
          <label>Hue <input type="range" id="colorHue" min="0" max="360" autofocus></label>
          <label>Saturation <input type="range" id="colorSat" min="0" max="100"></label>
          <label>Lightness <input type="range" id="colorLight" min="0" max="100"></label>
          <label for="colorHex">Hex color</label><div class="color-hex"><span id="colorChip" aria-hidden="true"></span><input id="colorHex" type="text" maxlength="7" pattern="#[0-9A-Fa-f]{6}" required spellcheck="false" autocomplete="off"></div>
        </div>
      </div>
      <div class="color-footer"><button type="button" id="cancelColor">Cancel</button><button type="submit" class="primary" id="applyColor">Apply color</button></div>
    </form>
  </dialog>${figma ? '' : `
  <dialog id="exportDialog" class="export-dialog" aria-labelledby="exportTitle" aria-describedby="exportIntro">
    <form method="dialog"><button class="export-close" autofocus aria-label="Close export preview">${icon('close')}</button></form>
    <h2 id="exportTitle">Take your Peepol home</h2>
    <p id="exportIntro">See how your paper doll will look before you download it.</p>
    <div class="export-layout">
      <figure class="export-preview"><div class="export-mat"><canvas id="exportPreview" aria-label="Image export preview" role="img" hidden></canvas></div><figcaption id="exportStatus" role="status"></figcaption></figure>
      <div class="export-controls">
        <div class="option-grid">
          <label for="frame">Framing</label><select id="frame"><option value="full">Full body</option><option value="half">Half body</option><option value="portrait">Portrait</option><option value="square">Square</option></select>
          <label for="resolution">Image height</label><select id="resolution"><option value="1296">1296 px</option><option value="512">512 px</option><option value="1024">1024 px</option><option value="2048">2048 px</option></select>
          <label for="format">Format</label><select id="format"><option value="image/png">PNG</option><option value="image/webp">WebP</option></select>
          <label class="export-background"><input id="exportBg" type="checkbox" checked> Include background</label>
        </div>
        <button class="primary export-confirm" data-action="export" disabled>${icon('download')} <span id="exportConfirmLabel">Download PNG</span></button>
        <div class="export-edit"><button data-action="json">Save JSON</button><button data-action="reset">Reset character</button></div>
      </div>
    </div>
  </dialog>`}
</section>`;
const browse = `<section class="browse"><div class="section-title"><h2>Browse Components ${icon('spark')}</h2><a href="components.html">View all ${icon('arrow')}</a></div><div class="categories">${categoryCards()}</div></section>`;
const content = {
  index: worktable(true) + browse,
  studio: worktable(false) + browse,
  components: `<div class="library-cats categories">${categoryCards()}</div><div id="pageContent"><p class="loading-copy" role="status">Loading the illustration library…</p></div>`,
  explore: '<div id="pageContent"><p class="loading-copy" role="status">Loading looks…</p></div>',
  collections:
    '<div id="pageContent"><p class="loading-copy" role="status">Opening your saved pieces…</p></div>',
  showcase:
    '<div id="pageContent"><p class="loading-copy" role="status">Preparing your design preview…</p></div>',
  backgrounds: `<div class="backdrop-grid" inert>${backdropNames
    .map(
      (b) =>
        `<button class="backdrop-card" aria-pressed="false" data-bg="${b}">${backdropPreview(b)}<strong>${backdropLabel(b)}</strong><span>Use backdrop ${icon('arrow')}</span></button>`
    )
    .join(
      ''
    )}</div><a class="button-link" href="studio.html">Return to studio ${icon('arrow')}</a>`,
  about: `<section class="about-spread"><div class="editorial-paper"><h2>Remember paper dolls?</h2><p>The joy of cutting out little outfits and putting a character together, reimagined for digital design. Peepol is a collection of original hand-drawn illustrations, made to be mixed and matched.</p><h2>Made by hand</h2><p>Peepol was designed by Jaynie Claire Q. Correa.</p><a class="button-link" href="license.html">Artwork licensing ${icon('arrow')}</a></div><div class="about-art">${cards.body.map((id) => art(id)).join('')}<span>Little pieces. Endless possibilities.</span></div></section>`,
  license: `<section class="editorial-paper">
    <h2>Use the art in your designs</h2><p>Customize a character for a client’s website, put it in a presentation, or ship it in a paid app. You can modify the illustrations and share or sell the finished design.</p>
    <h2>Credit is up to you</h2><p>If you’d like to credit the artist, use “Peepol illustrations by Jaynie Claire Q. Correa.”</p>
    <h2>Keep the library out of asset packs</h2><p>Do not resell the original assets as a standalone pack or redistribute them as a competing illustration library, even for free.</p><p><a href="ARTWORK-LICENSE.md">Read the Peepol Artwork License ${icon('arrow')}</a></p>
    <h2>Website code and other materials</h2><p>The <a href="LICENSE">MIT License</a> covers the website code. It excludes artwork, the Peepol name and logos, and third-party materials. The fonts have their <a href="assets/fonts/OFL.txt">own license</a>.</p>
  </section>`,
};

const check = process.argv.includes('--check');
const logo = '<img src="assets/brand/logo-white.png" width="863" height="244" alt="Peepol">';
// Inline with the header so the highlight starts in the right place on its first paint.
function animateActiveTab() {
  const blob = document.querySelector('.nav-blob');
  if (!blob?.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const source = window.navigation?.activation?.from?.url || document.referrer;
  if (!source) return;
  const previous = new URL(source);
  if (previous.origin !== location.origin || previous.pathname === location.pathname) return;

  const active = blob.parentElement;
  const previousTab = [...active.parentElement.querySelectorAll('a')]
    .find(link => new URL(link.href).pathname === previous.pathname);
  const from = previousTab?.getBoundingClientRect();
  const to = active.getBoundingClientRect();
  if (!to.width) return;
  const start = from?.width
    ? { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scaleX(${from.width / to.width})` }
    : { transform: 'scale(.6, .86)', opacity: .2 };
  const motion = blob.animate([start, { transform: 'none', opacity: 1 }], {
    duration: 240, easing: 'cubic-bezier(.25, .72, .24, 1)',
  });
  addEventListener('pagehide', () => motion.cancel(), { once: true });
}
const opening = `<dialog class="opening" id="opening" aria-label="Opening Peepol">
    <div class="opening-note">${logo}<p role="status">Opening the paper studio…</p><div class="opening-stitch" aria-hidden="true"></div><form method="dialog"><button>Continue to home</button></form></div>
  </dialog>
  <script>
    const opening = document.querySelector('#opening');
    if (opening.showModal && !document.prerendering) {
      opening.showModal();
      const fallback = setTimeout(() => opening.close(), 8000);
      opening.addEventListener('close', () => clearTimeout(fallback), { once: true });
      addEventListener('pagehide', () => opening.close(), { once: true });
    }
  </script>`;
const invokedDirectly = process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url;
for (const [page, [title, copy]] of invokedDirectly ? Object.entries(pages) : []) {
  const link = (key, label, main = false) =>
    `<a href="${key}.html"${key === page ? ' aria-current="page"' : ''}>${main && key === page ? '<span class="nav-blob" aria-hidden="true"></span>' : ''}${label}</a>`;
  const markup = `<!doctype html>
<!-- Generated by scripts/build-pages.mjs -->
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  ${metadata(page)}
  <link rel="stylesheet" href="css/style.css">
  <script type="speculationrules">{"prefetch":[{"where":{"selector_matches":".primary-nav a:not([aria-current]), .intro-copy a"},"eagerness":"moderate"}]}</script>
</head>
<body class="route-${page}">
  ${page === 'index' ? opening : ''}
  <a class="skip-link" href="#app">Skip to content</a>
  <header class="site-header">
    <a class="brand" href="./"${page === 'index' ? ' aria-current="page"' : ''}>${logo}</a>
    <nav class="primary-nav" aria-label="Main navigation">${Object.entries(primary)
      .map(([key, label]) => link(key, label, true))
      .join('')}</nav>
    <div class="header-tools">
      <form class="search-wrap" action="components.html" role="search"><button type="submit" aria-label="Search components">${icon('search')}</button><input type="search" name="q" placeholder="Search components" aria-label="Search components"></form>
      <a class="header-icon" href="collections.html" aria-label="Saved collections"${page === 'collections' ? ' aria-current="page"' : ''}>${icon('save')}</a>
      <details class="more-nav${page in more ? ' section-current' : ''}"><summary class="header-icon" aria-label="More pages">${icon('menu')}</summary><nav id="navDrawer" aria-label="More pages">${Object.entries(
        more
      )
        .map(([key, label]) => link(key, label))
        .join('')}</nav></details>
    </div>
    ${page in primary ? `<script>(${animateActiveTab.toString()})();</script>` : ''}
  </header>
  <main id="app" tabindex="-1"${page === 'studio' ? ' class="wide"' : ''}>
    ${copy ? `<section class="page-heading"><div><h1>${title}</h1><p>${copy}</p></div></section>` : ''}
    ${content[page]}
    ${['index', 'studio', 'components', 'explore', 'collections', 'showcase', 'backgrounds'].includes(page) ? '<noscript><p class="loading-copy">Enable JavaScript to use this part of Peepol.</p></noscript>' : ''}
  </main>
  ${['index', 'studio', 'explore', 'collections'].includes(page) ? `<dialog class="export-dialog save-dialog" id="saveDialog" aria-labelledby="saveTitle" aria-describedby="saveIntro">
    <form method="dialog"><button class="export-close" aria-label="Close save dialog">${icon('close')}</button></form>
    <h2 id="saveTitle">Save your Peepol</h2>
    <p id="saveIntro">Give your set a name to find it later in Saved Collections on this browser.</p>
    <form id="saveForm" class="save-layout">
      <div class="export-preview"><div class="export-mat"><canvas id="savePreview" role="img" aria-label="Paper doll to save" hidden></canvas></div></div>
      <div class="save-fields"><label for="saveName">Set name</label><input id="saveName" placeholder="My Peepol" required autofocus>
        <p id="saveStatus" role="status"></p>
        <button class="primary export-confirm" type="submit">${icon('save')} Save Set</button></div>
    </form>
  </dialog>` : ''}
  <footer><div><strong>Peepol.</strong><span>Designed by Jaynie Claire Q. Correa</span></div><div class="footer-links">${link('components', 'Components')}${link('backgrounds', 'Backdrops')}${link('showcase', 'Design preview')}${link('license', 'Artwork licensing')}</div></footer>
  <div id="notice" role="status"></div>
  <script type="module" src="js/${['about', 'license'].includes(page) ? 'navigation' : 'main'}.js"></script>
</body>
</html>
`;
  const path = file(`${page}.html`);
  if (check) {
    if (readFileSync(path, 'utf8').replace(/\r\n/g, '\n') !== markup) {
      console.error(`${page}.html is out of date`);
      process.exitCode = 1;
    }
  } else writeFileSync(path, markup);
}

const robots = 'User-agent: *\nAllow: /\n';
if (invokedDirectly && !check && site) {
  const urls = Object.keys(pages).filter((page) => !privateViews.has(page));
  writeFileSync(file('sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((page) => `  <url><loc>${site.origin}${pagePath(page)}</loc></url>`).join('\n')}
</urlset>\n`);
  writeFileSync(file('robots.txt'), `${robots}\nSitemap: ${site.origin}/sitemap.xml\n`);
} else if (invokedDirectly && !check) {
  writeFileSync(file('robots.txt'), robots);
  rmSync(file('sitemap.xml'), { force: true });
}
