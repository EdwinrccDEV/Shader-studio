'use strict';
// Shader Studio — núcleo: helpers, estado, colores, reloj y lienzo.

const $ = (id) => document.getElementById(id);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// 2. Estado
const state = {
  gl: null,
  es3: false,            // contexto WebGL2 → GLSL ES 3.00
  prog: null,            // shader del .frag
  progComposite: null,   // pase de composición (fondo / mezcla / alfa)
  quad: null,
  attribs: new WeakMap(),
  sceneTex: null,
  fbo: null,
  imageTex: null,
  uniforms: [],
  values: {},
  source: '',
  shaderLabel: '—',
  vertSource: null,      // .vert de OpenFL activo (null = quad de pantalla completa)
  vertName: '',
  vertGlsl: '',
  quadPix: null,         // quad en píxeles para el .vert
  uvFlip: null,          // uv con la Y dada vuelta (eje Flixel)
  ortho: null,           // matriz píxeles → clip del .vert
  hasTime: true,
  chipMode: '',
  alphaTouched: false,
  flatAlpha: false,
  glsl: '',
  image: null,
  key: { on: false, color: '#000000' },   // quitar el fondo de la imagen por color
  sheet: null,           // spritesheet activo: { image, frames, anims, anim, frame, fps, ... }
  sheetPending: null,    // XML leído esperando su PNG
  splitSource: null,     // imagen estática que se puede dividir en cuadros
  split: null,           // { count } cuando la hoja salió de dividir la imagen
  frameCanvas: null,     // recorte del cuadro actual (lo único que ven el shader y el lienzo)
  W: 512,
  H: 512,
  yAxis: 'shadertoy',
  playing: true,
  speed: 1,
  time: 0,
  lastTs: 0,
  fps: 0,
  exporting: false,
  output: { bg: 'transparent', color: '#000000', alpha: 'luma', boost: 1 },
  compositeLocs: {},
  gdMeta: {},            // pistas de los uniforms de un .gdshader (rango, color)
  paramInputs: new Map(),
  timeline: { px: 16, tracks: new Map(), sel: null, drag: null, scrub: false }
};

