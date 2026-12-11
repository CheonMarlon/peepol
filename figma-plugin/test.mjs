import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const catalog = JSON.parse(await read('../data/assets.json'));
const ui = await read('dist/ui.html');
const code = await read('code.js');
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });

try {
  const page = await browser.newPage({ viewport: { width: 420, height: 720 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const origin = 'http://peepol.test';
  const unexpectedRequests = [];
  await page.route('**/*', (route) => {
    if (route.request().url() === `${origin}/`) {
      return route.fulfill({ contentType: 'text/html', body: `<style>body{margin:0}iframe{display:block;width:100vw;height:100vh;border:0}</style><iframe title="Peepol" sandbox="allow-scripts"></iframe>` });
    }
    if (route.request().url() === `${origin}/plugin`) {
      return route.fulfill({ contentType: 'text/html', body: ui });
    }
    unexpectedRequests.push(route.request().url());
    return route.abort();
  });
  await page.goto(origin);
  await page.addScriptTag({ content: `
    const frame = document.querySelector('iframe');
    const __html__ = '';
    globalThis.figma = {
      showUI: () => { frame.src = '/plugin'; },
      ui: { postMessage: message => frame.contentWindow.postMessage({ pluginMessage: message }, '*') },
      viewport: { center: { x: 500, y: 700 } },
      currentPage: {},
      createImage: bytes => { window.inserted = bytes; return { hash: 'mock-image' }; },
      createRectangle: () => ({ resize(width, height) { Object.assign(this, { width, height }); }, remove() {} }),
    };
    window.addEventListener('message', ({ source, data }) => {
      if (source === frame.contentWindow) figma.ui.onmessage(data.pluginMessage);
    });
    ${code}
  ` });
  const frame = page.frameLocator('iframe');
  const canvas = frame.locator('.stage.painted #character');
  const tab = (key) => frame.locator(`#tabs [data-cat="${key}"]`).click();
  const pose = (n) => frame.locator(`#tiles [data-pose="${n}"]`);
  const asset = (id) => frame.locator(`#tiles [data-asset="${id}"]`);
  const add = frame.getByRole('button', { name: 'Add to Figma' });
  const assertFits = async () => assert.deepEqual(await canvas.evaluate(() => {
    const footer = document.querySelector('.figma-export');
    const { bottom } = footer.getBoundingClientRect();
    const add = footer.querySelector('.primary').getBoundingClientRect();
    const label = footer.querySelector('label').getBoundingClientRect();
    const hit = document.elementFromPoint(add.x + add.width / 2, add.y + add.height / 2);
    return {
      withinWindow: document.documentElement.scrollWidth <= innerWidth && bottom <= innerHeight,
      singleRow: label.top < add.bottom && add.top < label.bottom,
      hit: hit?.closest('.figma-export') === footer ? 'footer' : `${hit?.tagName}.${hit?.className}`,
    };
  }), { withinWindow: true, singleRow: true, hit: 'footer' });
  await canvas.waitFor();
  await frame.locator('.figma-export:not([inert])').waitFor();
  await assertFits();

  const bundled = await canvas.evaluate(async () => {
    const { assets, artwork } = globalThis.peepolPlugin;
    const paths = Object.keys(artwork);
    for (let i = 0; i < paths.length; i += 8) {
      await Promise.all(paths.slice(i, i + 8).map(async (path) => {
        const image = new Image();
        image.src = artwork[path];
        await image.decode();
      }));
    }
    return assets;
  });
  assert.deepEqual(bundled, catalog);

  const listed = new Set();
  for (const n of [1, 2, 3, 4, 5, 6]) {
    await tab('body');
    assert.equal(await frame.locator('#tiles [data-pose]').count(), 6);
    await pose(n).click();
    for (const [tone, name] of [['white', 'Light'], ['brown', 'Warm'], ['black', 'Deep']]) {
      const id = `body-position-${tone}-p${n}-${tone}`;
      await frame.getByRole('button', { name: `${name} skin tone` }).click();
      assert.equal(await frame.locator(`#tones [data-asset="${id}"]`).getAttribute('aria-pressed'), 'true');
      listed.add(id);
    }
    await tab('clothing');
    const garmentIds = await frame.locator('#tiles [data-asset]').evaluateAll((tiles) => tiles.map((tile) => tile.dataset.asset));
    assert.deepEqual(garmentIds.sort(), catalog.filter((a) => a.category === 'clothing' && a.pose === n).map((a) => a.id).sort());
    garmentIds.forEach((id) => listed.add(id));
  }
  for (const key of ['hair', 'face', 'accessories']) {
    await tab(key);
    for (const id of await frame.locator('#tiles [data-asset]').evaluateAll((tiles) => tiles.map((tile) => tile.dataset.asset))) listed.add(id);
  }
  assert.deepEqual([...listed].sort(), catalog.map((a) => a.id).sort());

  const bracelet = 'accessories-goth-bracelet';
  assert(await asset(bracelet).isDisabled());
  await tab('body');
  await pose(1).click();
  await tab('accessories');
  assert(await asset(bracelet).isEnabled());
  await asset(bracelet).click();
  await tab('clothing');
  await asset('clothes-tops-top7-p1-top7').click();
  await tab('hair');
  await asset('hairstyles-hair16').click();
  const customColor = frame.locator('#pieceColors [data-custom-paint]');
  await customColor.click();
  await frame.locator('#colorHex').fill('#8368a5');
  await frame.locator('#applyColor').click();
  await tab('body');
  await pose(5).click();
  await tab('clothing');
  assert.equal(await asset('clothes-tops-top7-p5-top7').getAttribute('aria-pressed'), 'true');
  await assertFits();

  await tab('backgrounds');
  await frame.getByRole('button', { name: 'Rainy bookshop' }).click();
  const inspectPNG = () => page.evaluate(async () => {
    const image = await createImageBitmap(new Blob([window.inserted], { type: 'image/png' }));
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const node = figma.currentPage.selection[0];
    return { width: image.width, height: image.height, cornerAlpha: pixels[3],
      hasArt: pixels.some((value, i) => i % 4 === 3 && value > 0),
      position: [node.x, node.y], fill: node.fills[0].imageHash };
  });
  await assertFits();
  if (process.env.PEEPOL_PLUGIN_SCREENSHOT) await page.screenshot({ path: process.env.PEEPOL_PLUGIN_SCREENSHOT });
  await add.click();
  await frame.getByText('Peepol added to Figma.').waitFor();
  assert.deepEqual(await inspectPNG(), { width: 828, height: 1296, cornerAlpha: 0, hasArt: true, position: [86, 52], fill: 'mock-image' });
  await frame.getByLabel('Include background').check();
  await add.click();
  await page.waitForFunction(async () => {
    const image = await createImageBitmap(new Blob([window.inserted], { type: 'image/png' }));
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.drawImage(image, 0, 0);
    return ctx.getImageData(0, 0, 1, 1).data[3] === 255;
  });
  assert.deepEqual(unexpectedRequests, []);
  assert.deepEqual(errors, []);
  console.log(`Verified ${listed.size} catalog entries, all 18 pose/tone combinations, offline artwork, recoloring controls, and PNG insertion.`);
} finally {
  await browser.close();
}
