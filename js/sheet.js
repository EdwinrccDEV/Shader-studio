'use strict';
// Shader Studio — spritesheet Sparrow (XML) y spritemap de Animate (JSON).

/** SubTexture del XML → frames. */
function parseSheetXml(text) {
  const doc = new DOMParser().parseFromString(String(text), 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) {
    throw new Error('El XML no se pudo leer: ¿es el atlas Sparrow de FNF?');
  }
  let nodes = doc.getElementsByTagName('SubTexture');
  if (!nodes.length) nodes = doc.getElementsByTagName('subTexture');
  const num = (el, key, dflt) => {
    const raw = el.getAttribute(key);
    const n = raw === null || raw === '' ? NaN : Number(raw);
    return Number.isFinite(n) ? n : dflt;
  };
  const frames = [];
  for (const el of nodes) {
    const w = num(el, 'width', 0);
    const h = num(el, 'height', 0);
    if (!(w > 0) || !(h > 0)) continue;
    const trimmed = el.getAttribute('frameX') !== null;
    frames.push({
      name: (el.getAttribute('name') || '').trim() || 'cuadro ' + frames.length,
      x: num(el, 'x', 0),
      y: num(el, 'y', 0),
      w: w,
      h: h,
      // recorte con (-frameX, -frameY)
      ox: trimmed ? -num(el, 'frameX', 0) : 0,
      oy: trimmed ? -num(el, 'frameY', 0) : 0,
      fw: Math.max(1, trimmed ? num(el, 'frameWidth', w) : w),
      fh: Math.max(1, trimmed ? num(el, 'frameHeight', h) : h)
    });
  }
  if (!frames.length) throw new Error('El XML no tiene cuadros (SubTexture) con tamaño.');

  // animación = nombre sin el número final
  const anims = [];
  const byName = new Map();
  frames.forEach((f, i) => {
    const m = /^(.*?)(\d+)$/.exec(f.name);
    const base = (m ? m[1] : f.name).trim() || f.name;
    let anim = byName.get(base);
    if (!anim) {
      anim = { name: base, frames: [] };
      byName.set(base, anim);
      anims.push(anim);
    }
    anim.frames.push({ frame: i, n: m ? Number(m[2]) : 0, at: i });
  });
  for (const a of anims) a.frames.sort((p, q) => p.n - q.n || p.at - q.at);
  return { frames: frames, anims: anims };
}

/** Tamaño del cuadro (el mayor del grupo). */
function sheetCell(s) {
  const cur = s.anims[s.anim];
  if (cur && cur.cellW) return [cur.cellW, cur.cellH];
  let w = 1;
  let h = 1;
  for (const item of s.anims[s.anim].frames) {
    const f = s.frames[item.frame];
    if (f.fw > w) w = f.fw;
    if (f.fh > h) h = f.fh;
  }
  return [w, h];
}

/** Animación elegida para exportar. */
function sheetAnimInfo() {
  const s = state.sheet;
  if (!s) return null;
  const anim = s.anims[s.anim];
  const total = anim.frames.length;
  const fps = expFps();
  return { name: anim.name, total: total, fps: fps, dur: total / fps, zip: !!s.zip };
}

/** Cuadro de la hoja en el cuadro i. */
function sheetFrameAt(i, fps, anim) {
  return Math.min(anim.total - 1, Math.floor((i / fps) * anim.fps));
}

/** Cuadros reales de la animación en el panel 6. */
function syncExportToSheet() {
  const s = state.sheet;
  if (!s) return;
  $('expFrames').value = String(s.anims[s.anim].frames.length);
}

function clearSheet() {
  if (state.sheet && state.sheet.atlas && state.sheet.atlas.dispose) state.sheet.atlas.dispose();
  state.sheet = null;
  state.sheetPending = null;
  state.split = null;
  const panel = $('sheetPanel');
  if (panel) panel.hidden = true;
  updateExportInfo();
  syncAnimationUI();
  syncSplitUI();
}

