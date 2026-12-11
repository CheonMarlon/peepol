// Painted fill and shadow ramps sampled from the originals (shared across poses).
// Only fabric and hair ramps are sampled, leaving contrasting trim and ink alone.
const paints = {
  hair1: '8b4e35', hair2: 'ffa587', hair3: '2f211d 342520', hair4: 'f8f3da',
  hair5: 'c44a26', hair6: 'ff7e1c d05600', hair7: '5d2f0e 4f2507', hair8: '951218',
  hair9: '4e3e35 43342b', hair10: 'd4ecfc 8eb6d1', hair11: '356188 153f64',
  hair12: 'fae7b2 d4be83', hair13: '2a3f3f', hair14: 'ca906e ab6e4a',
  hair15: 'b37a70', hair16: '90a08d 657462',
  hair17: '4f373a 341e21', hair18: '7a2b2b 691717',
  top1: '365312 273c0d 4b662b', top2: '2597a9',
  top4: 'df933e b87125', top5: 'c4ca74 a1a53a 898d29', top6: 'fefaf7 dbe9e7',
  top7: 'ecd5ee c69aca', top8: '4a4747 3b3434',
  top9: '64241e 481b0d 371105', top10: '96cabe 70b2a2',
  bottom1: '494949 403f3f 393838', bottom2: 'f5d1ef daaad2 daa5d1',
  bottom3: '534d4d 4b4242', bottom4: 'f1ffe5 c8e2b1 97b778',
  bottom5: '1f81a2 1f6f8a 165a71 0f617c',
  bottom6: '96cabe 70b2a2', bottom7: '7a2b2b 5f1919',
  cloth1: 'd0ebeb a5d2d2', cloth2: 'b8d8cc 9dc6b6',
  cloth3: 'ffe1fb cda9c8', cloth4: '41494e 2e373d 41494e 4b5357',
  cloth5: 'd6e8ff a0badb 97b4d7',
};

export const styleKey = (asset) => asset?.id.split('-').pop();
export const paintKey = (asset) => {
  const key = styleKey(asset);
  return Object.hasOwn(paints, key) ? key : null;
};
export const swatches = (asset) => asset.category === 'hair'
  ? { Espresso: '#3f2b28', Chestnut: '#864834', Honey: '#bf8e52', Plum: '#744665' }
  : { Rose: '#be7777', Sage: '#82965f', Denim: '#597eac', Plum: '#87658f' };
export const originalPaint = (key) => `#${paints[key].slice(0, 6)}`;
export const validColor = (color) => typeof color === 'string' && /^#[\da-f]{6}$/i.test(color);

const rgb = (hex) => hex.match(/../g).map((c) => parseInt(c, 16));
export function toHsl(hex) {
  const [r, g, b] = rgb(hex.slice(1)).map((c) => c / 255);
  const lo = Math.min(r, g, b), hi = Math.max(r, g, b), delta = hi - lo;
  const light = (lo + hi) / 2;
  const hue = !delta ? 0 : hi === r ? (g - b) / delta : hi === g ? 2 + (b - r) / delta : 4 + (r - g) / delta;
  return [(hue * 60 + 360) % 360, delta ? 100 * delta / (1 - Math.abs(2 * light - 1)) : 0, light * 100];
}
export function toHex(hue, saturation, lightness) {
  const l = lightness / 100;
  const a = saturation / 100 * Math.min(l, 1 - l);
  return '#' + [0, 8, 4].map((n) => {
    const k = (n + hue / 30) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
      .toString(16).padStart(2, '0');
  }).join('');
}
const light = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
const ramps = Object.fromEntries(Object.entries(paints).map(([key, paint]) => {
  const stops = paint.split(' ').map(rgb);
  const segments = stops.map((from, i) => {
    const delta = (stops[i + 1] || from).map((c, j) => c - from[j]);
    return [from, delta, delta.reduce((sum, c) => sum + c * c, 0) || 1];
  });
  return [key, { segments, base: light(...stops[0]) }];
}));

const painted = new Map();
export function recolor(image, key, color, bounds) {
  if (!key || !validColor(color)) return image;
  const cached = painted.get(image);
  if (cached?.color === color) return cached.canvas;

  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  const [x, y, right, bottom] = bounds || [0, 0, canvas.width, canvas.height];
  const pixels = ctx.getImageData(x, y, right - x, bottom - y);
  const d = pixels.data;
  const { segments, base } = ramps[key];
  // Leave headroom for shadows/highlights even at the ends of the color picker.
  const target = rgb(color.slice(1)).map((c) => Math.min(244, Math.max(16, c)));
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const r = d[i], g = d[i + 1], b = d[i + 2];
    let distance = 196;
    for (const [[fr, fg, fb], [dr, dg, db], length] of segments) {
      const a = r - fr, c = g - fg, e = b - fb;
      const t = Math.min(1, Math.max(0, (a * dr + c * dg + e * db) / length));
      distance = Math.min(distance, (a - t * dr) ** 2 + (c - t * dg) ** 2 + (e - t * db) ** 2);
    }
    if (distance === 196) continue;
    const mix = Math.min(1, (14 - Math.sqrt(distance)) / 9);
    const shade = light(r, g, b) - base;
    for (let j = 0; j < 3; j++) {
      const c = target[j];
      const shaded = c + shade * (shade < 0 ? c / base : (255 - c) / (255 - base));
      d[i + j] += (shaded - d[i + j]) * mix;
    }
  }
  ctx.putImageData(pixels, x, y);
  painted.delete(image);
  if (painted.size >= 8) painted.delete(painted.keys().next().value);
  painted.set(image, { color, canvas });
  return canvas;
}
