'use strict';
// Worker: codifica un cuadro WebP con libwebp (wasm). Uno por núcleo.

// El glue de libwebp usa `window`; en un Worker ese objeto es `self`.
self.window = self;

let modPromise = null;

function loadModule() {
  if (!modPromise) {
    modPromise = (async () => {
      importScripts('../lib/webp-wasm-binary.js', '../lib/webp-wasm.js');
      const b64 = self.__WEBP_WASM_BASE64 || '';
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return await self.__WebPModule({ wasmBinary: bytes });
    })().catch((err) => {
      modPromise = null;
      throw err;
    });
  }
  return modPromise;
}

self.onmessage = async (e) => {
  const msg = e.data;
  try {
    const mod = await loadModule();
    const still = mod.encodeRGBA(new Uint8Array(msg.buf), msg.W, msg.H, msg.quality);
    if (!still || !still.length) throw new Error('libwebp no pudo codificar un cuadro.');
    const out = new Uint8Array(still); // copia: se transfiere al hilo principal
    // el RGBA vuelve al hilo principal para reusar el mismo buffer
    self.postMessage({ id: msg.id, still: out, buf: msg.buf }, [out.buffer, msg.buf]);
  } catch (err) {
    self.postMessage({ id: msg.id, error: err && err.message ? err.message : String(err) });
  }
};