/** Recorta el cuadro actual. */
function applySheetFrame() {
  const s = state.sheet;
  if (!s) return;

  const c = state.frameCanvas || (state.frameCanvas = document.createElement('canvas'));
  if (c.width !== s.cellW || c.height !== s.cellH) {
    c.width = s.cellW;
    c.height = s.cellH;
  }
  if (s.atlas) {
    // spritemap: cuadro por matrices
    const a = s.anims[s.anim];
    s.atlas.render(c, a.tl, a.start + (a.frames[s.frame].frame || 0), a.ox, a.oy, 1);
    state.image = c;
    refreshImageTexture();
    return;
  }
  const f = s.frames[s.anims[s.anim].frames[s.frame].frame];
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, s.cellW, s.cellH);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(s.image, f.x, f.y, f.w, f.h, f.ox, f.oy, f.w, f.h);
  state.image = c;
  refreshImageTexture();
}

function syncSheetUI() {
  const s = state.sheet;
  const panel = $('sheetPanel');
  if (!panel) return;
  panel.hidden = !s;
  if (!s) return;

  const sel = $('sheetAnim');
  if (sel.dataset.key !== s.animsKey) {
    sel.textContent = '';
    s.anims.forEach((a, i) => {
      const o = document.createElement('option');
      o.value = String(i);
      o.textContent = a.name + ' · ' + a.frames.length + (a.frames.length === 1 ? ' cuadro' : ' cuadros');
      sel.appendChild(o);
    });
    sel.dataset.key = s.animsKey;
  }
  sel.value = String(s.anim);

  // una sola animación (WebP animado o imagen dividida): sin selector
  const single = s.anims.length < 2;
  const animField = sel.closest('.field');
  if (animField) animField.hidden = single;
  const moreHint = $('sheetMoreHint');
  if (moreHint) moreHint.hidden = single;

  const total = s.anims[s.anim].frames.length;
  const range = $('sheetFrame');
  range.max = String(Math.max(0, total - 1));
  range.value = String(s.frame);
  $('sheetFrameOut').textContent = (s.frame + 1) + ' / ' + total;
  // un solo estado de reproducción
  $('sheetPlay').textContent = state.playing ? 'Pausar' : 'Reproducir';
}

function applySheet(parsed, img, xmlName, pngName, kind) {
  // libera el spritemap anterior
  if (state.sheet && state.sheet.atlas && state.sheet.atlas.dispose) state.sheet.atlas.dispose();
  state.sheetPending = null;
  const sheet = {
    image: img,
    name: xmlName || 'spritesheet',
    frames: parsed.frames,
    anims: parsed.anims,
    animsKey: parsed.anims.map((a) => a.name + ':' + a.frames.length).join('\n'),
    zip: kind !== 'split' && kind !== 'webp' && kind !== 'gif',
    anim: 0,
    frame: 0,
    cellW: 1,
    cellH: 1
  };
  state.sheet = sheet;
  const cell = sheetCell(sheet);
  sheet.cellW = clamp(cell[0], 16, 2048);
  sheet.cellH = clamp(cell[1], 16, 2048);

  applySheetFrame();
  syncSheetUI();
  syncExportToSheet();
  // el lienzo es el cuadro, no la hoja
  setCanvasSize(sheet.cellW, sheet.cellH);
  refreshImageTexture();
  updateExportInfo(); // la duración de exportación pasa a ser la de la animación
  setTime(0);         // la hoja arranca en el cuadro 0 y el timeline también
  syncAnimationUI();

  const size = imageSize(img);
  if (kind === 'webp' || kind === 'gif') {
    $('imageInfo').textContent = (xmlName || 'animación') + (kind === 'gif' ? ' — GIF animado · ' : ' — WebP animado · ') +
      parsed.frames.length + ' cuadros de ' + parsed.frames[0].w + '×' + parsed.frames[0].h;
  } else if (kind === 'split') {
    $('imageInfo').textContent = (xmlName || 'imagen') + ' — ' + size[0] + '×' + size[1] +
      ' · ' + parsed.frames.length + ' cuadros de ' + parsed.frames[0].w + '×' + parsed.frames[0].h;
  } else {
    $('imageInfo').textContent = (xmlName || 'spritesheet') + ' — hoja ' + size[0] + '×' + size[1] +
      (pngName ? ' (' + pngName + ')' : '') + ' · ' + parsed.frames.length + ' cuadros · ' +
      parsed.anims.length + ' animaciones';
  }
  state.splitSource = null;
  state.split = null;
  syncSplitUI();
  checkShaderAlpha();
  requestRender();
}

