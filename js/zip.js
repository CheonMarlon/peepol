// Uncompressed ZIP, no external dependency.
export async function zip(items) {
  items = [...items.flatMap((item) => item.backPath ? [item, { path: item.backPath }] : [item]),
    { path: 'ARTWORK-LICENSE.md' }];
  let chunks = [],
    central = [],
    offset = 0;
  const enc = new TextEncoder();
  function crc(b) {
    let c = -1;
    for (let x of b) {
      c ^= x;
      for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
    return (c ^ -1) >>> 0;
  }
  function header(n, fields) {
    let a = new Uint8Array(n),
      v = new DataView(a.buffer);
    for (let [o, x, l] of fields) l === 2 ? v.setUint16(o, x, true) : v.setUint32(o, x, true);
    return a;
  }
  for (let a of items) {
    let name = enc.encode(a.path.replace('assets/original/', '')),
      r = await fetch(a.path);
    if (!r.ok) throw Error('Missing asset');
    let b = new Uint8Array(await r.arrayBuffer()),
      c = crc(b),
      h = header(30, [
        [0, 0x04034b50, 4],
        [4, 20, 2],
        [14, c, 4],
        [18, b.length, 4],
        [22, b.length, 4],
        [26, name.length, 2],
      ]);
    chunks.push(h, name, b);
    central.push(
      header(46, [
        [0, 0x02014b50, 4],
        [4, 20, 2],
        [6, 20, 2],
        [16, c, 4],
        [20, b.length, 4],
        [24, b.length, 4],
        [28, name.length, 2],
        [42, offset, 4],
      ]),
      name
    );
    offset += h.length + name.length + b.length;
  }
  let size = central.reduce((s, b) => s + b.length, 0);
  return new Blob(
    [
      ...chunks,
      ...central,
      header(22, [
        [0, 0x06054b50, 4],
        [8, items.length, 2],
        [10, items.length, 2],
        [12, size, 4],
        [16, offset, 4],
      ]),
    ],
    { type: 'application/zip' }
  );
}
