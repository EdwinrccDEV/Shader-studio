'use strict';
// Shader Studio — cargar imágenes: PNG, ASTC, WebP y GIF animados, división.

function imageSize(img) {
  return [img.naturalWidth || img.width || 0, img.naturalHeight || img.height || 0];
}

/** Aplica una imagen ya decodificada. */
function useLoadedImage(img, name, bytes) {
  // completa el XML pendiente
  const pending = state.sheetPending;
  if (pending) {
    state.sheetPending = null;
    applySheet(pending.parsed, img, pending.name, name);
    return;
  }
  const size = imageSize(img);
  const iw = size[0];
  const ih = size[1];
  state.image = img;
  clearSheet();
  state.splitSource = { image: img, name: name, bytes: bytes || 0 };
  state.split = null;
  $('splitCount').value = String(guessSplitCount(iw, ih));
  syncSplitUI();
  $('imageInfo').textContent = name + ' — ' + iw + '×' + ih +
    (bytes ? ' · ' + (bytes / 1024).toFixed(0) + ' KB' : '');
  // el lienzo toma el tamaño de la imagen
  if (iw !== state.W || ih !== state.H) {
    state.W = iw;
    state.H = ih;
    $('canvasW').value = String(iw);
    $('canvasH').value = String(ih);
    resizeTargets();
    resetView();
  }
  refreshImageTexture();
  checkShaderAlpha();
  requestRender();
}

/** Carga un .astc. */
function loadAstcImage(file) {
  if (!window.ASTC) {
    $('imageInfo').textContent = 'No se cargó lib/astc.js: no se pueden abrir .astc.';
    return;
  }
  $('imageInfo').textContent = 'Decodificando ' + file.name + '…';
  window.ASTC.canvasFromBlob(file).then((canvas) => {
    useLoadedImage(canvas, file.name, file.size);
  }).catch((err) => {
    $('imageInfo').textContent = 'ASTC: ' + ((err && err.message) || err);
  });
}

async function loadImageFile(file) {
  if (!file) return;
  if (window.ASTC && window.ASTC.isAstcFile(file)) {
    loadAstcImage(file);
    return;
  }
  // iOS puede entregar un type vacío: también se mira la extensión
  if (!/^image\//.test(file.type || '') && !/\.(png|jpe?g|webp|gif)$/i.test(file.name || '')) return;
  let animNote = '';
  // WebP o GIF animado: cada cuadro, no solo el primero
  if (!state.sheetPending && isAnimatedFile(file)) {
    $('imageInfo').textContent = 'Leyendo ' + file.name + '…';
    const made = await loadAnimatedImage(file);
    if (made === 'ok') return;
    if (made === 'big') {
      animNote = 'la animación es demasiado grande para abrirla cuadro por cuadro';
    } else if (typeof window.ImageDecoder !== 'function' && animatedMime(file) !== 'image/gif') {
      animNote = 'este navegador no abre WebP animados: probá Chrome, Edge o un Firefox nuevo';
    } else {
      animNote = 'no se pudo leer la animación, se muestra el primer cuadro';
    }
  }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    useLoadedImage(img, file.name, file.size);
    if (animNote) $('imageInfo').textContent += ' · ' + animNote;
    URL.revokeObjectURL(url);
  };
  img.onerror = () => {
    $('imageInfo').textContent = 'No se pudo abrir la imagen.';
    URL.revokeObjectURL(url);
  };
  img.src = url;
}

/* WebP o GIF animado: un canvas por cuadro. */

function animatedMime(file) {
  const name = String((file && file.name) || '');
  const type = String((file && file.type) || '');
  if (/^image\/gif$/i.test(type) || /\.gif$/i.test(name)) return 'image/gif';
  if (/^image\/webp$/i.test(type) || /\.webp$/i.test(name)) return 'image/webp';
  return '';
}

function isAnimatedFile(file) {
  return !!animatedMime(file);
}

/** WebP o GIF animado → canvas por cuadro. null si es estático o no se pudo leer. */
async function decodeAnimatedImage(file) {
  const mime = animatedMime(file);
  if (!mime) return null;
  if (typeof window.ImageDecoder === 'function') {
    const made = await decodeWithImageDecoder(file, mime);
    if (made) return made;
  }
  // GIF sin ImageDecoder (Safari, Firefox anterior a 133): decodificador propio
  if (mime === 'image/gif') return decodeGifFile(file);
  return null;
}