function setSheetAnim(index) {
  const s = state.sheet;
  if (!s) return;
  s.anim = clamp(Math.round(index), 0, s.anims.length - 1);
  s.frame = 0;
  const cell = sheetCell(s);
  s.cellW = clamp(cell[0], 16, 2048);
  s.cellH = clamp(cell[1], 16, 2048);
  applySheetFrame();
  if (s.cellW !== state.W || s.cellH !== state.H) {
    state.W = s.cellW;
    state.H = s.cellH;
    $('canvasW').value = String(state.W);
    $('canvasH').value = String(state.H);
    resizeTargets(); // mantiene el zoom: solo cambia el tamaño del lienzo
  }
  syncSheetUI();
  syncExportToSheet();
  updateExportInfo();
  setTime(0); // la hora vuelve a 0: el cuadro 0 y el timeline coinciden
  requestRender();
}

function setSheetFrame(index) {
  const s = state.sheet;
  if (!s) return;
  const total = s.anims[s.anim].frames.length;
  s.frame = clamp(Math.round(index), 0, total - 1);
  // el cuadro mueve el reloj
  const dur = tlDur();
  setTime(total > 1 ? (s.frame / total) * dur : 0);
  applySheetFrame();
  syncSheetUI();
  requestRender();
}

/** Cuadro de la hoja desde el reloj. */
function sheetTick() {
  const s = state.sheet;
  if (!s) return;
  const total = s.anims[s.anim].frames.length;
  if (total < 2) return;
  const dur = tlDur();
  if (!(dur > 0)) return;
  const f = Math.min(total - 1, Math.floor((state.time / dur) * total));
  if (f === s.frame) return;
  s.frame = f;
  applySheetFrame();
  syncSheetUI();
}

function readTextFile(file, done) {
  const reader = new FileReader();
  reader.onload = () => done(String(reader.result || ''));
  reader.onerror = () => done('');
  reader.readAsText(file);
}

/** Carga XML y PNG juntos. */
function loadSheetFiles(files) {
  const list = Array.from(files || []);
  const xmlFile = list.filter((f) => /\.xml$/i.test(f.name || '') || /xml/i.test(f.type || ''))[0];
  const astcFile = list.filter((f) => window.ASTC && window.ASTC.isAstcFile(f))[0];
  // iOS puede entregar un type vacío: también se mira la extensión
  const imgFile = list.filter((f) => /^image\//.test(f.type || '') || /\.(png|jpe?g|webp|gif)$/i.test(f.name || ''))[0];
  if (!xmlFile) {
    $('imageInfo').textContent = 'Elegí el XML del spritesheet (Sparrow).';
    return;
  }
  readTextFile(xmlFile, (text) => {
    let parsed;
    try {
      parsed = parseSheetXml(text);
    } catch (err) {
      $('imageInfo').textContent = String((err && err.message) || err);
      return;
    }
    if (astcFile) {
      if (!window.ASTC) {
        $('imageInfo').textContent = 'No se cargó lib/astc.js: no se pueden abrir .astc.';
        return;
      }
      $('imageInfo').textContent = 'Decodificando ' + astcFile.name + '…';
      window.ASTC.canvasFromBlob(astcFile).then((canvas) => {
        applySheet(parsed, canvas, xmlFile.name, astcFile.name);
      }).catch((err) => {
        $('imageInfo').textContent = 'ASTC: ' + ((err && err.message) || err);
      });
      return;
    }
    if (imgFile) {
      const url = URL.createObjectURL(imgFile);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        applySheet(parsed, img, xmlFile.name, imgFile.name);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        $('imageInfo').textContent = 'No se pudo abrir la imagen del spritesheet.';
      };
      img.src = url;
      return;
    }
    // sin PNG: reusa la hoja cargada
    const loaded = state.sheet ? state.sheet.image : (state.image && imageSize(state.image)[0] ? state.image : null);
    if (loaded) {
      applySheet(parsed, loaded, xmlFile.name, '');
      return;
    }
    state.sheetPending = { parsed: parsed, name: xmlFile.name };
    $('imageInfo').textContent = xmlFile.name + ' — ' + parsed.frames.length + ' cuadros, ' +
      parsed.anims.length + ' animaciones. Falta el PNG: cargalo o arrastrá XML + PNG juntos.';
  });
}

