'use strict';
// Shader Studio — vertex de OpenFL, fuentes fijas y carga de .frag/.vert.

// 3. GLSL (Flixel / OpenFL)
const VERT_SRC = `
attribute vec2 aPos;
attribute vec2 aUv;
uniform float uFlipUv;
varying vec2 vUv;
varying vec2 openfl_TextureCoordv;
varying vec2 screenCoord;
void main() {
  vUv = vec2(aUv.x, mix(aUv.y, 1.0 - aUv.y, uFlipUv));
  openfl_TextureCoordv = vUv;
  screenCoord = vUv;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const COMPOSITE_SRC = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uSrc;
uniform sampler2D uBg;
uniform vec3 uBgColor;
uniform float uBgMode;    // 0 transparente | 1 color | 2 imagen
uniform float uAlphaMode; // 0 del shader | 1 desde el brillo | 2 del cuadro original
uniform float uBoost;

void main() {
  vec4 s = texture2D(uSrc, vUv);
  vec3 bg = vec3(0.0);
  float bgA = 0.0;

  if (uBgMode > 1.5) {
    vec4 b = texture2D(uBg, vUv);
    bg = b.rgb;
    bgA = b.a;
  } else if (uBgMode > 0.5) {
    bg = uBgColor;
    bgA = 1.0;
  }

  float a;
  if (uAlphaMode > 1.5) {
    // alfa 1 en todo el cuadro: recorta con el alfa del cuadro
    a = s.a * texture2D(uBg, vUv).a;
  } else if (uAlphaMode > 0.5) {
    a = max(s.r, max(s.g, s.b));
  } else {
    a = s.a;
  }
  a = clamp(a * uBoost, 0.0, 1.0);

  vec3 sc = clamp(s.rgb, 0.0, 1.0);

  float outA = clamp(a + bgA * (1.0 - a), 0.0, 1.0);
  vec3 outRgb = outA > 0.0001 ? (sc * a + bg * bgA * (1.0 - a)) / outA : sc;

  gl_FragColor = vec4(clamp(outRgb, 0.0, 1.0), outA);
}`;

// generadores de GLSL ES 3.00
function vertSource(es3) {
  if (!es3) return VERT_SRC;
  return '#version 300 es\n' + VERT_SRC
    .replace(/\battribute\b/g, 'in')
    .replace(/\bvarying\b/g, 'out');
}

// .vert de escenario (OpenFL)

// cabecera del .vert (lo que inyecta #pragma header)
const VERT_PRELUDE = [
  ['openfl_Position', 'attribute vec4 openfl_Position;'],
  ['openfl_TextureCoord', 'attribute vec2 openfl_TextureCoord;'],
  ['openfl_Matrix', 'uniform mat4 openfl_Matrix;'],
  ['openfl_Alpha', 'uniform float openfl_Alpha;'],
  ['openfl_ColorMultiplier', 'uniform vec4 openfl_ColorMultiplier;'],
  ['openfl_ColorOffset', 'uniform vec4 openfl_ColorOffset;'],
  ['openfl_HasColorTransform', 'uniform bool openfl_HasColorTransform;'],
  ['alpha', 'uniform float alpha;'],
  ['colorMultiplier', 'uniform vec4 colorMultiplier;'],
  ['colorOffset', 'uniform vec4 colorOffset;'],
  ['hasColorTransform', 'uniform bool hasColorTransform;'],
  ['openfl_TextureCoordv', 'varying vec2 openfl_TextureCoordv;'],
  ['openfl_Alphav', 'varying float openfl_Alphav;'],
  ['openfl_ColorOffsetv', 'varying vec4 openfl_ColorOffsetv;'],
  ['openfl_ColorMultiplierv', 'varying vec4 openfl_ColorMultiplierv;']
];

/** ¿El shader ya declara ese nombre? */
function declaredSelf(body, name) {
  return new RegExp('\\b(?:attribute|in|varying|out|uniform)\\s+(?:(?:lowp|mediump|highp)\\s+)?(?:\\w+\\s+)?' + name + '\\b').test(body);
}

function toEs3Body(src) {
  return src
    .replace(/\battribute\b/g, 'in')
    .replace(/\bvarying\b/g, 'out')
    .replace(/\btexture2D\b/g, 'texture');
}

