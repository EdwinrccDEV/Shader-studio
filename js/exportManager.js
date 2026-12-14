'use strict';
// Shader Studio — exportar PNG, WebP animado y ZIP.

// 10. Exportar
function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function baseName() {
  const label = (state.shaderLabel || 'shader').replace(/\.[a-z]+$/i, '').replace(/[^\w\-]+/g, '-');
  return label.toLowerCase();
}

async function exportPng() {
  const status = $('expStatus');
  try {
    status.className = 'status busy';
    status.textContent = 'Generando PNG…';
    const px = grabFrame(state.time);
    const c = document.createElement('canvas');
    c.width = state.W;
    c.height = state.H;
    const ctx = c.getContext('2d');
    ctx.putImageData(new ImageData(new Uint8ClampedArray(px.buffer), state.W, state.H), 0, 0);
    const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
    if (!blob) throw new Error('El navegador no pudo generar el PNG.');
    const t = Math.round(state.time * 100) / 100;
    download(blob, baseName() + '-t' + t.toFixed(2) + '.png');
    status.className = 'status ok';
    status.textContent = 'PNG listo — ' + state.W + '×' + state.H + ' · ' + (blob.size / 1024).toFixed(1) + ' KB';
  } catch (err) {
    status.className = 'status err';
    status.textContent = 'Error al exportar PNG: ' + (err && err.message ? err.message : err);
  }
}

let webpPromise = null;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('No se pudo cargar ' + src));
    document.head.appendChild(s);
  });
}

function loadWebP() {
  if (!webpPromise) {
    webpPromise = (async () => {
      await loadScript('lib/webp-wasm-binary.js');
      await loadScript('lib/webp-wasm.js');
      if (typeof window.__WebPModule !== 'function') throw new Error('Codificador WebP no disponible.');
      const b64 = window.__WEBP_WASM_BASE64 || '';
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return await window.__WebPModule({ wasmBinary: bytes });
    })().catch((err) => {
      webpPromise = null;
      throw err;
    });
  }
  return webpPromise;
}

/* WebP animado cuadro por cuadro. */

function writeU24(arr, off, value) {
  arr[off] = value & 0xff;
  arr[off + 1] = (value >> 8) & 0xff;
  arr[off + 2] = (value >> 16) & 0xff;
}

/** ¿Tiene chunk ALPH? */
function frameHasAlpha(frame) {
  const dv = new DataView(frame.buffer, frame.byteOffset, frame.byteLength);
  let p = 16;
  while (p + 8 <= frame.length) {
    if (frame[p] === 0x41 && frame[p + 1] === 0x4c && frame[p + 2] === 0x50 && frame[p + 3] === 0x48) return true;
    const size = dv.getUint32(p + 4, true);
    p += 8 + size + (size & 1);
  }
  return false;
}

/** Envuelve un WebP suelto en un bloque ANMF. */
function packAnmf(bytes, W, H, durationMs) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const still = [];
  let p = 12;
  while (p + 8 <= bytes.length) {
    const size = dv.getUint32(p + 4, true);
    const id = String.fromCharCode(bytes[p], bytes[p + 1], bytes[p + 2], bytes[p + 3]);
    if (id === 'ALPH' || id === 'VP8 ' || id === 'VP8L') {
      still.push(bytes.slice(p, Math.min(bytes.length, p + 8 + size + (size & 1))));
    }
    p += 8 + size + (size & 1);
  }
  if (!still.length) throw new Error('libwebp no pudo codificar un cuadro.');

  // sin recorte
  const data = new Uint8Array(still.reduce((n, c) => n + c.length, 0));
  let off = 0;
  for (const c of still) { data.set(c, off); off += c.length; }
  const frame = new Uint8Array(16 + data.length);
  writeU24(frame, 0, 0);      // x
  writeU24(frame, 3, 0);      // y
  writeU24(frame, 6, W - 1);  // ancho - 1
  writeU24(frame, 9, H - 1);  // alto - 1
  writeU24(frame, 12, durationMs);
  frame[15] = 0x03;           // sin mezcla + borrar al terminar
  frame.set(data, 16);
  return frame;
}

