import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE) : 'playwright-core'
);
const base = process.env.PEEPOL_URL || 'http://localhost:8000';
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const wait = (condition) => page.waitForFunction(condition);
  const go = (route) => page.goto(`${base}/${route}.html`);
  const asset = (id) => page.locator(`#tiles [data-asset="${id}"]`);
  const tab = (key) => page.locator(`#tabs [data-cat="${key}"]`).click();
  const pose = async (n) => {
    await page.locator('.side [data-cat="body"]').click();
    await page.locator(`#tiles [data-pose="${n}"]`).click();
  };
  const pixel = (x, y) =>
    page
      .locator('#character')
      .evaluate((c, [x, y]) => [...c.getContext('2d').getImageData(x, y, 1, 1).data], [x, y]);
  const savedState = () => page.evaluate(() => JSON.parse(sessionStorage.peepol));
  for (const width of [390, 1672]) {
    await page.setViewportSize({ width, height: 844 });
    for (const route of [
      'index',
      'studio',
      'components',
      'explore',
      'collections',
      'showcase',
      'backgrounds',
      'about',
      'license',
    ]) {
      await go(route);
      assert.equal(await page.locator('main h1').count(), 1, route);
      assert.equal(
        await page.locator('.site-header [aria-current="page"]').count(),
        route === 'collections' ? 2 : 1,
        route
      );
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        `Horizontal overflow: ${route} at ${width}`
      );
    }
  }
  await page.locator('.more-nav summary').press('Enter');
  assert(await page.locator('#navDrawer').isVisible());
  await page.keyboard.press('Escape');
  assert(!(await page.locator('#navDrawer').isVisible()));
  await page.locator('input[name=q]').fill('bracelet');
  await page.locator('input[name=q]').press('Enter');
  await wait(() => document.querySelector('#resultCount')?.textContent === '2 illustrations');
  await wait(() => document.querySelector('#library img')?.naturalWidth > 0);

  await go('studio');
  await wait(() => document.querySelector('.stage.painted'));
  await wait(() => performance.getEntriesByType('resource').some(({ name }) =>
    name.endsWith('/body-position/white/p1-white.png')));
  const toneButtons = await page.locator('#tones [data-asset]').elementHandles();
  await page.getByRole('button', { name: 'Light skin tone' }).click();
  await page.getByRole('button', { name: 'Warm skin tone' }).click();
  for (const button of toneButtons) assert(await button.evaluate((el) => el.isConnected));
  await pose(2);
  assert.equal((await savedState()).body, 'body-position-brown-p2-brown');
  const positions = page.locator('#tiles [data-pose]');
  assert.equal(await positions.count(), 6);
  assert.equal(await positions.nth(1).getAttribute('aria-pressed'), 'true');
  assert(await positions.locator('img').evaluateAll((imgs) =>
    imgs.every((img) => getComputedStyle(img).filter.includes('grayscale(1)'))));
  await pose(1);
  await page.getByRole('button', { name: 'Deep skin tone' }).click();
  await tab('accessories');
  await asset('accessories-bracelet').click();
  await asset('accessories-glasses-1').click();
  await tab('face');
  await asset('face-emotion-default').click();
  await tab('hair');
  await asset('hairstyles-hair1').click();
  await pose(5);
  await wait(() => {
    const ctx = document.querySelector('#character').getContext('2d');
    return !ctx.getImageData(380, 200, 1, 1).data[3] && ctx.getImageData(380, 600, 1, 1).data[3];
  });
  await tab('accessories');
  assert(await page.locator('#fitNote').isVisible());
  assert((await savedState()).accessories.includes('accessories-bracelet'));
  await page.locator('[data-action=undo]').click();
  assert(!(await page.locator('#fitNote').isVisible()));
  assert.equal(await asset('accessories-bracelet').getAttribute('aria-pressed'), 'true');
  await page.locator('[data-action=redo]').click();
  assert(await page.locator('#fitNote').isVisible());
  await asset('accessories-glasses-1').click();
  await tab('hair');
  await asset('hairstyles-hair1').click();
  await tab('face');

  // Compare the real composites for each expression; the Deep base must not change.
  const eyes = await page.evaluate(async () => {
    const { faceInk } = await import('/js/fitting.js');
    const assets = await fetch('/data/assets.json').then((r) => r.json());
    return Promise.all(
      assets
        .filter((a) => a.category === 'face')
        .map(async (asset) => {
          const pic = new Image();
          pic.src = asset.path;
          await pic.decode();
          const c = document.createElement('canvas');
          c.width = 828;
          c.height = 1296;
          const ctx = c.getContext('2d');
          ctx.drawImage(pic, 0, 0);
          const original = ctx.getImageData(350, 150, 120, 115).data;
          const newData = faceInk(asset, pic, 'lighter')
            .getContext('2d')
            .getImageData(350, 150, 120, 115).data;
          let left = 0,
            right = 0,
            other = 0;
          for (let i = 0; i < original.length; i += 4) {
            if (original[i + 3] !== newData[i + 3]) throw Error(`Alpha changed on ${asset.name}`);
            if (newData[i + 1] - original[i + 1] < 10) continue;
            const x = (i / 4) % 120,
              y = Math.floor(i / 4 / 120) + 150;
            if (y < 172 || y > 223) other++;
            else if (x < 50) left++;
            else right++;
          }
          return [asset.name, left, right, other];
        })
    );
  });
  for (const [name, left, right, other] of eyes)
    assert(left > 15 && right > 15 && !other, JSON.stringify([name, left, right, other]));
  assert.equal(await page.locator('#eyeContrast').inputValue(), 'auto');
  const expectEye = (mode) => page.waitForFunction((mode) => {
    const [r, g, b, a] = document.querySelector('#character').getContext('2d')
      .getImageData(375, 600, 1, 1).data;
    if (!a) return false;
    if (mode === 'deep') return r === 51 && g === 25 && b === 18;
    if (mode === 'original') return r === 146 && g === 82 && b === 56;
    return g > 130;
  }, mode);
  await expectEye('deep');
  const skinBefore = await pixel(400, 513);
  await page.locator('#eyeContrast').selectOption('force-original');
  await expectEye('original');
  await page.locator('#eyeContrast').selectOption('lighter');
  await expectEye('lighter');
  assert.deepEqual(await pixel(400, 513), skinBefore);
  assert.equal((await savedState()).eyeContrast, 'lighter');
  await page.locator('#eyeContrast').selectOption('auto');
  for (const tone of ['Light', 'Warm', 'Deep']) {
    await page.getByRole('button', { name: `${tone} skin tone`, exact: true }).click();
    await wait(() => document.querySelector('#stage').dataset.pose === '5');
    assert((await savedState()).body.includes('-p5-'));
    await expectEye(tone === 'Deep' ? 'deep' : 'original');
  }
  await page.locator('#eyeContrast').selectOption('lighter');
  const jeans = (n) => `clothes-full-body-cloth1-p${n}-cloth1`;
  const sets = async () => {
    await tab('clothing');
    await page.getByRole('button', { name: 'Sets', exact: true }).click();
  };
  await sets();
  await asset(jeans(5)).click();
  for (const n of [2, 3, 4, 6, 1]) {
    await pose(n);
    await sets();
    const outfit = asset(jeans(n));
    assert(await outfit.isEnabled(), `Cloth 1 is unavailable on Pose ${n}`);
    assert.equal(await outfit.getAttribute('aria-pressed'), 'true');
    assert.equal((await savedState())['full body'], jeans(n));
    await outfit.locator('img').evaluate((img) => img.decode());
    await page.waitForFunction((n) => document.querySelector('#stage').dataset.pose === `${n}`, n);
  }
  await asset(jeans(1)).click();
  await pose(5);
  await tab('clothing');
  await asset('clothes-tops-top3-p5-top3').click();
  const rgbAt = (selector, x, y, expected) => page.waitForFunction(({ selector, x, y, expected }) =>
    document.querySelector(selector)?.getContext('2d').getImageData(x, y, 1, 1).data
      .every((v, i) => v === expected[i]), { selector, x, y, expected });
  const shirtFill = [431, 684];
  const originalShirt = [212, 236, 252, 255];
  await page.getByText('Original school colors are locked.').waitFor();
  assert.equal(await page.getByRole('button', { name: 'Custom School uniform color' }).count(), 0);
  await page.evaluate(() => {
    const state = JSON.parse(sessionStorage.peepol);
    state.colors.top3 = '#5b3c96';
    sessionStorage.peepol = JSON.stringify(state);
  });
  await page.reload();
  await rgbAt('#character', ...shirtFill, originalShirt);
  await asset('clothes-bottoms-bottom4-p5-bottom4').click();
  // The skirt should be visible where both garments overlap at the seated lap.
  await rgbAt('#character', 394, 807, [241, 255, 229, 255]);
  await page.getByLabel('Piece to recolor').selectOption('top3');
  await page.getByText('Original school colors are locked.').waitFor();
  assert(!(await page.getByLabel('Custom Bottom 4 color').isVisible()));
  await page.getByLabel('Piece to recolor').selectOption('bottom4');
  assert(await page.getByLabel('Custom Bottom 4 color').isVisible());

  const cloth = (n) => `clothes-full-body-cloth4-p${n}-cloth4`;
  await asset(cloth(5)).click();
  const fabric = [331, 710];
  const originalFabric = [65, 73, 78, 255];
  const customFabric = [91, 60, 150, 255];
  const highlight = [452, 843];
  const inset = [361, 710];
  await rgbAt('#character', ...fabric, originalFabric);
  const highlightBefore = await pixel(...highlight);
  const insetBefore = await pixel(...inset);
  const transparentBefore = await pixel(0, 0);
  const rose = page.getByRole('button', { name: 'Cloth 4: Rose' });
  await rose.focus();
  await page.keyboard.press('Enter');
  await rgbAt('#character', ...fabric, [190, 119, 119, 255]);
  assert.equal(await rose.getAttribute('aria-pressed'), 'true');
  const custom = page.getByRole('button', { name: 'Custom Cloth 4 color' });
  await custom.click();
  const picker = page.getByRole('dialog', { name: 'Custom Cloth 4 color' });
  const roseFabric = [190, 119, 119, 255];
  await rgbAt('#colorPreview', ...fabric, roseFabric);
  const hue = await picker.getByLabel('Hue').boundingBox();
  await page.mouse.move(hue.x + 10, hue.y + hue.height / 2);
  await page.mouse.down();
  await page.mouse.move(hue.x + hue.width * 0.68, hue.y + hue.height / 2, { steps: 5 });
  await page.waitForFunction(([x, y]) => {
    const [r, , b] = document.querySelector('#colorPreview').getContext('2d').getImageData(x, y, 1, 1).data;
    return b > r + 20;
  }, fabric);
  assert.deepEqual(await pixel(...fabric), roseFabric);
  assert.equal((await savedState()).colors.cloth4, '#be7777');
  await page.mouse.up();
  await picker.getByRole('button', { name: 'Cancel' }).click();
  await picker.waitFor({ state: 'hidden' });
  assert(await custom.evaluate((el) => el === document.activeElement));
  await custom.click();
  await picker.getByLabel('Hex color').fill('#5b3c96');
  await rgbAt('#colorPreview', ...fabric, customFabric);
  await picker.getByRole('button', { name: 'Apply color' }).click();
  await rgbAt('#character', ...fabric, customFabric);
  await page.locator('[data-action=undo]').click();
  await rgbAt('#character', ...fabric, roseFabric);
  await page.locator('[data-action=redo]').click();
  await rgbAt('#character', ...fabric, customFabric);
  const tinted = await pixel(...highlight);
  assert(highlightBefore[2] - highlightBefore[0] < 20);
  assert(tinted[0] > customFabric[0] && tinted[2] - tinted[1] > 60 && tinted[3] === highlightBefore[3]);
  assert.deepEqual(await pixel(...inset), insetBefore);
  assert.deepEqual(await pixel(0, 0), transparentBefore);
  await page.getByRole('button', { name: 'Reset Cloth 4 to original color' }).click();
  await rgbAt('#character', ...fabric, originalFabric);
  assert.deepEqual(await pixel(...highlight), highlightBefore);
  await page.locator('[data-action=undo]').click();
  await rgbAt('#character', ...fabric, customFabric);
  await pose(3);
  await pose(5);
  assert.equal((await savedState()).colors.cloth4, '#5b3c96');
  const openExport = page.locator('[data-action="open-export"]');
  const exportModal = page.getByRole('dialog', { name: 'Take your Peepol home' });
  assert(!(await exportModal.isVisible()));
  await openExport.focus();
  await page.keyboard.press('Enter');
  await exportModal.waitFor();
  await page.keyboard.press('Escape');
  await exportModal.waitFor({ state: 'hidden' });
  assert(await openExport.evaluate((el) => el === document.activeElement));
  await openExport.click();
  await page.locator('#frame').selectOption('portrait');
  await page.locator('#resolution').selectOption('512');
  await page.getByText('512 × 512 px', { exact: true }).waitFor();
  await page.evaluate(() => {
    const toBlob = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (...args) {
      window.exportFrame = [
        this.width,
        this.height,
        this.getContext('2d').getImageData(218, 180, 1, 1).data[3],
      ];
      return toBlob.apply(this, args);
    };
  });
  for (const [mime, ext] of [
    ['image/png', 'png'],
    ['image/webp', 'webp'],
  ]) {
    await page.locator('#format').selectOption(mime);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('[data-action=export]').click(),
    ]);
    assert.equal(download.suggestedFilename(), `peepol.${ext}`);
    assert.equal(await download.failure(), null);
    assert.deepEqual(await page.evaluate(() => window.exportFrame), [512, 512, 255]);
  }
  await exportModal.getByRole('button', { name: 'Close export preview' }).click();
  const saveSet = page.locator('[data-action=save]');
  const saveModal = page.getByRole('dialog', { name: 'Save your Peepol' });
  await saveSet.click();
  await saveModal.getByRole('img', { name: 'Paper doll to save' }).waitFor();
  await page.keyboard.press('Escape');
  await saveModal.waitFor({ state: 'hidden' });
  assert(await saveSet.evaluate((el) => el === document.activeElement));
  await saveSet.click();
  await saveModal.getByLabel('Set name').fill('Sitting, lighter eyes');
  await saveModal.getByLabel('Set name').press('Enter');
  await wait(() => document.querySelector('#notice').textContent === 'Creation saved');
  await go('collections');
  await wait(() => document.querySelector('#saved canvas'));
  const original = page.locator('#saved article').filter({ hasText: 'Sitting, lighter eyes' });
  await rgbAt('#saved canvas', ...highlight, tinted);
  await original.getByRole('button', { name: 'Duplicate', exact: true }).click();
  await saveModal.getByLabel('Set name').fill('Sitting copy');
  await saveModal.getByRole('button', { name: 'Save Set' }).click();
  await page.getByRole('heading', { name: 'Sitting copy' }).waitFor();
  await original.getByRole('button', { name: 'Edit', exact: true }).click();
  await wait(() => document.querySelector('.stage.painted'));
  assert.equal((await savedState()).eyeContrast, 'lighter');
  assert.equal((await savedState()).colors.cloth4, '#5b3c96');
  assert.deepEqual(await pixel(...highlight), tinted);
  await go('showcase');
  await wait(
    () =>
      document.querySelector('#previewImg')?.getContext('2d').getImageData(380, 600, 1, 1).data[3]
  );

  await page.setViewportSize({ width: 390, height: 844 });
  await go('explore');
  await wait(() => document.querySelector('#gallery canvas'));
  const look = page.locator('#gallery .look-preview').first();
  const cardBounds = await look.boundingBox();
  const artBounds = await look.locator('canvas').boundingBox();
  assert(artBounds.y + artBounds.height <= cardBounds.y + cardBounds.height + 1);
  const last = page.locator('#gallery article').last();
  assert.equal(await last.locator('canvas').count(), 0, 'Offscreen look was composed eagerly');
  await last.scrollIntoViewIfNeeded();
  await last.locator('canvas').waitFor();

  const blocked = await browser.newPage();
  await blocked.addInitScript(() => {
    indexedDB.open = () => {
      throw Error('Storage disabled');
    };
  });
  await blocked.goto(`${base}/studio.html`);
  await blocked.locator('.stage.painted').waitFor();
  await blocked.goto(`${base}/collections.html`);
  await blocked.getByText('Saved collections are unavailable in this browser.').waitFor();
  await blocked.close();

  let release;
  const held = new Promise((resolve) => (release = resolve));
  const delayManifest = async (route) => {
    await held;
    await route.continue();
  };
  await page.route('**/data/assets.json', delayManifest);
  await page.goto(`${base}/index.html`, { waitUntil: 'domcontentloaded' });
  const before = await page.locator('#stage').boundingBox();
  assert(await page.getByRole('dialog', { name: 'Opening Peepol' }).isVisible());
  assert.equal(
    await page.locator('.primary-nav [aria-current], .primary-nav .nav-blob').count(),
    0
  );
  await page.locator('.stage-image').waitFor();
  release();
  await page.locator('.stage.painted').waitFor();
  await page.locator('#opening').waitFor({ state: 'hidden' });
  assert(await page.getByRole('link', { name: 'Create an Avatar' }).isVisible());
  assert.deepEqual(
    await page.locator('#stage').boundingBox(),
    before,
    'Stage shifted after loading'
  );
  await page.unroute('**/data/assets.json', delayManifest);

  let releaseSkip;
  const delayForSkip = async (route) => {
    await new Promise((resolve) => (releaseSkip = resolve));
    await route.continue();
  };
  await page.route('**/data/assets.json', delayForSkip);
  await page.goto(`${base}/index.html`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Continue to home' }).click();
  await page.locator('#opening').waitFor({ state: 'hidden' });
  assert(await page.locator('.stage-image').isVisible());
  assert(await page.getByRole('link', { name: 'Create an Avatar' }).isVisible());
  releaseSkip();
  await page.locator('.stage.painted').waitFor();
  await page.unroute('**/data/assets.json', delayForSkip);

  // Abort the catalog request: nav, native search, and the plain base must still be available.
  await page.route('**/data/assets.json', (route) => route.abort());
  await go('index');
  await page.locator('#opening').waitFor({ state: 'hidden' });
  assert(await page.locator('.stage-image').isVisible());
  assert(await page.locator('#stageStatus').isVisible());
  await page.locator('.more-nav summary').click();
  await page.locator('#navDrawer a[href="backgrounds.html"]').click();
  await page.getByRole('button', { name: /Dusty rose/ }).click();
  assert.equal((await savedState()).background, 'Dusty rose');
  await page.unroute('**/data/assets.json');
  await page.getByRole('button', { name: /Blue hour/ }).click();
  await go('studio');
  await page.locator('.stage.painted').waitFor();
  assert.deepEqual(
    await pixel(15, 15),
    [188, 177, 206, 255],
    'Illustrated backdrop did not render into the canvas'
  );
  await page.locator('.side [data-cat="backgrounds"]').click();
  for (const [name, rgb] of [
    ['Rainy bookshop', [198, 196, 208]],
    ['Orchard morning', [129, 152, 111]],
    ['Seaside postcard', [200, 223, 220]],
    ['Window seat', [237, 219, 189]],
  ]) {
    const tile = page.locator(`#tiles [data-bg="${name}"]`);
    await tile.scrollIntoViewIfNeeded();
    const preview = tile.locator('img');
    assert.equal(await preview.getAttribute('loading'), 'lazy');
    await preview.evaluate(img => img.decode());
    await tile.click();
    await page.waitForFunction(rgb => {
      const pixel = document.querySelector('#character').getContext('2d').getImageData(15, 15, 1, 1).data;
      return rgb.every((channel, i) => channel === pixel[i]) && pixel[3] === 255;
    }, rgb);
  }
  await page.evaluate(() => sessionStorage.removeItem('peepol'));
  await go('components');
  for (const [query, count] of [['cloth1', 6], ['bottom4', 6], ['Bottom 5', 6], ['bonnet', 1], ['hair16', 1]]) {
    await page.locator('#search').fill(query);
    await wait(() => document.querySelectorAll('#library .asset-card').length > 0);
    const thumbs = page.locator('#library .asset-card img');
    assert.equal(await thumbs.count(), count, query);
    await thumbs.evaluateAll((imgs) => Promise.all(imgs.map((img) => img.decode())));
  }
  const hair = 'hairstyles-hair16';
  const zipEvent = page.waitForEvent('download');
  await page.locator(`[data-download="${hair}"]`).click();
  const zip = await zipEvent;
  assert.equal(zip.suggestedFilename(), `${hair}.zip`);
  const zipBytes = await readFile(await zip.path());
  for (const path of ['hairstyles/hair16-front.png', 'hairstyles/hair16-back.png', 'ARTWORK-LICENSE.md'])
    assert(zipBytes.includes(path), `${path} missing from Hair 16 ZIP`);
  await page.locator(`[data-add="${hair}"]`).click();
  await wait(() => document.querySelector('.stage.painted'));
  await pose(1);
  await page.getByRole('button', { name: 'Deep skin tone' }).click();
  await tab('hair');
  assert.equal(await asset(hair).getAttribute('aria-pressed'), 'true');
  await tab('accessories');
  await asset('accessories-bonnet').click();

  // Opaque pixels isolate the exposed back, the body over the back, the front, and the bonnet.
  const samples = [[304, 500], [410, 250], [320, 190], [410, 140]];
  const colors = [[144, 160, 141, 255], [113, 55, 39, 255], [144, 160, 141, 255], [172, 40, 24, 255]];
  await page.waitForFunction(({ samples, colors }) => {
    const ctx = document.querySelector('#character').getContext('2d');
    return samples.every(([x, y], i) => ctx.getImageData(x, y, 1, 1).data.every((c, j) => c === colors[i][j]));
  }, { samples, colors });
  await tab('hair');
  await page.getByRole('button', { name: 'Custom Hair 16 color' }).click();
  const hairPicker = page.getByRole('dialog', { name: 'Custom Hair 16 color' });
  await hairPicker.getByLabel('Hex color').fill('#336699');
  await rgbAt('#colorPreview', ...samples[0], [51, 102, 153, 255]);
  await hairPicker.getByRole('button', { name: 'Apply color' }).click();
  const customHair = [51, 102, 153, 255];
  await rgbAt('#character', ...samples[0], customHair);
  await rgbAt('#character', ...samples[2], customHair);
  assert.deepEqual(await pixel(...samples[1]), colors[1]);
  assert.deepEqual(await pixel(...samples[3]), colors[3]);
  await openExport.click();
  await page.getByText('828 × 1296 px', { exact: true }).waitFor();
  await rgbAt('#exportPreview', ...samples[0], customHair);
  const pngEvent = page.waitForEvent('download');
  await page.locator('[data-action="export"]').click();
  const png = await pngEvent;
  const b64 = (await readFile(await png.path())).toString('base64');
  const exported = await page.evaluate(async ({ b64, samples }) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    return samples.map(([x, y]) => [...ctx.getImageData(x, y, 1, 1).data]);
  }, { b64, samples });
  assert.deepEqual(exported, [customHair, colors[1], customHair, colors[3]]);
  await page.keyboard.press('Escape');

  const bottomId = (bottom, n) => `clothes-bottoms-bottom${bottom}-p${n}-bottom${bottom}`;
  for (const [bottom, from, to] of [[4, 1, 5], [5, 5, 6]]) {
    await tab('clothing');
    await page.locator('[data-filter="bottoms"]').click();
    await asset(bottomId(bottom, from)).click();
    await pose(to);
    assert.equal((await savedState()).bottoms, bottomId(bottom, to));
    await tab('clothing');
    assert.equal(await asset(bottomId(bottom, to)).getAttribute('aria-pressed'), 'true');
  }
  // Exercise the two outfit paths and all skin tones with a repeatable shuffle sequence.
  const shuffled = await page.evaluate(() => {
    const random = Math.random;
    let seed = 42;
    Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
    try {
      return Array.from({ length: 30 }, () => {
        document.querySelector('[data-action=random]').click();
        return JSON.parse(sessionStorage.peepol);
      });
    } finally {
      Math.random = random;
    }
  });
  assert.equal(new Set(shuffled.map((s) => s.body)).size, 3);
  assert(new Set(shuffled.map((s) => s.hair)).size > 1);
  assert(new Set(shuffled.map((s) => s.face)).size > 1);
  assert(shuffled.some((s) => s['full body']) && shuffled.some((s) => s.tops));
  for (const s of shuffled) {
    assert(s.body.includes('-p6-'));
    assert(s['full body'] ? !s.tops && !s.bottoms : s.tops && s.bottoms);
    const outfit = [s['full body'], s.tops, s.bottoms].filter(Boolean);
    assert(outfit.every((id) => id.includes('-p6-')));
    assert(s.accessories.length <= 1 && s.accessories.every((id) => !/bracelet|arm-crystal/.test(id)));
    assert(Object.keys(s.colors).every((key) => [s.hair, ...outfit].some((id) => id.endsWith(`-${key}`))));
    assert(!s.colors.top3, 'Shuffle recolored the school uniform');
  }
  assert(shuffled.some((s) => Object.keys(s.colors).length > 1));
  await page.locator('[data-action=undo]').click();
  assert.deepEqual(await savedState(), shuffled.at(-2));
  assert.deepEqual(errors, []);
  console.log(
    'PASS: responsive routes, navigation, loading fallbacks, independent poses and tones, eyes, outfit and accessory fit, recoloring and reset, compatible shuffle, saved colors, PNG/WebP, layered hair and ZIP, illustrated backdrops, and lazy gallery.'
  );
} finally {
  await browser.close();
}
