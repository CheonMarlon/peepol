import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { worktable } from '../scripts/build-pages.mjs';
import { backdropArt } from '../js/catalog.js';

const root = new URL('../', import.meta.url);
const file = (path) => new URL(path, root);
const text = (path) => readFile(file(path), 'utf8');
const mimeTypes = { png: 'image/png', webp: 'image/webp', svg: 'image/svg+xml', woff2: 'font/woff2' };
async function dataURL(path) {
  const type = mimeTypes[path.split('.').pop()];
  if (!type) throw Error(`Unsupported asset type: ${path}`);
  return `data:${type};base64,${(await readFile(file(path))).toString('base64')}`;
}

const assets = JSON.parse(await text('data/assets.json'));
const paths = new Set([
  ...assets.flatMap(({ path, thumbnail, backPath }) => [path, thumbnail, backPath].filter(Boolean)),
  ...Object.values(backdropArt),
]);
const artwork = Object.fromEntries(await Promise.all([...paths].map(async (path) => [path, await dataURL(path)])));

let styles = await text('css/style.css');
const stylePaths = new Set([...styles.matchAll(/url\('\.\.\/(assets\/[^']+)'\)/g)].map((match) => match[1]));
for (const path of stylePaths) styles = styles.replaceAll(`../${path}`, artwork[path] ?? await dataURL(path));

const { outputFiles: [script] } = await build({
  entryPoints: [fileURLToPath(file('js/main.js'))],
  bundle: true,
  format: 'iife',
  write: false,
  minify: true,
  target: 'es2022',
});
const markup = worktable(false, true).replace(/src="(assets\/[^"]+)"/g, (_, path) => {
  if (!artwork[path]) throw Error(`Missing thumbnail or starter artwork: ${path}`);
  return `src="${artwork[path]}"`;
});
const license = [await text('ARTWORK-LICENSE.md'), await text('assets/fonts/OFL.txt')].join('\n');
const json = JSON.stringify({ assets, artwork }).replaceAll('<', '\\u003c');
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Peepol Studio</title><style>${styles}\n${await text('figma-plugin/style.css')}</style></head>
<body class="route-studio figma-studio"><main id="app" tabindex="-1">
<header class="figma-heading"><h1>Peepol Studio</h1><p>Choose a pose, dress it up, and make it your own.</p></header>
${markup}</main><div id="notice" role="status"></div>
<script type="application/json" id="peepol-assets">${json}</script>
<script>${await text('figma-plugin/ui.js')}</script><script>${script.text.replace(/<\/script/gi, '<\\/script')}</script>
<!-- ${license.replaceAll('-->', '--&gt;')} -->
</body></html>`;

const dist = file('figma-plugin/dist/');
await mkdir(dist, { recursive: true });
await writeFile(new URL('ui.html', dist), html);
console.log(`Built Peepol Studio: ${assets.length} catalog entries, ${(Buffer.byteLength(html) / 1e6).toFixed(1)} MB UI.`);
