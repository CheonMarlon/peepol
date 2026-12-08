const head = { 3: [-27, -2], 5: [-5, 394] };
const arm = new Set(['accessories-bracelet', 'accessories-arm-crystal']);

export function fitsClothing(asset, pose) {
  return (
    asset.pose === pose &&
    (!asset.id.startsWith('clothes-full-body-cloth1-') || pose === 1 || pose === 5)
  );
}

export function clothingVariant(assets, asset, pose) {
  const id = asset.id.replace(/-p\d+-/, `-p${pose}-`);
  return assets.find((a) => a.id === id && fitsClothing(a, pose));
}

export function layerOffset(asset, pose) {
  if (asset.category === 'clothing' && !fitsClothing(asset, pose)) return null;
  if (asset.category === 'accessories' && arm.has(asset.id)) {
    // Both arms are painted into one layer, fitted to Pose 1's arm angles.
    return pose === 1 ? [0, 0] : null;
  }
  if (pose === 3 && ['accessories-choker', 'accessories-scarf'].includes(asset.id))
    return [-20, -4];
  return ['face', 'hair', 'accessories'].includes(asset.category) ? head[pose] || [0, 0] : [0, 0];
}

export function frameCrop(frame, pose) {
  const y = pose === 5 ? head[5][1] : 0;
  if (frame === 'portrait') return [180, y, 468, 468];
  if (frame === 'half') return [0, y, 828, 700];
  if (frame === 'square') return [0, y, 828, 828];
  return [0, 0, 828, 1296];
}

// Original PNG coordinates, excluding brows, mouth, blush, and falling tears.
const eyeRects = {
  blush: [
    [367, 184, 21, 36],
    [418, 186, 31, 34],
  ],
  cry: [
    [361, 187, 28, 28],
    [420, 188, 29, 29],
  ],
  default: [
    [367, 187, 22, 34],
    [420, 188, 29, 33],
  ],
  frustrated: [
    [367, 186, 20, 35],
    [419, 187, 23, 35],
  ],
  mad: [
    [360, 201, 30, 20],
    [420, 203, 31, 20],
  ],
  sad: [
    [363, 192, 26, 25],
    [420, 194, 28, 24],
  ],
  shock: [
    [372, 172, 19, 31],
    [426, 172, 23, 30],
  ],
  smirk: [
    [367, 181, 22, 40],
    [420, 188, 29, 22],
  ],
};

const lighter = new Map();
export function lighterEyes(asset, image) {
  if (lighter.has(asset.id)) return lighter.get(asset.id);
  const rects = eyeRects[asset.id.slice('face-emotion-'.length)];
  if (!rects) return image;
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  for (const [x, y, w, h] of rects) {
    const pixels = ctx.getImageData(x, y, w, h);
    const d = pixels.data;
    for (let i = 0; i < d.length; i += 4) {
      const [r, g, b, a] = d.subarray(i, i + 4);
      if (!a || r - g < 35 || r - g > 90 || g - b < 12 || g - b > 48) continue;
      const mix = Math.min(0.7, Math.max(0, (205 - r) / 75));
      d[i] = r + (244 - r) * mix;
      d[i + 1] = g + (189 - g) * mix;
      d[i + 2] = b + (150 - b) * mix;
    }
    ctx.putImageData(pixels, x, y);
  }
  lighter.set(asset.id, canvas);
  return canvas;
}