/** Cuadros con el decodificador del navegador (Chrome, Edge, Firefox nuevo). */
async function decodeWithImageDecoder(file, mime) {
  let decoder = null;
  try {
    const data = await file.arrayBuffer();
    decoder = new ImageDecoder({ data: data, type: mime });
    await decoder.tracks.ready;
    const track = decoder.tracks.selectedTrack;
    const count = track ? track.frameCount : 0;
    if (!(count > 1)) return null;
    const frames = [];
    const delays = [];
    for (let i = 0; i < count; i++) {
      const result = await decoder.decode({ frameIndex: i });
      const frame = result.image;
      const c = document.createElement('canvas');
      c.width = frame.displayWidth || frame.codedWidth;
      c.height = frame.displayHeight || frame.codedHeight;
      c.getContext('2d').drawImage(frame, 0, 0);
      delays.push(frame.duration ? frame.duration / 1000 : 0);
      if (typeof frame.close === 'function') frame.close();
      frames.push(c);
    }
    return { frames: frames, delays: delays };
  } catch (err) {
    return null;
  } finally {
    if (decoder) {
      try { decoder.close(); } catch (err) { /* ya cerrado */ }
    }
  }
}

/* GIF animado sin ImageDecoder: se lee el archivo a mano. */

async function decodeGifFile(file) {
  const made = decodeGifBytes(new Uint8Array(await file.arrayBuffer()));
  return made && made.frames.length > 1 ? made : null;
}

/** Bytes de un GIF → canvas por cuadro y duraciones en milisegundos. */
function decodeGifBytes(u8) {
  if (!u8 || u8.length < 14) return null;
  if (u8[0] !== 0x47 || u8[1] !== 0x49 || u8[2] !== 0x46) return null; // "GIF"
  const w = u8[6] | (u8[7] << 8);
  const h = u8[8] | (u8[9] << 8);
  if (!(w > 0) || !(h > 0) || w * h > 16 * 1024 * 1024) return null;
  const packed = u8[10];
  let p = 13;
  let gct = null;
  if (packed & 0x80) {
    const n = 1 << ((packed & 7) + 1);
    gct = u8.subarray(p, p + n * 3);
    p += n * 3;
  }
  const img = new Uint8ClampedArray(w * h * 4); // RGBA compuesto, arranca transparente
  const frames = [];
  const delays = [];
  let gce = { delay: 0, disposal: 0, transparent: -1 };
  let before = null; // copia previa al cuadro, para el descarte 3
  const blocks = () => {
    const parts = [];
    let total = 0;
    while (p < u8.length) {
      const n = u8[p++];
      if (!n) break;
      parts.push(u8.subarray(p, p + n));
      total += n;
      p += n;
    }
    const out = new Uint8Array(total);
    let o = 0;
    for (const part of parts) { out.set(part, o); o += part.length; }
    return out;
  };
  for (let guard = 0; p < u8.length && guard < 20000; guard++) {
    const block = u8[p++];
    if (block === 0x3b) break; // fin del archivo
    if (block === 0x21) {      // extensión
      const label = u8[p++];
      if (label === 0xf9) {
        const g = blocks();
        if (g.length >= 4) {
          gce = {
            disposal: (g[0] >> 2) & 7,
            transparent: (g[0] & 1) ? g[3] : -1,
            delay: (g[1] | (g[2] << 8)) * 10
          };
        }
      } else {
        blocks(); // aplicación, texto o comentario
      }
      continue;
    }
    if (block !== 0x2c) break; // descriptor de imagen
    const ix = u8[p] | (u8[p + 1] << 8);
    const iy = u8[p + 2] | (u8[p + 3] << 8);
    const iw = u8[p + 4] | (u8[p + 5] << 8);
    const ih = u8[p + 6] | (u8[p + 7] << 8);
    const flags = u8[p + 8];
    p += 9;
    let palette = gct;
    if (flags & 0x80) {
      const n = 1 << ((flags & 7) + 1);
      palette = u8.subarray(p, p + n * 3);
      p += n * 3;
    }
    if (!palette || !(iw > 0) || !(ih > 0)) return null;
    const interlaced = (flags & 0x40) !== 0;
    const minCode = u8[p++];
    const data = blocks();
    const idx = gifLzw(data, minCode, iw * ih);
    if (!idx) return null;
    // orden de filas (entrelazado o normal)
    const rows = [];
    if (interlaced) {
      const start = [0, 4, 2, 1];
      const step = [8, 8, 4, 2];
      for (let pass = 0; pass < 4; pass++) {
        for (let r = start[pass]; r < ih; r += step[pass]) rows.push(r);
      }
    } else {
      for (let r = 0; r < ih; r++) rows.push(r);
    }
    if (gce.disposal === 3) before = img.slice();
    for (let k = 0; k < idx.length; k++) {
      const color = idx[k];
      if (color === gce.transparent) continue;
      const x = ix + (k % iw);
      const y = iy + rows[(k / iw) | 0];
      if (x < 0 || x >= w || y < 0 || y >= h) continue;
      const o = (y * w + x) * 4;
      img[o] = palette[color * 3];
      img[o + 1] = palette[color * 3 + 1];
      img[o + 2] = palette[color * 3 + 2];
      img[o + 3] = 255;
    }
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d').putImageData(new ImageData(img, w, h), 0, 0);
    frames.push(c);
    // los GIF con menos de 20 ms los navegadores los muestran a 100 ms
    delays.push(gce.delay >= 20 ? gce.delay : 100);
    // descarte del cuadro: 2 borra su área, 3 restaura lo anterior
    if (gce.disposal === 2) {
      for (let y = iy; y < iy + ih; y++) {
        if (y < 0 || y >= h) continue;
        for (let x = ix; x < ix + iw; x++) {
          if (x < 0 || x >= w) continue;
          const o = (y * w + x) * 4;
          img[o] = img[o + 1] = img[o + 2] = img[o + 3] = 0;
        }
      }
    } else if (gce.disposal === 3 && before) {
      img.set(before);
    }
    gce = { delay: 0, disposal: 0, transparent: -1 };
  }
  if (!frames.length) return null;
  return { frames: frames, delays: delays };
}

