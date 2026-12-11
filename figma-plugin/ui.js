globalThis.peepolPlugin = JSON.parse(document.querySelector('#peepol-assets').textContent);
document.querySelector('#peepol-assets').remove();

globalThis.peepolPlugin.insert = async (canvas) => {
  const png = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!png) throw Error('Could not render PNG');
  const bytes = new Uint8Array(await png.arrayBuffer());
  return new Promise((resolve, reject) => {
    const id = crypto.randomUUID?.() ?? Math.random().toString(36);
    const stop = () => {
      clearTimeout(timer);
      window.removeEventListener('message', receive);
    };
    const receive = (event) => {
      const message = event.data?.pluginMessage;
      if (event.source !== parent || message?.type !== 'insert-result' || message.id !== id) return;
      stop();
      message.ok ? resolve() : reject(Error('Figma could not insert the PNG'));
    };
    const timer = setTimeout(() => {
      stop();
      reject(Error('Figma did not respond'));
    }, 10000);
    window.addEventListener('message', receive);
    try {
      parent.postMessage({ pluginMessage: { type: 'insert-png', id, bytes } }, '*');
    } catch (error) {
      stop();
      reject(error);
    }
  });
};
