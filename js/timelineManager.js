'use strict';
// Shader Studio — timeline, keys y pistas.

// 9b. Timeline
const TL_RULER = 26;
const TL_ROW = 30;
const TL_MIN_ROWS = 3;

function tlFps() { return expFps(); }
function tlDur() { return expDur(); }
function tlFrames() { return expFrames(); }
function tlPx() { return clamp(Number($('tlZoom').value) || 16, 3, 40); }

/** Nombres animados. */
function tlTrackNames() {
  const out = [];
  for (const u of paramUniforms()) if (state.timeline.tracks.has(u.name)) out.push(u.name);
  return out;
}

function tlLerp(a, b, k) {
  if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * k;
  if (Array.isArray(a) && Array.isArray(b)) return a.map((x, i) => x + (b[i] - x) * k);
  return a; // bool: se mantiene hasta el key siguiente
}

/** bool/int: cambio escalón. */
function tlStepped(name) {
  const meta = state.paramInputs.get(name);
  return !!(meta && (meta.isBool || meta.isInt));
}

/** Valor animado en t. */
function tlSample(name, t) {
  const tr = state.timeline.tracks.get(name);
  if (!tr || !tr.keys.length) return undefined;
  const keys = tr.keys;
  if (t <= keys[0].t) return keys[0].v;
  const last = keys[keys.length - 1];
  if (t >= last.t) return last.v;
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (t >= a.t && t <= b.t) {
      if (tlStepped(name)) return a.v;
      const span = b.t - a.t;
      return tlLerp(a.v, b.v, span > 0 ? (t - a.t) / span : 0);
    }
  }
  return last.v;
}

function tlClone(v) { return Array.isArray(v) ? v.slice() : v; }

/** Fija el valor en t. */
function tlSetKey(name, t, value) {
  const fps = tlFps();
  const at = Math.round(t * fps) / fps;
  let tr = state.timeline.tracks.get(name);
  const adding = !tr;
  if (!tr) {
    tr = { keys: [] };
    state.timeline.tracks.set(name, tr);
  }
  const hit = tr.keys.find((k) => Math.abs(k.t - at) < 1e-6);
  if (hit) hit.v = tlClone(value);
  else tr.keys.push({ t: at, v: tlClone(value) });
  tr.keys.sort((a, b) => a.t - b.t);
  state.timeline.sel = { name: name, t: at };
  if (adding) syncTimeline();
  else drawTimeline();
  tlSyncInputs();
  requestRender();
}

/** Editar un parámetro animado escribe un key. */
function tlTouch(name) {
  if (!state.timeline.tracks.has(name)) return;
  tlSetKey(name, state.time, state.values[name]);
}

function tlRemoveTrack(name) {
  state.timeline.tracks.delete(name);
  state.timeline.sel = null;
  syncTimeline();
  requestRender();
}

function tlDeleteSelected() {
  const sel = state.timeline.sel;
  if (!sel) {
    $('tlHint').textContent = 'Elegí un keyframe (el ◆ de la timeline) y volvé a tocar “Borrar key”.';
    return;
  }
  const tr = state.timeline.tracks.get(sel.name);
  if (tr) {
    const i = tr.keys.findIndex((k) => Math.abs(k.t - sel.t) < 1e-6);
    if (i >= 0) tr.keys.splice(i, 1);
    if (!tr.keys.length) state.timeline.tracks.delete(sel.name);
  }
  state.timeline.sel = null;
  syncTimeline();
  requestRender();
}

/** Valor del tiempo en el panel 4. */
function tlSyncInputs() {
  for (const [name, meta] of state.paramInputs) {
    const v = tlSample(name, state.time);
    if (v === undefined) continue;
    if (meta.isBool) {
      const cb = meta.inputs[0];
      if (cb && document.activeElement !== cb) {
        cb.checked = !!v;
        state.values[name] = !!v;
      }
      continue;
    }
    if (meta.isVec) {
      for (let i = 0; i < meta.inputs.length; i++) {
        const inp = meta.inputs[i];
        if (inp && document.activeElement !== inp) inp.value = String(+Number(v[i]).toFixed(3));
      }
      if (!meta.inputs.some((inp) => document.activeElement === inp)) state.values[name] = v.slice();
      continue;
    }
    const inp = meta.inputs[0];
    if (inp && document.activeElement !== inp) {
      inp.value = String(+Number(v).toFixed(3));
      state.values[name] = v;
    }
  }
  tlRefreshKeyButtons();
}