/** LZW de GIF → un índice de color por píxel. */
function gifLzw(data, minCode, pixels) {
  const out = new Uint8Array(pixels);
  if (!(minCode >= 2 && minCode <= 8) || !data.length) return out;
  const clear = 1 << minCode;
  const eoi = clear + 1;
  const prefix = new Int32Array(4096).fill(-1);
  const suffix = new Uint8Array(4096);
  const stack = new Uint8Array(4097);
  for (let i = 0; i < clear; i++) suffix[i] = i;
  let size = minCode + 1;
  let next = eoi + 1;
  let prev = -1;
  let bit = 0;
  let o = 0;
  const nBits = data.length * 8;
  const readCode = () => {
    if (bit + size > nBits) return -1;
    let v = 0;
    for (let i = 0; i < size; i++, bit++) v |= ((data[bit >> 3] >> (bit & 7)) & 1) << i;
    return v;
  };
  while (o < pixels) {
    const code = readCode();
    if (code < 0 || code === eoi) break;
    if (code === clear) {
      size = minCode + 1;
      next = eoi + 1;
      prev = -1;
      continue;
    }
    if (code > next) break; // código roto
    let sp = 0;
    let c = code;
    if (code === next) { // el código que todavía no existe: prev + su primer color
      if (prev < 0) break;
      let q = prev;
      while (prefix[q] !== -1) q = prefix[q];
      stack[sp++] = suffix[q];
      c = prev;
    }
    while (c !== -1 && sp < stack.length) {
      stack[sp++] = suffix[c];
      c = prefix[c];
    }
    const first = stack[sp - 1];
    while (sp > 0 && o < pixels) out[o++] = stack[--sp];
    if (prev >= 0 && next < 4096) {
      prefix[next] = prev;
      suffix[next] = first;
      next++;
      if (next === (1 << size) && size < 12) size++;
    }
    prev = code;
  }
  return out;
}

/** Frames completos → rejilla con una sola animación. */
function framesToSheet(frames, name) {
  const n = frames.length;
  const size = imageSize(frames[0]);
  const fw = size[0];
  const fh = size[1];
  const cols = Math.min(n, Math.ceil(Math.sqrt(n)));
  const rows = Math.ceil(n / cols);
  const atlas = document.createElement('canvas');
  atlas.width = cols * fw;
  atlas.height = rows * fh;
  const ctx = atlas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const parsed = { frames: [], anims: [{ name: name, frames: [] }] };
  for (let i = 0; i < n; i++) {
    ctx.drawImage(frames[i], (i % cols) * fw, Math.floor(i / cols) * fh);
    parsed.frames.push({
      name: name + '_' + (i + 1),
      x: (i % cols) * fw,
      y: Math.floor(i / cols) * fh,
      w: fw, h: fh, ox: 0, oy: 0, fw: fw, fh: fh
    });
    parsed.anims[0].frames.push({ frame: i, n: i, at: i });
  }
  return { atlas: atlas, parsed: parsed };
}