/* Spritemaps de Animate (JSON + PNG). */

/** Animaciones del atlas. */
function atlasAnims(atlas) {
  const all = atlas.getAnimations();
  const keep = all.filter((a) => a.group !== 'part');
  // etiqueta y símbolo con el mismo nombre: queda la primera
  const seen = new Set();
  return (keep.length ? keep : all).filter((a) => {
    const key = String(a.name || '').split('/').pop().trim().toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Arma la hoja desde el atlas. */
function applyAtlas(atlas, name) {
  const list = atlasAnims(atlas);
  if (!list.length) throw new Error('El spritemap no tiene animaciones visibles.');

  const anims = list.map((a) => {
    const box = atlas.getBounds(a) || [0, 0, 1, 1];
    const ox = Math.floor(box[0]);
    const oy = Math.floor(box[1]);
    return {
      name: a.name || 'animación',
      tl: a.tl,
      start: a.start,
      ox: ox,
      oy: oy,
      cellW: clamp(Math.ceil(box[2]) - ox, 16, 2048),
      cellH: clamp(Math.ceil(box[3]) - oy, 16, 2048),
      frames: Array.from({ length: a.duration }, (_, i) => ({ frame: i, n: i, at: i }))
    };
  });

  const sheet = {
    image: null,
    atlas: atlas,
    name: name || 'spritemap',
    frames: [],
    anims: anims,
    animsKey: anims.map((a) => a.name + ':' + a.frames.length).join('\n'),
    zip: true,
    anim: 0,
    frame: 0,
    cellW: anims[0].cellW,
    cellH: anims[0].cellH
  };
  const prev = state.sheet;
  state.sheet = sheet;
  state.splitSource = null;
  state.split = null;
  syncSplitUI();
  if (prev && prev.atlas && prev.atlas !== atlas && prev.atlas.dispose) prev.atlas.dispose();

  applySheetFrame();
  syncSheetUI();
  setCanvasSize(sheet.cellW, sheet.cellH);
  refreshImageTexture();
  // FPS del atlas
  $('expFps').value = String(clamp(Math.round(atlas.fps) || 24, 1, 60));
  syncExportToSheet();
  updateExportInfo();
  setTime(0); // la hoja arranca en el cuadro 0 y el timeline también
  syncAnimationUI();

  $('imageInfo').textContent = sheet.name + ' — spritemap · ' + anims.length +
    (anims.length === 1 ? ' animación · ' : ' animaciones · ') + 'lienzo ' + sheet.cellW + '×' + sheet.cellH;
  checkShaderAlpha();
  requestRender();
}

/** Carga Animation.json + spritemapN.json + PNG. */
function loadSpritemapFiles(files) {
  const api = window.FunkyAtlas;
  if (!api) {
    $('imageInfo').textContent = 'No se cargó spritemap.js: no se pueden leer spritemaps.';
    return;
  }
  const entries = Array.from(files || []).map((f) => ({
    path: String(f.webkitRelativePath || f.name || '').replace(/\\/g, '/'),
    blob: async () => f
  }));
  if (!entries.length) return;
  $('imageInfo').textContent = 'Leyendo el spritemap…';
  api.findBundles(entries).then((bundles) => {
    if (!bundles.length) {
      $('imageInfo').textContent = 'No encontré un spritemap. Hacen falta Animation.json, ' +
        'spritemapN.json y su PNG: cargalos juntos o elegí la carpeta.';
      return;
    }
    const bundle = bundles.find((b) => b.anim) || bundles[0];
    return api.loadBundle(bundle).then((atlas) => {
      try {
        applyAtlas(atlas, bundle.name || 'spritemap');
      } catch (err) {
        if (atlas.dispose) atlas.dispose();
        throw err;
      }
    });
  }).catch((err) => {
    $('imageInfo').textContent = 'Spritemap: ' + ((err && err.message) || err);
  });
}
