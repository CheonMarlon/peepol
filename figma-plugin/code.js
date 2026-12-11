figma.showUI(__html__, { width: 420, height: 720 });

figma.ui.onmessage = (message) => {
  if (message?.type !== 'insert-png' || typeof message.id !== 'string') return;
  const { id, bytes } = message;
  let node;
  try {
    if (!(bytes instanceof Uint8Array) || bytes.length < 24 || bytes.length > 8 * 1024 * 1024) {
      throw Error('Invalid PNG payload');
    }
    const { hash } = figma.createImage(bytes);
    node = figma.createRectangle();
    node.name = 'Peepol · Paper doll';
    node.resize(828, 1296);
    node.fills = [{ type: 'IMAGE', imageHash: hash, scaleMode: 'FIT' }];
    const { x, y } = figma.viewport.center;
    node.x = x - node.width / 2;
    node.y = y - node.height / 2;
    figma.currentPage.selection = [node];
  } catch {
    node?.remove();
    figma.ui.postMessage({ type: 'insert-result', id, ok: false });
    return;
  }
  figma.ui.postMessage({ type: 'insert-result', id, ok: true });
};
