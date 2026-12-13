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

/** Codifica un frame RGBA para el ANMF. */
async function encodeWebpFrame(mod, rgba, W, H, quality, durationMs) {
  const vec = new mod.VectorWebPAnimationFrame();
  const conf = { lossless: 0, quality: quality };
  let bytes;
  try {
    vec.resize(1, { duration: 40, data: new Uint8Array(4), config: conf, has_config: true });
    vec.set(0, { duration: 40, data: rgba, config: conf, has_config: true });
    bytes = await mod.encodeAnimation(W, H, true, vec);
  } finally {
    try { vec.delete(); } catch (e) { /* noop */ }
  }
  if (!bytes || !bytes.length) throw new Error('libwebp no pudo codificar un cuadro.');

  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const still = [];
  let p = 12;
  while (p + 8 <= bytes.length) {
    const size = dv.getUint32(p + 4, true);
    const id = String.fromCharCode(bytes[p], bytes[p + 1], bytes[p + 2], bytes[p + 3]);
    if (id === 'ANMF') {
      if (size < 17 || p + 8 + size > bytes.length) break;
      // cabecera del frame
      const frame = bytes.slice(p + 8, p + 8 + size);
      writeU24(frame, 12, durationMs);
      // borrar el frame anterior
      frame[15] = 0x03;
      return frame;
    }
    // WebP suelto: unir chunks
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

/** Contenedor WebP animado. */
function webpAnimMuxer(W, H) {
  const parts = [];
  let alpha = false;
  let total = 12 + 18 + 14; // RIFF + VP8X + ANIM

  return {
    get frames() { return parts.length; },

    async add(mod, rgba, durationMs, quality) {
      const frame = await encodeWebpFrame(mod, rgba, W, H, quality, Math.max(1, Math.round(durationMs)));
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

  state.exporting = true;
  setPlaying(false); // exportar frena la hoja y el timeline a la vez
  btn.disabled = true;
  $('exportPng').disabled = true;
  bar.style.width = '0%';

  try {
    status.className = 'status busy';
    status.textContent = 'Preparando el codificador WebP (libwebp en WebAssembly)…';
    const mod = await loadWebP();

    // un frame a la vez: la memoria no depende del total
    const mux = webpAnimMuxer(state.W, state.H);
    status.textContent = 'Renderizando 0/' + count + ' cuadros…';
    const frameMs = 1000 / fps;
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
      await mux.add(mod, grabFrame(t), frameMs, quality);
      if (i % 3 === 0 || i === count - 1) {
        bar.style.width = ((i + 1) / count) * 90 + '%';
        status.textContent = 'Renderizando ' + (i + 1) + '/' + count + ' cuadros…';
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    status.textContent = 'Armando el WebP animado…';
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
    status.textContent = anim
      ? 'Animación "' + anim.name + '" lista — ' + count + ' cuadros · ' + fps + ' fps · ' +
        dur.toFixed(2) + ' s · ' + state.W + '×' + state.H + ' · ' + (blob.size / 1024).toFixed(1) + ' KB'
      : 'WebP animado listo — ' + count + ' cuadros · ' + fps + ' fps · ' +
        dur.toFixed(1) + ' s · ' + state.W + '×' + state.H + ' · ' + (blob.size / 1024).toFixed(1) + ' KB';
  } catch (err) {
    bar.style.width = '0%';
    status.className = 'status err';
    status.textContent = 'Error al exportar WebP: ' + (err && err.message ? err.message : err);
  } finally {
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

  try {
    status.className = 'status busy';
    status.textContent = 'Preparando el codificador WebP…';
    const mod = await loadWebP();

    for (let a = 0; a < total; a++) {
      setSheetAnim(a); // el lienzo toma el cuadro más grande de esta animación
      const anim = sheetAnimInfo();
      const count = Math.max(1, Math.round(anim.dur * fps));
      const mux = webpAnimMuxer(state.W, state.H);
      for (let i = 0; i < count; i++) {
        const t = (i / fps) * state.speed;
        const f = sheetFrameAt(i, fps, anim);
        if (state.sheet.frame !== f) {
          state.sheet.frame = f;
          applySheetFrame();
        }
        await mux.add(mod, grabFrame(t), frameMs, quality);
        if (i % 3 === 0 || i === count - 1) {
          bar.style.width = (((a + (i + 1) / count) / total) * 90).toFixed(1) + '%';
          status.textContent = 'Animación ' + (a + 1) + '/' + total + ' · ' + anim.name +
            ' · cuadro ' + (i + 1) + '/' + count;
          await new Promise((r) => setTimeout(r, 0));
        }
      }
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

    status.textContent = 'Armando el ZIP con ' + files.length + ' animaciones…';
    await new Promise((r) => setTimeout(r, 20));
    const zip = makeZip(files);
    const zipName = fileSlug(String(s.name || 'spritesheet').replace(/\.xml$/i, '')) + '-animaciones.zip';
    bar.style.width = '100%';
    download(zip, zipName);
    status.className = 'status ok';
    status.textContent = files.length + ' animaciones en ' + zipName + ' · ' + fps + ' fps · ' +
      (zip.size / 1024).toFixed(0) + ' KB';
  } catch (err) {
    bar.style.width = '0%';
    status.className = 'status err';
    status.textContent = 'Error al exportar el ZIP: ' + (err && err.message ? err.message : err);
  } finally {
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