function tlRefreshKeyButtons() {
  const at = Math.round(state.time * tlFps()) / tlFps();
  for (const btn of document.querySelectorAll('.param .keybtn')) {
    const tr = state.timeline.tracks.get(btn.dataset.name);
    const here = tr ? tr.keys.some((k) => Math.abs(k.t - at) < 1e-6) : false;
    btn.classList.toggle('on', !!here);
    btn.classList.toggle('animated', !!tr);
    btn.title = (here ? 'Actualizar' : 'Fijar') + ' keyframe de ' + btn.dataset.name +
      ' en t = ' + state.time.toFixed(2) + 's';
  }
}

/** Rehace la columna de nombres. */
function syncTimeline() {
  const cv = $('timeline');
  if (!cv) return;
  state.timeline.px = tlPx();
  const names = tlTrackNames();
  const col = $('tlNames');
  col.textContent = '';
  const head = document.createElement('div');
  head.className = 'ruler';
  col.appendChild(head);
  for (const n of names) {
    const row = document.createElement('div');
    const label = document.createElement('span');
    label.textContent = n;
    label.title = n;
    row.appendChild(label);
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'tl-x';
    x.textContent = '×';
    x.title = 'Quitar la animación de ' + n;
    x.addEventListener('click', () => tlRemoveTrack(n));
    row.appendChild(x);
    col.appendChild(row);
  }
  cv.width = Math.max(320, tlFrames() * state.timeline.px);
  cv.height = TL_RULER + Math.max(TL_MIN_ROWS, names.length) * TL_ROW;
  $('tlZoomOut').textContent = state.timeline.px + ' px/cuadro';
  drawTimeline();
}

function drawTimeline() {
  const cv = $('timeline');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const px = state.timeline.px;
  const fps = tlFps();
  const frames = tlFrames();
  const W = cv.width;
  const H = cv.height;
  const names = tlTrackNames();
  const C = themeColors();

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = C.tlBg;
  ctx.fillRect(0, 0, W, H);

  // una línea por cuadro
  const step = px >= 5 ? 1 : Math.ceil(5 / px);
  ctx.lineWidth = 1;
  ctx.strokeStyle = C.tlGrid;
  ctx.beginPath();
  for (let f = 0; f <= frames; f += step) {
    const x = Math.round(f * px) + 0.5;
    ctx.moveTo(x, TL_RULER);
    ctx.lineTo(x, H);
  }
  ctx.stroke();

  // marcas de cuadro
  ctx.strokeStyle = C.tlTick;
  ctx.beginPath();
  for (let f = 0; f <= frames; f += step) {
    const x = Math.round(f * px) + 0.5;
    ctx.moveTo(x, TL_RULER - 5);
    ctx.lineTo(x, TL_RULER);
  }
  ctx.stroke();

  // una marca por segundo
  ctx.font = '10px ui-monospace, monospace';
  ctx.textBaseline = 'top';
  for (let s = 0; s * fps <= frames; s++) {
    const x = Math.round(s * fps * px) + 0.5;
    ctx.strokeStyle = C.tlSecond;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
    ctx.fillStyle = C.label;
    ctx.fillText(s + 's', x + 3, 4);
  }

  // pistas
  names.forEach((n, i) => {
    const y = TL_RULER + i * TL_ROW + Math.round(TL_ROW / 2);
    ctx.strokeStyle = C.tlLine;
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(W, y + 0.5);
    ctx.stroke();
    const tr = state.timeline.tracks.get(n);
    for (const k of tr.keys) {
      const x = k.t * fps * px;
      const sel = state.timeline.sel && state.timeline.sel.name === n &&
        Math.abs(state.timeline.sel.t - k.t) < 1e-6;
      ctx.beginPath();
      ctx.moveTo(x, y - 5);
      ctx.lineTo(x + 5, y);
      ctx.lineTo(x, y + 5);
      ctx.lineTo(x - 5, y);
      ctx.closePath();
      ctx.fillStyle = sel ? C.tlKeySel : C.tlKey;
      ctx.fill();
    }
  });

  // cursor
  const hx = state.time * fps * px;
  if (hx >= 0 && hx <= W) {
    ctx.strokeStyle = C.tlCursor;
    ctx.beginPath();
    ctx.moveTo(Math.round(hx) + 0.5, 0);
    ctx.lineTo(Math.round(hx) + 0.5, H);
    ctx.stroke();
    ctx.fillStyle = C.tlCursor;
    ctx.beginPath();
    ctx.moveTo(hx - 5, 0);
    ctx.lineTo(hx + 5, 0);
    ctx.lineTo(hx, 7);
    ctx.closePath();
    ctx.fill();
  }

  $('tlTime').textContent = state.time.toFixed(2);
  $('tlFrame').textContent = String(Math.round(state.time * fps));
  $('tlFrames').textContent = String(frames);
  $('tlHint').textContent = names.length
    ? 'Arrastrá los ◆ para moverlos · clic para mover el tiempo · × quita la animación. El largo es la duración de exportación.'
    : 'Elegí un tiempo, ajustá un parámetro del panel 4 y tocá ◆. El largo = duración de exportación (panel 6).';
}