/** Codifica un frame RGBA suelto y lo envuelve en un ANMF. */
function encodeWebpFrame(mod, rgba, W, H, quality, durationMs) {
  // encodeRGBA hace un WebP suelto: 2,4× más rápido que encodeAnimation con 1 cuadro.
  const bytes = mod.encodeRGBA(rgba, W, H, quality);
  if (!bytes || !bytes.length) throw new Error('libwebp no pudo codificar un cuadro.');
  return packAnmf(bytes, W, H, durationMs);
}

/* Pool de Workers: un wasm por núcleo, un cuadro por mensaje. */

const WEBP_POOL_MAX = 6;
let webpPool = null;

/** La mitad de los núcleos (máx. 6): la otra mitad queda para el resto del sistema. */
function webpPoolSize() {
  const cores = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 2;
  const half = Math.max(2, Math.floor(cores / 2));
  return Math.max(1, Math.min(WEBP_POOL_MAX, half, cores - 1));
}

/** URL del Worker. Desde file:// se arma un Blob con libwebp adentro. */
let webpWorkerUrlPromise = null;

function webpWorkerUrl() {
  if (!webpWorkerUrlPromise) {
    webpWorkerUrlPromise = (async () => {
      if (typeof location === 'undefined' || location.protocol !== 'file:') return 'js/webpWorker.js';
      // file:// no deja cargar un Worker desde otro archivo: se arma con un Blob
      try {
        await loadWebP();
      } catch (err) {
        return null;
      }
      const glue = window.__WebPModule;
      const b64 = window.__WEBP_WASM_BASE64 || '';
      if (typeof glue !== 'function' || !b64) return null;
      const src = [
        "'use strict';",
        'self.window = self;',
        "var _scriptDir = '';", // el glue de libwebp lo espera en el ámbito externo
        'const GLUE = ' + JSON.stringify(String(glue)) + ';',
        'const B64 = ' + JSON.stringify(b64) + ';',
        'let modPromise = null;',
        'function loadModule() {',
        '  if (!modPromise) modPromise = (async () => {',
        '    const bin = atob(B64);',
        '    const bytes = new Uint8Array(bin.length);',
        '    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);',
        '    const mod = new Function("return (" + GLUE + ")")();',
        '    return await mod({ wasmBinary: bytes });',
        '  })().catch((err) => { modPromise = null; throw err; });',
        '  return modPromise;',
        '}',
        'self.onmessage = async (e) => {',
        '  const msg = e.data;',
        '  try {',
        '    const mod = await loadModule();',
        '    const still = mod.encodeRGBA(new Uint8Array(msg.buf), msg.W, msg.H, msg.quality);',
        '    if (!still || !still.length) throw new Error("libwebp no pudo codificar un cuadro.");',
        '    const out = new Uint8Array(still);',
        '    self.postMessage({ id: msg.id, still: out, buf: msg.buf }, [out.buffer, msg.buf]);',
        '  } catch (err) {',
        '    self.postMessage({ id: msg.id, error: err && err.message ? err.message : String(err) });',
        '  }',
        '};'
      ].join('\n');
      return URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    })().catch(() => null);
  }
  return webpWorkerUrlPromise;
}

async function createWebpPool() {
  const size = webpPoolSize();
  if (size < 2 || typeof Worker === 'undefined') return null;
  const url = await webpWorkerUrl();
  if (!url) return null;

  const pool = { size: size, workers: [], waiters: new Map(), next: 0, dead: false, free: [] };
  const stop = () => {
    if (pool.dead) return;
    pool.dead = true;
    for (const w of pool.workers) w.terminate();
    pool.workers.length = 0;
    for (const p of pool.waiters.values()) p.reject(new Error('El codificador WebP en paralelo se detuvo.'));
    pool.waiters.clear();
  };
  pool.stop = stop;

  try {
    for (let i = 0; i < size; i++) {
      const w = new Worker(url);
      w.onmessage = (e) => {
        const p = pool.waiters.get(e.data.id);
        if (!p) return;
        pool.waiters.delete(e.data.id);
        if (e.data.error) p.reject(new Error(e.data.error));
        else p.resolve({ still: e.data.still, buf: e.data.buf });
      };
      w.onerror = () => stop();
      pool.workers.push(w);
    }
  } catch (err) {
    stop();
    return null;
  }

  // prueba: cada worker codifica un cuadro chico antes de confiar en él
  const probes = pool.workers.map(() => poolSend(pool, new Uint8Array(16 * 16 * 4).fill(128), 16, 16, 75));
  const timeout = new Promise((resolve, reject) => {
    setTimeout(() => reject(new Error('sin respuesta del worker')), 5000);
  });
  return Promise.race([Promise.all(probes), timeout]).then(
    () => pool,
    () => { stop(); return null; }
  );
}

