const head = { 3: [-27, -2], 5: [-5, 394] };
const arm = new Set(['accessories-bracelet', 'accessories-arm-crystal', 'accessories-goth-bracelet']);

export function clothingVariant(assets, asset, pose) {
  const id = asset.id.replace(/-p\d+-/, `-p${pose}-`);
  return assets.find((a) => a.id === id && a.pose === pose);
}

export function layerOffset(asset, pose) {
  if (asset.category === 'accessories' && arm.has(asset.id)) {
    // Both arms are painted into one layer, fitted to Pose 1's arm angles.
    return pose === 1 ? [0, 0] : null;
  }
  if (pose === 3 && ['accessories-choker', 'accessories-scarf', 'accessories-necklace'].includes(asset.id))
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
  'classic-makeup': [[364, 181, 26, 40], [421, 182, 27, 40]],
  'light-makeup': [[357, 186, 32, 35], [421, 187, 32, 35]],
  'goth-makeup': [[360, 182, 28, 42], [421, 183, 29, 40]],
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

const facePalettes = new Map();
export function faceInk(asset, image, mode) {
  if (mode === 'original') return image;
  const key = `${asset.id}/${mode}`;
  if (facePalettes.has(key)) return facePalettes.get(key);
  const deep = mode === 'deep';
  const rects = deep ? [[300, 65, 225, 225]] : eyeRects[asset.id.slice('face-emotion-'.length)];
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
      if (deep) {
        // Shift warm brown ink (#925238) toward the Deep base outline (#331912).
        if (!a || r - g < 28 || g - b < 14 || g - b > 48) continue;
        const mix = Math.min(1, Math.max(0, (205 - r) / 45));
        d[i] = r - (r * 95 / 146) * mix;
        d[i + 1] = g - (g * 57 / 82) * mix;
        d[i + 2] = b - (b * 38 / 56) * mix;
        continue;
      }
      if (!a || r - g < 35 || r - g > 90 || g - b < 12 || g - b > 48) continue;
      const mix = Math.min(0.7, Math.max(0, (205 - r) / 75));
      d[i] = r + (244 - r) * mix;
      d[i + 1] = g + (189 - g) * mix;
      d[i + 2] = b + (150 - b) * mix;
    }
    ctx.putImageData(pixels, x, y);
  }
  facePalettes.set(key, canvas);
  return canvas;
}