function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim());
  if (!m) return [0, 0, 0];
  const n = parseInt(m[1], 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** [r, g, b] de 0 a 1 → #rrggbb. */
function rgbToHex(arr) {
  const c = (v) => clamp(Math.round((Number(v) || 0) * 255), 0, 255).toString(16).padStart(2, '0');
  return '#' + c(arr[0]) + c(arr[1]) + c(arr[2]);
}

function setStatsTime(v) {
  const el = $('statsTime');
  if (el) el.textContent = v;
}

/** ¿Hay algo que avanza con el reloj? */
function timeActive() { return !!(state.hasTime || state.sheet); }

/** Habilita o apaga los controles de tiempo. */
function syncAnimationUI() {
  const on = timeActive();
  $('playBtn').disabled = !on;
  $('rewind').disabled = !on;
  $('speed').disabled = !on;
  $('time').disabled = !on;
  $('playBtn').textContent = on ? (state.playing ? 'Pausa' : 'Play') : 'Estático';
  $('playBtn').classList.toggle('primary', on && !state.playing);

  const mode = state.hasTime ? 'anim' : 'static';
  if (state.chipMode !== mode) {
    state.chipMode = mode;
    $('chipTime').innerHTML = on ? 't <b id="statsTime">0.00</b>s' : 'estático';
  }
  setStatsTime(state.time.toFixed(2));
}

/** FPS de exportación (1..60). */
function expFps() { return clamp(Math.round(Number($('expFps').value) || 24), 1, 60); }

/** Cuadros pedidos. */
function expFrames() { return clamp(Math.round(Number($('expFrames').value) || 1), 1, 6000); }

/** Duración = cuadros / FPS. */
function expDur() { return expFrames() / expFps(); }

/** Resumen de la exportación. */
function updateExportInfo() {
  const info = $('exportInfo');
  const webpBtn = $('exportWebp');
  const fps = expFps();
  const frames = expFrames();
  const dur = frames / fps;
  const ms = Math.round(1000 / fps);
  const anim = sheetAnimInfo();

  // ZIP solo con spritesheet o spritemap
  const canZip = !!(anim && anim.zip);
  const zipRow = $('zipRow');
  if (zipRow) {
    zipRow.hidden = !canZip;
    $('exportZip').disabled = !canZip || state.exporting;
  }

  // el tiempo de la vista vive en lo exportado
  $('time').max = String(dur);
  if (state.time > dur) state.time = dur;

  ['expFps', 'expFrames'].forEach((id) => { $(id).disabled = !(state.hasTime || anim); });

  if (!state.hasTime && !anim) {
    webpBtn.disabled = true;
    info.textContent = 'Shader estático: 1 cuadro de ' + state.W + '×' + state.H +
      '. Usá Exportar PNG.';
    syncTimeline();
    return;
  }
  webpBtn.disabled = !!state.exporting;
  if (anim) {
    info.textContent = 'Animación “' + anim.name + '” · ' + anim.total + ' cuadros a ' + anim.fps +
      ' fps · salida ' + frames + ' cuadros a ' + fps + ' fps (' + dur.toFixed(2) + ' s) · ' +
      state.W + '×' + state.H;
    syncTimeline();
    return;
  }
  info.textContent = 'Resultado: ' + frames + ' cuadros · ' + dur.toFixed(2) + ' s · ' +
    fps + ' fps (' + ms + ' ms por cuadro) · ' + state.W + '×' + state.H;
  syncTimeline();
}

/** ¿La imagen tiene alfa? (muestra 48×48) */
function sourceHasAlpha() {
  const img = state.image;
  if (!img) return false;
  const iw = img.naturalWidth || img.width || 0;
  const ih = img.naturalHeight || img.height || 0;
  if (!iw || !ih) return false;
  const c = state.alphaProbeCanvas || (state.alphaProbeCanvas = document.createElement('canvas'));
  if (c.width !== 48 || c.height !== 48) {
    c.width = 48;
    c.height = 48;
  }
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.clearRect(0, 0, 48, 48);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(img, 0, 0, 48, 48);
  const d = ctx.getImageData(0, 0, 48, 48).data;
  for (let i = 3; i < d.length; i += 4) {
    if (d[i] < 250) return true;
  }
  return false;
}

/** Alfa 0 o alfa 1 en todo el cuadro: ajusta el canal alfa. */
function checkShaderAlpha() {
  const gl = state.gl;
  if (!gl || !state.fbo || !state.prog) return;
  const W = state.W;
  const H = state.H;
  render(state.time);

  if (!state.probe || state.probe.length !== W * H * 4) state.probe = new Uint8Array(W * H * 4);
  const probe = state.probe;
  gl.bindFramebuffer(gl.FRAMEBUFFER, state.fbo);
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, probe);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  let maxA = 0;
  let minA = 255;
  let maxRgb = 0;
  for (let i = 0; i < probe.length; i += 4) {
    const a = probe[i + 3];
    if (a > maxA) maxA = a;
    if (a < minA) minA = a;
    const rgb = Math.max(probe[i], probe[i + 1], probe[i + 2]);
    if (rgb > maxRgb) maxRgb = rgb;
  }

  const flatClear = maxA <= 8 && maxRgb > 8;           // alfa 0 en todo el cuadro
  const flatOpaque = minA >= 250 && sourceHasAlpha();   // alfa 1 sobre un cuadro con transparencia
  state.flatAlpha = flatClear;
  const warn = $('alphaWarning');
  if (!warn) return;

  if (flatClear) {
    if (!state.alphaTouched && state.output.alpha === 'shader') {
      state.output.alpha = 'luma';
      syncOutputUI();
      present();
    }
    warn.textContent = 'Shader sin alfa: el cuadro sale transparente. Canal alfa en “Desde el brillo”.';
  } else if (flatOpaque) {
    if (!state.alphaTouched && state.output.alpha !== 'source') {
      state.output.alpha = 'source';
      syncOutputUI();
      present();
    }
    warn.textContent = 'Shader con alfa 1 en todo el cuadro: el fondo tapa el sprite. Canal alfa en “Del cuadro”.';
  } else {
    warn.textContent = '';
  }
}

let alphaProbeTimer = 0;

/** Revisa el alfa tras un cambio. */
function scheduleAlphaProbe() {
  clearTimeout(alphaProbeTimer);
  alphaProbeTimer = setTimeout(checkShaderAlpha, 160);
}

function requestRender() {
  if (state.exporting) return;
  present();
  scheduleAlphaProbe();
}

function setTime(t) {
  // rango = duración de exportación
  const dur = tlDur();
  state.time = clamp(t, 0, dur);
  const el = $('time');
  el.max = String(dur);
  el.value = String(state.time);
  $('timeOut').textContent = state.time.toFixed(2) + ' s';
  setStatsTime(state.time.toFixed(2));
  requestRender();
  drawTimeline();
  tlSyncInputs();
}

function setCanvasSize(w, h) {
  const W = clamp(Math.round(w) || 1, 16, 2048);
  const H = clamp(Math.round(h) || 1, 16, 2048);
  if (W === state.W && H === state.H) return;
  state.W = W;
  state.H = H;
  $('canvasW').value = String(W);
  $('canvasH').value = String(H);
  resizeTargets();
  resetView();
  requestRender();
}