/** Devuelve el pool listo, o null si no hay Workers (se usa el camino serial). */
async function ensureWebpPool() {
  if (webpPool && !webpPool.dead && webpPool.workers.length) return webpPool;
  webpPool = await createWebpPool();
  return webpPool;
}

/** Buffer RGBA para el próximo cuadro: reusa uno que volvió de un worker. */
function poolRgba(pool, W, H) {
  const size = W * H * 4;
  while (pool.free.length) {
    const b = pool.free.pop();
    if (b.byteLength === size) return new Uint8Array(b);
  }
  return new Uint8Array(size);
}

/** Manda un cuadro a un worker libre y devuelve el WebP suelto y su buffer. */
function poolSend(pool, rgba, W, H, quality) {
  return new Promise((resolve, reject) => {
    if (pool.dead || !pool.workers.length) {
      reject(new Error('El codificador WebP en paralelo no está disponible.'));
      return;
    }
    const w = pool.workers[pool.next % pool.workers.length];
    const id = pool.next++;
    const full = rgba.byteOffset === 0 && rgba.byteLength === rgba.buffer.byteLength;
    const buf = full ? rgba.buffer : rgba.buffer.slice(rgba.byteOffset, rgba.byteOffset + rgba.byteLength);
    pool.waiters.set(id, { resolve: resolve, reject: reject });
    try {
      w.postMessage({ id: id, buf: buf, W: W, H: H, quality: Math.round(quality) }, [buf]);
    } catch (err) {
      pool.waiters.delete(id);
      reject(err);
    }
  });
}

/** Un cuadro codificado en un worker, ya envuelto en ANMF. */
async function poolEncodeFrame(pool, rgba, W, H, quality, durationMs) {
  const res = await poolSend(pool, rgba, W, H, quality);
  // guarda el RGBA que volvió para el cuadro siguiente: menos RAM y menos pausas
  if (res.buf && res.buf.byteLength === W * H * 4 && pool.free.length < pool.size * 2) {
    pool.free.push(res.buf);
  }
  return packAnmf(new Uint8Array(res.still), W, H, durationMs);
}

/** Contenedor WebP animado. */
function webpAnimMuxer(W, H) {
  const parts = [];
  let alpha = false;
  let total = 12 + 18 + 14; // RIFF + VP8X + ANIM

  return {
    get frames() { return parts.length; },

    addFrame(frame) {
      if (!alpha && frameHasAlpha(frame)) alpha = true;
      const pad = frame.length & 1;
      const chunk = new Uint8Array(8 + frame.length + pad);
      chunk.set([0x41, 0x4e, 0x4d, 0x46], 0); // ANMF
      new DataView(chunk.buffer).setUint32(4, frame.length + pad, true);
      chunk.set(frame, 8);
      parts.push(chunk);
      total += chunk.length;
    },

    finish() {
      if (!parts.length) return null;
      const vp8x = new Uint8Array(18);
      vp8x.set([0x56, 0x50, 0x38, 0x58], 0); // VP8X
      new DataView(vp8x.buffer).setUint32(4, 10, true);
      vp8x[8] = 0x02 | (alpha ? 0x10 : 0); // animación (+ alfa si algún cuadro lo tiene)
      writeU24(vp8x, 12, W - 1);
      writeU24(vp8x, 15, H - 1);

      const anim = new Uint8Array(14);
      anim.set([0x41, 0x4e, 0x49, 0x4d], 0); // ANIM
      new DataView(anim.buffer).setUint32(4, 6, true);
      // sin fondo, loop infinito

      const head = new Uint8Array(12);
      head.set([0x52, 0x49, 0x46, 0x46], 0); // RIFF
      new DataView(head.buffer).setUint32(4, total - 8, true);
      head.set([0x57, 0x45, 0x42, 0x50], 8); // WEBP

      return new Blob([head, vp8x, anim].concat(parts), { type: 'image/webp' });
    }
  };
}