/** WebP o GIF animado → animación de la app. 'ok' abrió, 'big' no entra, 'none' no se pudo. */
async function loadAnimatedImage(file) {
  const kind = animatedMime(file) === 'image/gif' ? 'gif' : 'webp';
  const anim = await decodeAnimatedImage(file);
  if (!anim) return 'none';
  const name = String(file.name || 'animación').replace(/\.[a-z0-9]+$/i, '') || 'animación';
  const made = framesToSheet(anim.frames, name);
  if (made.atlas.width > 8192 || made.atlas.height > 8192) return 'big';
  let fps = expFps();
  const delays = anim.delays.filter((d) => d > 0).sort((a, b) => a - b);
  if (delays.length) fps = clamp(Math.round(1000 / delays[Math.floor(delays.length / 2)]), 1, 60);
  $('expFps').value = String(fps);
  state.splitSource = null;
  state.split = null;
  applySheet(made.parsed, made.atlas, name, '', kind);
  return 'ok';
}

/* Dividir una tira en cuadros. */

/** Divisiones sugeridas (cuadros cuadrados). */
function guessSplitCount(iw, ih) {
  if (!(iw > 0) || !(ih > 0)) return 4;
  const big = Math.max(iw, ih);
  const small = Math.min(iw, ih);
  const n = Math.round(big / small);
  if (n >= 2 && n <= 240 && big % n === 0) return n;
  return 4;
}

/** Muestra la opción de dividir cuando hay una imagen estática. */
function syncSplitUI() {
  const panel = $('splitPanel');
  if (!panel) return;
  const src = state.splitSource;
  panel.hidden = !src;
  const undo = $('splitUndo');
  if (undo) undo.hidden = !state.split;
  if (!src) return;
  const size = imageSize(src.image);
  const iw = size[0];
  const ih = size[1];
  const n = clamp(Math.round(Number($('splitCount').value) || 2), 2, 240);
  let cols = n;
  let rows = 1;
  if (iw % n !== 0 && ih % n === 0) { cols = 1; rows = n; }
  const fw = Math.floor(iw / cols);
  const fh = Math.floor(ih / rows);
  $('splitInfo').textContent = fw > 0 && fh > 0 ? n + ' cuadros de ' + fw + '×' + fh : 'no entra';
}

/** Corta la imagen cargada en N cuadros iguales. */
function splitImage(count) {
  const src = state.splitSource;
  if (!src) {
    $('imageInfo').textContent = 'Cargá una imagen estática para dividirla.';
    return;
  }
  const size = imageSize(src.image);
  const iw = size[0];
  const ih = size[1];
  const n = clamp(Math.round(Number(count) || 0), 2, 240);
  let cols = n;
  let rows = 1;
  if (iw % n !== 0 && ih % n === 0) { cols = 1; rows = n; }
  const fw = Math.floor(iw / cols);
  const fh = Math.floor(ih / rows);
  if (fw < 2 || fh < 2) {
    $('imageInfo').textContent = 'No se puede dividir ' + iw + '×' + ih + ' en ' + n + ' cuadros.';
    return;
  }
  const name = String(src.name || 'animación').replace(/\.[a-z0-9]+$/i, '') || 'animación';
  const frames = [];
  const list = [];
  for (let i = 0; i < n; i++) {
    frames.push({
      name: name + '_' + (i + 1),
      x: (i % cols) * fw,
      y: Math.floor(i / cols) * fh,
      w: fw, h: fh, ox: 0, oy: 0, fw: fw, fh: fh
    });
    list.push({ frame: i, n: i, at: i });
  }
  applySheet({ frames: frames, anims: [{ name: name, frames: list }] }, src.image, name, '', 'split');
  state.splitSource = src;
  state.split = { count: n };
  syncSplitUI();
}

/** Vuelve a la imagen completa. */
function unsplitImage() {
  const src = state.splitSource;
  if (!src) return;
  clearSheet();
  useLoadedImage(src.image, src.name, src.bytes);
}

/* Sparrow: XML + PNG, cuadro por cuadro. */
