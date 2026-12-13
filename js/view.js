'use strict';
// Shader Studio — zoom, tema y ciclo de dibujo.

// 9c. Vista del lienzo
const VIEW_MIN = 0.1;
const VIEW_MAX = 24;
const THEME_KEY = 'shaderStudio.theme';
const viewport = { scale: 1, x: 0, y: 0 };
let themeCache = null;

/** Colores del tema para el canvas. */
function themeColors() {
  if (themeCache) return themeCache;
  const cs = getComputedStyle(document.documentElement);
  const get = (name, fallback) => cs.getPropertyValue(name).trim() || fallback;
  themeCache = {
    tlBg: get('--tl-bg', '#161616'),
    tlGrid: get('--tl-grid', '#232323'),
    tlTick: get('--tl-tick', '#3a3a3a'),
    tlSecond: get('--tl-second', '#3f3f3f'),
    tlLine: get('--tl-line', '#2a2a2a'),
    tlKey: get('--tl-key', '#9a9a9a'),
    tlKeySel: get('--tl-key-sel', '#ffffff'),
    tlCursor: get('--tl-cursor', '#d6d6d6'),
    label: get('--muted', '#8a8a8a')
  };
  return themeCache;
}

function currentTheme() {
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}

function applyTheme(theme, save) {
  const light = theme === 'light';
  if (light) document.documentElement.setAttribute('data-theme', 'light');
  else document.documentElement.removeAttribute('data-theme');
  themeCache = null;
  const btn = $('themeBtn');
  if (btn) {
    btn.textContent = light ? '☾' : '☀';
    btn.title = light ? 'Pasar a modo oscuro' : 'Pasar a modo claro';
  }
  drawTimeline();
  if (save) {
    try { window.localStorage.setItem(THEME_KEY, light ? 'light' : 'dark'); } catch (e) { /* localStorage bloqueado */ }
  }
}

function savedTheme() {
  try {
    const v = window.localStorage.getItem(THEME_KEY);
    if (v === 'light' || v === 'dark') return v;
  } catch (e) { /* localStorage bloqueado */ }
  return 'dark';
}

/** Zoom real. */
function zoomPercent() {
  const view = $('view');
  if (!view || !state.W || !view.clientWidth) return Math.round(viewport.scale * 100);
  return Math.round((view.clientWidth * viewport.scale / state.W) * 100);
}

function updateZoomLabel() {
  const out = $('zoomVal');
  if (out) out.textContent = zoomPercent() + ' %';
}

/** pixelated solo al agrandar. */
function updateViewRendering() {
  const cv = $('view');
  if (!cv) return;
  const shown = cv.clientWidth * viewport.scale;
  const crisp = cv.width > 0 && shown > cv.width * 1.001;
  const next = crisp ? 'pixelated' : '';
  if (cv.style.imageRendering !== next) cv.style.imageRendering = next;
}

/** Aplica zoom y desplazamiento. */
function applyView() {
  const cv = $('view');
  if (!cv) return;
  cv.style.transform = 'translate(' + viewport.x.toFixed(1) + 'px, ' + viewport.y.toFixed(1) + 'px) scale(' +
    viewport.scale.toFixed(4) + ')';
  updateViewRendering();
  updateZoomLabel();
}

/** 100 % real. */
function actualView() {
  const view = $('view');
  const w = view ? view.clientWidth : 0;
  if (!w) return;
  viewport.scale = clamp(state.W / w, VIEW_MIN, VIEW_MAX);
  viewport.x = 0;
  viewport.y = 0;
  applyView();
  requestRender();
}

/** Zoom con el cursor quieto. */
function setViewZoom(next, clientX, clientY) {
  const s = clamp(next, VIEW_MIN, VIEW_MAX);
  if (Math.abs(s - viewport.scale) < 1e-6) return;
  const r = $('view').getBoundingClientRect();
  const k = 1 - s / viewport.scale;
  viewport.x += (clientX - (r.left + r.width / 2)) * k;
  viewport.y += (clientY - (r.top + r.height / 2)) * k;
  viewport.scale = s;
  applyView();
}

function resetView() {
  viewport.scale = 1;
  viewport.x = 0;
  viewport.y = 0;
  applyView();
}

/** Tamaño CSS del lienzo. */
function layoutView() {
  const view = $('view');
  const stage = $('stage');
  if (!view || !stage) return;
  // el alto real lo limita 58vh
  const availW = Math.max(32, stage.clientWidth - 28);
  const availH = Math.max(32, Math.round(window.innerHeight * 0.58) - 28);
  const f = Math.min(1, availW / state.W, availH / state.H);
  view.style.width = Math.max(1, Math.round(state.W * f)) + 'px';
  view.style.height = Math.max(1, Math.round(state.H * f)) + 'px';
  updateZoomLabel();
}

function zoomStep(factor) {
  const r = $('stage').getBoundingClientRect();
  setViewZoom(viewport.scale * factor, r.left + r.width / 2, r.top + r.height / 2);
}

function wireView() {
  const stage = $('stage');
  const cv = $('view');

  // rueda = zoom
  stage.addEventListener('wheel', (e) => {
    if (e.target.closest && e.target.closest('.stage-tools')) return;
    e.preventDefault();
    const d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
    setViewZoom(viewport.scale * Math.exp(-d * 0.0015), e.clientX, e.clientY);
  }, { passive: false });

  // arrastrar = mover
  let drag = null;
  cv.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.button !== 1) return;
    e.preventDefault();
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, ox: viewport.x, oy: viewport.y };
    cv.classList.add('dragging');
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* eventos sintéticos */ }
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    viewport.x = drag.ox + (e.clientX - drag.x);
    viewport.y = drag.oy + (e.clientY - drag.y);
    applyView();
  });
  const endDrag = (e) => {
    if (!drag) return;
    drag = null;
    cv.classList.remove('dragging');
    try { cv.releasePointerCapture(e.pointerId); } catch (err) { /* ya liberado */ }
  };
  cv.addEventListener('pointerup', endDrag);
  cv.addEventListener('pointercancel', endDrag);

  $('zoomIn').addEventListener('click', () => zoomStep(1.25));
  $('zoomOut').addEventListener('click', () => zoomStep(1 / 1.25));
  $('zoomVal').addEventListener('click', actualView);
  $('zoomFit').addEventListener('click', resetView);
  $('themeBtn').addEventListener('click', () => applyTheme(currentTheme() === 'light' ? 'dark' : 'light', true));

  window.addEventListener('resize', () => { layoutView(); applyView(); });

  layoutView();
  applyView();
}

// 11. Bucle de animación
function tick(now) {
  const dt = state.lastTs ? Math.min(0.12, (now - state.lastTs) / 1000) : 0;
  state.lastTs = now;

  if (state.playing && !state.exporting && timeActive()) {
    const dur = tlDur();
    state.time += dt * state.speed;
    // la vista sigue la duración de exportación
    if (dur > 0) state.time = state.time % dur;
    const el = $('time');
    el.max = String(dur);
    el.value = String(state.time);
    $('timeOut').textContent = state.time.toFixed(2) + ' s';
    setStatsTime(state.time.toFixed(2));
  }

  if (!state.exporting) {
    sheetTick(dt);
    present();
    if (now - (state.tlPaint || 0) > 60) {
      state.tlPaint = now;
      drawTimeline();
      tlSyncInputs();
    }
    if (dt > 0) {
      const fps = 1 / dt;
      state.fps = state.fps ? state.fps * 0.9 + fps * 0.1 : fps;
      $('statsFps').textContent = Math.round(state.fps);
    }
  }

  requestAnimationFrame(tick);
}