/* ZIP (store). */
const CRC32_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC32_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Nombre de archivo seguro. */
function fileSlug(name) {
  return String(name || '').trim().replace(/[^\w\-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'animacion';
}

/** Arma el ZIP. */
function makeZip(files) {
  const enc = new TextEncoder();
  const now = new Date();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const parts = [];
  const central = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name);
    const size = f.bytes.length;
    const sum = crc32(f.bytes);

    const head = new Uint8Array(30 + name.length);
    const hv = new DataView(head.buffer);
    hv.setUint32(0, 0x04034b50, true);
    hv.setUint16(4, 20, true);
    hv.setUint16(6, 0x0800, true); // nombres en UTF-8
    hv.setUint16(8, 0, true);      // sin compresión
    hv.setUint16(10, dosTime, true);
    hv.setUint16(12, dosDate, true);
    hv.setUint32(14, sum, true);
    hv.setUint32(18, size, true);
    hv.setUint32(22, size, true);
    hv.setUint16(26, name.length, true);
    hv.setUint16(28, 0, true);
    head.set(name, 30);
    parts.push(head, f.bytes);

    const dir = new Uint8Array(46 + name.length);
    const dv = new DataView(dir.buffer);
    dv.setUint32(0, 0x02014b50, true);
    dv.setUint16(4, 20, true);
    dv.setUint16(6, 20, true);
    dv.setUint16(8, 0x0800, true);
    dv.setUint16(10, 0, true);
    dv.setUint16(12, dosTime, true);
    dv.setUint16(14, dosDate, true);
    dv.setUint32(16, sum, true);
    dv.setUint32(20, size, true);
    dv.setUint32(24, size, true);
    dv.setUint16(28, name.length, true);
    dv.setUint32(42, offset, true);
    dir.set(name, 46);
    central.push(dir);
    offset += head.length + size;
  }
  const centralSize = central.reduce((n, c) => n + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  return new Blob(parts.concat(central, [end]), { type: 'application/zip' });
}

/** Pantalla de carga: tapa la UI y muestra solo el progreso. */
function expScreenOpen(title) {
  const scr = $('expScreen');
  if (!scr) return;
  $('expScreenTitle').textContent = title;
  $('expScreenBar').style.width = '0%';
  $('expScreenText').textContent = '';
  scr.hidden = false;
  document.body.classList.add('exp-busy');
}

/** Progreso en el panel de exportar y, si está abierta, en la pantalla de carga. */
function expProgress(text, pct) {
  $('progress').style.width = pct;
  $('expStatus').textContent = text;
  const scr = $('expScreen');
  if (!scr || scr.hidden) return;
  $('expScreenBar').style.width = pct;
  $('expScreenText').textContent = text;
}

function expScreenClose() {
  const scr = $('expScreen');
  if (scr) scr.hidden = true;
  document.body.classList.remove('exp-busy');
}

/** Calidad WebP fija. */
const WEBP_QUALITY = 90;

async function exportWebp() {
  const status = $('expStatus');
  const bar = $('progress');
  const btn = $('exportWebp');
  if (state.exporting) return;
  const anim = sheetAnimInfo();
  if (!state.hasTime && !anim) {
    status.className = 'status err';
    status.textContent = 'Shader estático y sin spritesheet: exportá PNG.';
    return;
  }

  const fps = expFps();
  const count = expFrames();
  const dur = count / fps;
  const prevSheetFrame = anim ? state.sheet.frame : 0;
  const quality = WEBP_QUALITY;
  let pool = null;
  const t0 = performance.now();

  state.exporting = true;
  setPlaying(false); // exportar frena la hoja y el timeline a la vez
  btn.disabled = true;
  $('exportPng').disabled = true;
  bar.style.width = '0%';
  expScreenOpen('Exportando WebP animado…');

  try {
    status.className = 'status busy';
    expProgress('Preparando el codificador WebP…', '0%');
    pool = await ensureWebpPool();
    let mod = null;
    if (!pool) {
      // sin Workers (por ejemplo desde file://): camino de siempre, un núcleo
      expProgress('Preparando el codificador WebP (libwebp en WebAssembly)…', '0%');
      mod = await loadWebP();
    }

    const mux = webpAnimMuxer(state.W, state.H);
    const frameMs = Math.max(1, Math.round(1000 / fps));
    // cuadros en curso: se codifican en paralelo y se agregan en orden
    const pending = [];
    const ahead = pool ? pool.size * 2 : 0;
    expProgress('Renderizando 0/' + count + ' cuadros…', '0%');
    for (let i = 0; i < count; i++) {
      const t = (i / fps) * state.speed;
      if (anim) {
        // recorte de cada animación
        const f = sheetFrameAt(i, fps, anim);
        if (state.sheet.frame !== f) {
          state.sheet.frame = f;
          applySheetFrame();
        }
      }
      const rgba = pool
        ? readPixelsFlipped(t, poolRgba(pool, state.W, state.H))
        : grabFrame(t);
      if (pool) {
        pending.push(poolEncodeFrame(pool, rgba, state.W, state.H, quality, frameMs));
        if (pending.length >= ahead) mux.addFrame(await pending.shift());
      } else {
        mux.addFrame(encodeWebpFrame(mod, rgba, state.W, state.H, quality, frameMs));
      }
      if (i % 3 === 0 || i === count - 1) {
        expProgress('Renderizando ' + (i + 1) + '/' + count + ' cuadros… · ' +
          ((performance.now() - t0) / 1000).toFixed(1) + ' s' +
          (pool ? ' · ' + pool.size + ' hilos' : ''), ((i + 1) / count) * 90 + '%');
        await new Promise((r) => setTimeout(r, 0));
      }
    }
    while (pending.length) mux.addFrame(await pending.shift());

    expProgress('Armando el WebP animado…', '95%');
    await new Promise((r) => setTimeout(r, 0));
    const blob = mux.finish();
    if (!blob) {
      throw new Error('libwebp no pudo codificar ' + count + ' cuadros de ' + state.W + '×' + state.H + '.');
    }

    bar.style.width = '100%';
    const slug = anim
      ? String(anim.name).trim().replace(/[^\w\-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase()
      : '';
    download(blob, (anim ? (slug || 'animacion') : baseName()) + '-' + count + 'f-' + fps + 'fps.webp');
    status.className = 'status ok';
    const secs = ((performance.now() - t0) / 1000).toFixed(1);
    const hilos = pool ? pool.size + ' hilos' : '1 hilo';
    status.textContent = anim
      ? 'Animación "' + anim.name + '" lista — ' + count + ' cuadros · ' + fps + ' fps · ' +
        dur.toFixed(2) + ' s · ' + state.W + '×' + state.H + ' · ' + (blob.size / 1024).toFixed(1) + ' KB · ' +
        'exportado en ' + secs + ' s · ' + hilos
      : 'WebP animado listo — ' + count + ' cuadros · ' + fps + ' fps · ' +
        dur.toFixed(1) + ' s · ' + state.W + '×' + state.H + ' · ' + (blob.size / 1024).toFixed(1) + ' KB · ' +
        'exportado en ' + secs + ' s · ' + hilos;
  } catch (err) {
    bar.style.width = '0%';
    status.className = 'status err';
    status.textContent = 'Error al exportar WebP: ' + (err && err.message ? err.message : err);
  } finally {
    expScreenClose();
    // vuelve el cuadro que veía el usuario
    if (anim && state.sheet) {
      state.sheet.frame = prevSheetFrame;
      applySheetFrame();
      syncSheetUI();
    }
    state.exporting = false;
    $('exportPng').disabled = false;
    updateExportInfo();
    requestRender();
  }
}

/** ZIP con un WebP por animación. */
async function exportSheetZip() {
  const status = $('expStatus');
  const bar = $('progress');
  const s = state.sheet;
  if (state.exporting || !s) return;

  const fps = expFps();
  const quality = WEBP_QUALITY;
  let pool = null;
  const t0 = performance.now();
  const prevAnim = s.anim;
  const prevFrame = s.frame;
  const prevExpFps = $('expFps').value;
  const prevExpFrames = $('expFrames').value;
  const files = [];
  const used = new Set();
  const total = s.anims.length;
  const frameMs = Math.round(1000 / fps);

  state.exporting = true;
  setPlaying(false); // exportar frena la hoja y el timeline a la vez
  $('exportPng').disabled = true;
  $('exportWebp').disabled = true;
  $('exportZip').disabled = true;
  bar.style.width = '0%';
  expScreenOpen('Exportando ' + total + ' animaciones…');

  try {
    status.className = 'status busy';
    expProgress('Preparando el codificador WebP…', '0%');
    pool = await ensureWebpPool();
    let mod = null;
    if (!pool) mod = await loadWebP();

    for (let a = 0; a < total; a++) {
      setSheetAnim(a); // el lienzo toma el cuadro más grande de esta animación
      const anim = sheetAnimInfo();
      const count = Math.max(1, Math.round(anim.dur * fps));
      const mux = webpAnimMuxer(state.W, state.H);
      const pending = [];
      const ahead = pool ? pool.size * 2 : 0;
      for (let i = 0; i < count; i++) {
        const t = (i / fps) * state.speed;
        const f = sheetFrameAt(i, fps, anim);
        if (state.sheet.frame !== f) {
          state.sheet.frame = f;
          applySheetFrame();
        }
        const rgba = pool
          ? readPixelsFlipped(t, poolRgba(pool, state.W, state.H))
          : grabFrame(t);
        if (pool) {
          pending.push(poolEncodeFrame(pool, rgba, state.W, state.H, quality, frameMs));
          if (pending.length >= ahead) mux.addFrame(await pending.shift());
        } else {
          mux.addFrame(encodeWebpFrame(mod, rgba, state.W, state.H, quality, frameMs));
        }
        if (i % 3 === 0 || i === count - 1) {
          expProgress('Animación ' + (a + 1) + '/' + total + ' · ' + anim.name +
            ' · cuadro ' + (i + 1) + '/' + count + ' · ' +
            ((performance.now() - t0) / 1000).toFixed(1) + ' s',
            (((a + (i + 1) / count) / total) * 90).toFixed(1) + '%');
          await new Promise((r) => setTimeout(r, 0));
        }
      }
      while (pending.length) mux.addFrame(await pending.shift());
      const blob = mux.finish();
      if (!blob) {
        throw new Error('libwebp no pudo codificar "' + anim.name + '".');
      }
      const base = fileSlug(anim.name);
      let name = base;
      for (let n = 2; used.has(name); n++) name = base + '-' + n;
      used.add(name);
      files.push({ name: name + '.webp', bytes: new Uint8Array(await blob.arrayBuffer()) });
      await new Promise((r) => setTimeout(r, 0));
    }

    expProgress('Armando el ZIP con ' + files.length + ' animaciones…', '95%');
    await new Promise((r) => setTimeout(r, 20));
    const zip = makeZip(files);
    const zipName = fileSlug(String(s.name || 'spritesheet').replace(/\.xml$/i, '')) + '-animaciones.zip';
    bar.style.width = '100%';
    download(zip, zipName);
    status.className = 'status ok';
    status.textContent = files.length + ' animaciones en ' + zipName + ' · ' + fps + ' fps · ' +
      (zip.size / 1024).toFixed(0) + ' KB · exportado en ' +
      ((performance.now() - t0) / 1000).toFixed(1) + ' s · ' + (pool ? pool.size + ' hilos' : '1 hilo');
  } catch (err) {
    bar.style.width = '0%';
    status.className = 'status err';
    status.textContent = 'Error al exportar el ZIP: ' + (err && err.message ? err.message : err);
  } finally {
    expScreenClose();
    // vuelve animación y cuadro
    if (state.sheet) {
      setSheetAnim(prevAnim);
      setSheetFrame(prevFrame);
    }
    // devuelve los valores del usuario
    $('expFps').value = prevExpFps;
    $('expFrames').value = prevExpFrames;
    state.exporting = false;
    $('exportPng').disabled = false;
    $('exportWebp').disabled = false;
    updateExportInfo();
    requestRender();
  }
}