function tlTrackAt(y) {
  const i = Math.floor((y - TL_RULER) / TL_ROW);
  const names = tlTrackNames();
  return i >= 0 && i < names.length ? names[i] : null;
}

function tlPointerDown(ev) {
  const cv = $('timeline');
  const r = cv.getBoundingClientRect();
  const x = ev.clientX - r.left;
  const y = ev.clientY - r.top;
  const px = state.timeline.px * tlFps(); // píxeles por segundo
  const name = tlTrackAt(y);
  if (name) {
    const tr = state.timeline.tracks.get(name);
    const hit = tr.keys.find((k) => Math.abs(k.t * px - x) <= 6);
    if (hit) {
      state.timeline.sel = { name: name, t: hit.t };
      state.timeline.drag = { name: name, key: hit };
      setTime(hit.t);
      drawTimeline();
      try { cv.setPointerCapture(ev.pointerId); } catch (e) { /* eventos sintéticos */ }
      return;
    }
    state.timeline.sel = null;
  }
  state.timeline.scrub = true;
  setTime(clamp(x / px, 0, tlFrames() / tlFps()));
  try { cv.setPointerCapture(ev.pointerId); } catch (e) { /* eventos sintéticos */ }
}

function tlPointerMove(ev) {
  const tl = state.timeline;
  if (!tl.drag && !tl.scrub) return;
  const cv = $('timeline');
  const r = cv.getBoundingClientRect();
  const t = clamp((ev.clientX - r.left) / (tl.px * tlFps()), 0, tlFrames() / tlFps());
  if (tl.drag) {
    const key = tl.drag.key;
    key.t = Math.round(t * tlFps()) / tlFps();
    tl.tracks.get(tl.drag.name).keys.sort((a, b) => a.t - b.t);
    tl.sel = { name: tl.drag.name, t: key.t };
    setTime(key.t);
  } else {
    setTime(t);
  }
}

function tlPointerUp() {
  state.timeline.drag = null;
  state.timeline.scrub = false;
  drawTimeline();
}

function tlZoomTo(px, center) {
  const zoom = $('tlZoom');
  zoom.value = String(clamp(Math.round(px), 3, 40));
  syncTimeline();
  const sc = $('tlScroll');
  if (center === false) sc.scrollLeft = 0;
  else sc.scrollLeft = Math.max(0, state.time * tlPx() * tlFps() - sc.clientWidth / 2);
}

function wireTimeline() {
  const cv = $('timeline');
  if (!cv) return;
  cv.addEventListener('pointerdown', tlPointerDown);
  cv.addEventListener('pointermove', tlPointerMove);
  cv.addEventListener('pointerup', tlPointerUp);
  cv.addEventListener('pointercancel', tlPointerUp);
  $('tlZoom').addEventListener('input', () => tlZoomTo(Number($('tlZoom').value), true));
  $('tlFit').addEventListener('click', () => {
    const sc = $('tlScroll');
    tlZoomTo(Math.floor((sc.clientWidth - 8) / tlFrames()), false);
  });
  $('tlDelKey').addEventListener('click', tlDeleteSelected);
}