/** Expande un .vert de OpenFL. */
function preprocessVert(src, es3) {
  let body = String(src).replace(/\r\n?/g, '\n');
  // modifierUniforms / modifierFunctions: los usa modchart
  body = body.replace(/^[ \t]*#pragma[ \t]+(?:header|modifierUniforms|modifierFunctions|opengl)[ \t]*$/gm, '');
  body = body.replace(/^[ \t]*#version[^\n]*$/gm, '');
  body = body.replace(/^[ \t]*#(?:include|import)[^\n]*$/gm, '');

  const prelude = [];
  for (const [name, decl] of VERT_PRELUDE) {
    if (!declaredSelf(body, name)) prelude.push(decl);
  }
  // uniforms que completa el estudio
  if (/\biTime\b/.test(body) && !declaredSelf(body, 'iTime')) prelude.push('uniform float iTime;');
  if (/\bopenfl_TextureSize\b/.test(body) && !declaredSelf(body, 'openfl_TextureSize')) prelude.push('uniform vec2 openfl_TextureSize;');
  if (/\biResolution\b/.test(body) && !declaredSelf(body, 'iResolution')) prelude.push('uniform vec2 iResolution;');

  // salidas que espera el .frag
  const fills = [];
  if (!declaredSelf(body, 'openfl_TextureCoordv')) fills.push(['openfl_TextureCoordv', 'openfl_TextureCoord']);
  if (!declaredSelf(body, 'screenCoord')) {
    prelude.push('varying vec2 screenCoord;');
    fills.push(['screenCoord', 'openfl_TextureCoord']);
  }

  let tail = '';
  if (fills.length) {
    body = '#define main fnfVertMain\n' + body;
    tail = '\n#undef main\nvoid main() {\n  fnfVertMain();\n' +
      fills.map((f) => '  ' + f[0] + ' = ' + f[1] + ';\n').join('') + '}\n';
  }

  if (es3) {
    body = toEs3Body(body);
    tail = toEs3Body(tail);
    for (let i = 0; i < prelude.length; i++) prelude[i] = toEs3Body(prelude[i]);
  }
  return prelude.join('\n') + '\n#line 1\n' + body + tail;
}

/** Salidas que declara el .vert. */
function vertVaryingList(src) {
  const list = [];
  const body = String(src).replace(/\r\n?/g, '\n');
  const re = /^[ \t]*(?:varying|out)[ \t]+(?:(?:lowp|mediump|highp)[ \t]+)?(\w+)[ \t]+([A-Za-z_]\w*)[ \t]*;/gm;
  let m;
  while ((m = re.exec(body))) {
    if (!list.some((v) => v.name === m[2])) list.push({ type: m[1], name: m[2] });
  }
  return list;
}

function compositeSource(es3) {
  if (!es3) return COMPOSITE_SRC;
  return '#version 300 es\n' + COMPOSITE_SRC
    .replace(/\bvarying\b/g, 'in')
    .replace(/\btexture2D\b/g, 'texture')
    .replace(/\bgl_FragColor\b/g, 'fnfFragColor')
    .replace('void main() {', 'out vec4 fnfFragColor;\nvoid main() {');
}

/** ¿El shader lee bitmap? */
function usesBitmap(src) {
  const cleaned = stripComments(String(src))
    .replace(/^[ \t]*#define[^\n]*/gm, ' ')
    .replace(/^[ \t]*uniform[^\n]*/gm, ' ');
  return /\b(bitmap|iChannel[0-3])\b/.test(cleaned);
}

function loadFragFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const text = String(reader.result || '');
    $('fragSource').value = text;
    $('shaderPreset').value = 'custom';
    syncPresetButtons();
    $('presetName').value = String(file.name).replace(/\.(frag|glsl|gdshader)$/i, '');
    $('statsShader').textContent = file.name;
    applyShader(text, file.name);
  };
  reader.readAsText(file);
}

/** Estado del .vert en el panel 1. */
function syncVertUI() {
  const info = $('vertInfo');
  const row = $('clearVertRow');
  if (!info || !row) return;
  const on = !!state.vertSource;
  info.hidden = !on;
  info.textContent = on
    ? 'Vertex shader: ' + state.vertName + '. Sus uniforms y atributos se conectan solos.'
    : 'Sin .vert: el shader se dibuja sobre un quad de pantalla completa.';
  row.hidden = !on;
}

/** Carga un .vert y recompila. */
function loadVertFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const text = String(reader.result || '');
    const prevSrc = state.vertSource;
    const prevName = state.vertName;
    state.vertSource = text;
    state.vertName = file.name;
    syncVertUI();
    if (!applyShader(state.source || $('fragSource').value, state.shaderLabel)) {
      // error: vuelve al anterior
      const err = $('shaderStatus').textContent;
      state.vertSource = prevSrc;
      state.vertName = prevName;
      syncVertUI();
      applyShader(state.source || $('fragSource').value, state.shaderLabel);
      $('shaderStatus').className = 'status err';
      $('shaderStatus').textContent = 'No se pudo usar ' + file.name + ': ' + err;
    }
  };
  reader.readAsText(file);
}

/** Vuelve al quad de pantalla completa. */
function clearVert() {
  if (!state.vertSource) return;
  state.vertSource = null;
  state.vertName = '';
  syncVertUI();
  applyShader(state.source || $('fragSource').value, state.shaderLabel);
}
