'use strict';
// Shader Studio — .frag de FNF a PNG/WebP.
(function () {

  const $ = (id) => document.getElementById(id);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  // 1. Ejemplos
  const PRESETS = {
    fire: {
      label: 'Fuego',
      source: `#pragma header
vec2 uv = openfl_TextureCoordv.xy;
vec2 fragCoord = openfl_TextureCoordv*openfl_TextureSize;
vec2 iResolution = openfl_TextureSize;
uniform float iTime;
uniform sampler2D iChannel1;
#define iChannel0 bitmap
#define texture flixel_texture2D
#define fragColor gl_FragColor
#define mainImage main
//****MAKE SURE TO remove the parameters from mainImage.
//SHADERTOY PORT FIX
float rand(vec2 co){
    return fract(sin(dot(co.xy ,vec2(12.9898,78.233))) * 43758.5453);
}

float hermite(float t)
{
  return t * t * (3.0 - 2.0 * t);
}

float noise(vec2 co, float frequency)
{
  vec2 v = vec2(co.x * frequency, co.y * frequency);

  float ix1 = floor(v.x);
  float iy1 = floor(v.y);
  float ix2 = floor(v.x + 1.0);
  float iy2 = floor(v.y + 1.0);

  float fx = hermite(fract(v.x));
  float fy = hermite(fract(v.y));

  float fade1 = mix(rand(vec2(ix1, iy1)), rand(vec2(ix2, iy1)), fx);
  float fade2 = mix(rand(vec2(ix1, iy2)), rand(vec2(ix2, iy2)), fx);

  return mix(fade1, fade2, fy);
}

float pnoise(vec2 co, float freq, int steps, float persistence)
{
  float value = 0.0;
  float ampl = 1.0;
  float sum = 0.0;
  for(int i=0 ; i<steps ; i++)
  {
    sum += ampl;
    value += noise(co, freq) * ampl;
    freq *= 2.0;
    ampl *= persistence;
  }
  return value / sum;
}

void mainImage() {
	vec2 uv = fragCoord.xy / iResolution.xy;
    float gradient = 1.0 - uv.y;
    float gradientStep = 0.2;
    
    vec2 pos = fragCoord.xy / iResolution.x;
    pos.y -= iTime * 0.3125;
    
    vec4 brighterColor = vec4(1.0, 0.65, 0.1, 0.25);
    vec4 darkerColor = vec4(1.0, 0.0, 0.15, 0.0625);
    vec4 middleColor = mix(brighterColor, darkerColor, 0.5);

    float noiseTexel = pnoise(pos, 10.0, 5, 0.5);
    
    float firstStep = smoothstep(0.0, noiseTexel, gradient);
    float darkerColorStep = smoothstep(0.0, noiseTexel, gradient - gradientStep);
    float darkerColorPath = firstStep - darkerColorStep;
    vec4 color = mix(brighterColor, darkerColor, darkerColorPath);

    float middleColorStep = smoothstep(0.0, noiseTexel, gradient - 0.2 * 2.0);
    
    color = mix(color, middleColor, darkerColorStep - middleColorStep);
    color = mix(vec4(0.0), color, firstStep);
	fragColor = color;
	fragColor.a = 0.2;
}

/** SHADERDATA
{
	"title": "Fire shader",
	"description": "Fire shader after @febucci",
	"model": "nothing"
}
*/`
    },
    glitch: {
      label: 'Glitch',
      source: `//SHADERTOY PORT FIX
#pragma header
vec2 uv = openfl_TextureCoordv.xy;
vec2 fragCoord = openfl_TextureCoordv*openfl_TextureSize;
vec2 iResolution = openfl_TextureSize;
uniform float iTime;
#define iChannel0 bitmap
#define texture flixel_texture2D
#define fragColor gl_FragColor
#define mainImage main
//****MAKE SURE TO remove the parameters from mainImage.
//SHADERTOY PORT FIX

uniform bool enabled;
float hash(vec2 p) {
	float h = dot(p,vec2(127.1,311.7));
	return -1.0 + 2.0*fract(sin(h)*43758.5453123);
}

float noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);

	vec2 u = f*f*(3.0-2.0*f);

	return mix(mix(hash( i + vec2(0.0,0.0) ), 
		hash( i + vec2(1.0,0.0) ), u.x),
	mix( hash( i + vec2(0.0,1.0) ), 
		hash( i + vec2(1.0,1.0) ), u.x), u.y);
}

float noise(vec2 p, int oct) {
	mat2 m = mat2( 1.6,  1.2, -1.2,  1.6 );
	float f  = 0.0;

	for(int i = 1; i < 3; i++){
		float mul = 1.0/pow(2.0, float(i));
		f += mul*noise(p); 
		p = m*p;
	}

	return f;
}

void mainImage()
{
    if (!enabled) {
        gl_FragColor = flixel_texture2D(bitmap, uv);
        return;
    }
	vec2 uv = fragCoord.xy / iResolution.xy;

     float glitch = pow(cos(iTime*0.5)*1.0, 0.0);
    
    
    if(noise(iTime+vec2(0, 0))*glitch > 0.70){
		uv.y = mod(uv.y+noise(vec2(iTime*1.0, 0)), 1.0);
	}


	vec2 hp = vec2(0.0, uv.y);
	float nh = noise(hp*1.0+iTime*1.0, 3) * (noise(hp+iTime*0.3)*0.3);
	nh += noise(hp*100.0+iTime*10.0, 1)*0.02;
	float rnd = 0.0;
	if(glitch > 0.0){
		rnd = hash(uv);
		if(glitch < 1.0){
			rnd *= glitch;
		}
	}
	nh *= glitch + rnd;
	float r = texture(iChannel0, uv+vec2(nh, 0.08)*nh).r;
	float g = texture(iChannel0, uv+vec2(nh-0.07, 0.0)*nh).g;
	float b = texture(iChannel0, uv+vec2(nh, 0.0)*nh).b;

	vec3 col = vec3(r, g, b);
	fragColor = vec4(col.rgb, flixel_texture2D(bitmap, uv).a);
}`
    }
  };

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

  /** Quita comentarios sin perder saltos de línea. */
  function stripComments(src) {
    const out = [];
    let i = 0;
    const n = src.length;
    while (i < n) {
      const c = src[i];
      const d = src[i + 1];
      if (c === '/' && d === '/') {
        while (i < n && src[i] !== '\n') i++;
        continue;
      }
      if (c === '/' && d === '*') {
        i += 2;
        while (i < n && !(src[i] === '*' && src[i + 1] === '/')) {
          if (src[i] === '\n') out.push('\n');
          i++;
        }
        i += 2;
        continue;
      }
      out.push(c);
      i++;
    }
    return out.join('');
  }

  function braceDelta(line) {
    let d = 0;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '{') d++;
      else if (c === '}') d--;
    }
    return d;
  }

  function refsDynamic(expr, dynamic) {
    const ids = expr.match(/[A-Za-z_]\w*/g) || [];
    return ids.some((id) => dynamic.has(id));
  }

  /** Constantes: const y #define numérico. */
  function collectConstants(src) {
    const names = new Set();
    let m;
    const defRe = /^[ \t]*#define[ \t]+([A-Za-z_]\w*)[ \t]+[-0-9.]+[ \t]*$/gm;
    while ((m = defRe.exec(src))) names.add(m[1]);
    const constRe = /\bconst\s+(?:highp\s+|mediump\s+|lowp\s+)?(?:int|float|uint)\s+([A-Za-z_]\w*)\s*=/g;
    while ((m = constRe.exec(src))) names.add(m[1]);
    return names;
  }

  function isConstExpr(expr, constants) {
    const e = expr.trim();
    if (!e) return true;
    if (!/[A-Za-z_]/.test(e)) return true;
    const ids = e.match(/[A-Za-z_]\w*/g) || [];
    return ids.every((id) => constants.has(id));
  }

  /** for con tope no constante → tope fijo + break. */
  function fixDynamicLoops(src, constants) {
    const loopRe = /for\s*\(\s*(?:highp\s+|mediump\s+|lowp\s+)?int\s+([A-Za-z_]\w*)\s*=\s*([^;]+)\s*;([^;]*);([^)]*)\)\s*\{/g;
    return src.replace(loopRe, (full, idx, init, cond, iter) => {
      const c = cond.trim();
      if (!c) return full;
      const parts = c.split(/(?:<=|>=|==|!=|<|>)/);
      if (parts.length !== 2) return full;
      const idxRe = new RegExp('\\b' + idx + '\\b');
      const left = parts[0].trim();
      const right = parts[1].trim();
      let bound;
      if (idxRe.test(left) && !idxRe.test(right)) bound = right;
      else if (!idxRe.test(left) && idxRe.test(right)) bound = left;
      else return full;
      if (isConstExpr(bound, constants)) return full;

      const decreasing = /--|-=/.test(iter);
      const guard = decreasing ? idx + ' > -4096' : idx + ' < 4096';
      return 'for (int ' + idx + ' = ' + init.trim() + '; ' + guard + '; ' + iter.trim() +
        ') { if (!(' + c + ')) break;';
    });
  }

  /** Globales inicializadas con uniforms → dentro de main(). */
  function hoistGlobals(src) {
    const clean = stripComments(src);
    const cleanLines = clean.split('\n');
    const lines = src.split('\n');

    const dynamic = new Set([
      'openfl_TextureCoordv', 'openfl_TextureSize', 'openfl_ColorMultiplier',
      'iTime', 'bitmap', 'iChannel0', 'iChannel1', 'iChannel2', 'iChannel3'
    ]);
    const declRe = /\b(?:uniform|varying|attribute)\s+(?:(?:highp|mediump|lowp)\s+)?\w+\s+([A-Za-z_]\w*)/g;
    let m;
    while ((m = declRe.exec(clean))) dynamic.add(m[1]);

    const declLine = /^[ \t]*(?:(?:highp|mediump|lowp)\s+)?(vec2|vec3|vec4|float|int|bool|mat2|mat3|mat4|ivec2|ivec3|ivec4)\s+([A-Za-z_]\w*)\s*=\s*([^;]+);[ \t]*$/;
    const assignments = [];
    const out = [];
    let depth = 0;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const cleanLine = cleanLines[i] || '';
      if (depth === 0 && !/^[ \t]*#/.test(cleanLine)) {
        const mm = declLine.exec(line);
        if (mm && refsDynamic(mm[3], dynamic)) {
          assignments.push(mm[2] + ' = ' + mm[3].trim() + ';');
          dynamic.add(mm[2]);
          out.push(mm[1] + ' ' + mm[2] + ';');
          continue;
        }
      }
      out.push(line);
      depth += braceDelta(cleanLine);
      if (depth < 0) depth = 0;
    }

    return { body: out.join('\n'), assignments: assignments };
  }

  /* int ↔ float: conversión explícita para GLSL ES. */
  const GL_SCALAR = {
    int: 'int', uint: 'int', ivec2: 'int', ivec3: 'int', ivec4: 'int',
    uvec2: 'int', uvec3: 'int', uvec4: 'int',
    float: 'float', vec2: 'float', vec3: 'float', vec4: 'float',
    mat2: 'float', mat3: 'float', mat4: 'float'
  };

  const FLOAT_FUNCS = new Set([
    'clamp', 'mix', 'step', 'smoothstep', 'min', 'max', 'pow', 'mod', 'abs',
    'sign', 'floor', 'ceil', 'fract', 'round', 'trunc', 'sqrt', 'inversesqrt',
    'exp', 'exp2', 'log', 'log2', 'sin', 'cos', 'tan', 'asin', 'acos', 'atan',
    'sinh', 'cosh', 'tanh', 'dot', 'cross', 'length', 'distance', 'normalize',
    'reflect', 'refract', 'faceforward'
  ]);

  function tokenize(line) {
    const re = /([A-Za-z_]\w*)|(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][-+]?[0-9]+)?|(<<|>>|<=|>=|==|!=|&&|\|\||\+\+|--|\+=|-=|\*=|\/=|[-+*\/%<>=!&|^~?:,;(){}\[\].])/g;
    const out = [];
    let m;
    while ((m = re.exec(line))) {
      const isNum = !m[1] && !m[2];
      out.push({
        text: m[0],
        start: m.index,
        end: m.index + m[0].length,
        kind: m[1] ? 'id' : isNum ? 'num' : 'op'
      });
    }
    return out;
  }

  /** Nombre → int | float. */
  function collectTypes(src) {
    const types = new Map();
    const clean = stripComments(src);
    // tipos del encabezado
    for (const name of ['openfl_TextureSize', 'openfl_TextureCoordv', 'iResolution', 'iChannelResolution', 'camPos', 'camSize', 'camZoom']) {
      types.set(name, 'float');
    }
    const decl = /\b(int|uint|float|bool|vec2|vec3|vec4|ivec2|ivec3|ivec4|uvec2|uvec3|uvec4|mat2|mat3|mat4)\s+([A-Za-z_]\w*)/g;
    let m;
    while ((m = decl.exec(clean))) {
      if (!types.has(m[2])) types.set(m[2], GL_SCALAR[m[1]] || 'float');
    }
    const def = /^[ \t]*#define[ \t]+([A-Za-z_]\w*)[ \t]+(-?[0-9.]+)[ \t]*$/gm;
    while ((m = def.exec(clean))) {
      types.set(m[1], /^-?[0-9]+$/.test(m[2]) ? 'int' : 'float');
    }
    return types;
  }

  function matchingOpen(toks, closeIdx) {
    const close = toks[closeIdx].text;
    const open = close === ')' ? '(' : '[';
    let d = 0;
    for (let k = closeIdx; k >= 0; k--) {
      if (toks[k].text === close) d++;
      else if (toks[k].text === open) { d--; if (d === 0) return k; }
    }
    return -1;
  }

  function matchingClose(toks, openIdx) {
    const open = toks[openIdx].text;
    const close = open === '(' ? ')' : ']';
    let d = 0;
    for (let k = openIdx; k < toks.length; k++) {
      if (toks[k].text === open) d++;
      else if (toks[k].text === close) { d--; if (d === 0) return k; }
    }
    return -1;
  }

  /** Tipo de una expresión entre tokens. */
  function exprType(toks, from, to, types) {
    let seenInt = false;
    let unknown = false;
    for (let k = from; k <= to; k++) {
      const t = toks[k];
      if (t.kind === 'num') {
        if (/^[0-9]+$/.test(t.text)) seenInt = true;
        else return 'float';
      } else if (t.kind === 'id') {
        if (GL_SCALAR[t.text]) return GL_SCALAR[t.text] === 'int' ? 'int' : 'float';
        const ty = types.get(t.text);
        if (ty === 'float') return 'float';
        if (ty === 'int') seenInt = true;
        else if (!toks[k + 1] || toks[k + 1].text === '(') return 'float';
        else unknown = true;
      }
    }
    if (unknown) return 'unknown';
    return seenInt ? 'int' : 'unknown';
  }

  /** Operando que termina o empieza en idx. */
  function operandAt(toks, idx, types) {
    const t = toks[idx];
    if (!t) return null;
    const prev = toks[idx - 1];
    if (prev && prev.text === '.') {
      const base = toks[idx - 2];
      if (!base || base.kind !== 'id') return null;
      const ty = GL_SCALAR[base.text] || types.get(base.text);
      if (!ty) return null;
      return { type: ty, start: base.start, end: t.end, literal: false };
    }
    if (t.kind === 'num') {
      const isInt = /^[0-9]+$/.test(t.text);
      return { type: isInt ? 'int' : 'float', start: t.start, end: t.end, literal: isInt };
    }
    if (t.kind === 'id') {
      if (GL_SCALAR[t.text]) {
        return { type: GL_SCALAR[t.text] === 'int' ? 'int' : 'float', start: t.start, end: t.end, literal: false };
      }
      const ty = types.get(t.text);
      if (!ty) return null;
      return { type: ty, start: t.start, end: t.end, literal: false };
    }
    // color[0]: tipo escalar del contenedor
    if (t.text === ']') {
      const open = matchingOpen(toks, idx);
      if (open < 0) return null;
      const base = toks[open - 1];
      if (!base || base.kind !== 'id') return null;
      const ty = GL_SCALAR[base.text] || types.get(base.text);
      if (!ty) return null;
      return { type: ty, start: base.start, end: t.end, literal: false };
    }
    if (t.text === ')') {
      const open = matchingOpen(toks, idx);
      if (open < 0) return null;
      const before = toks[open - 1];
      if (before && before.kind === 'id') {
        const ret = GL_SCALAR[before.text] || types.get(before.text);
        if (!ret) return null;
        return { type: ret, start: before.start, end: t.end, literal: false };
      }
      const inner = exprType(toks, open + 1, idx - 1, types);
      if (inner === 'unknown') return null;
      return { type: inner, start: t.start, end: t.end, literal: false };
    }
    if (t.text === '(') {
      const close = matchingClose(toks, idx);
      if (close < 0) return null;
      const inner = exprType(toks, idx + 1, close - 1, types);
      if (inner === 'unknown') return null;
      return { type: inner, start: t.start, end: toks[close].end, literal: false };
    }
    return null;
  }

  function applyEdits(line, edits) {
    if (!edits.length) return line;
    const seen = new Set();
    const uniq = [];
    for (const e of edits) {
      const key = e.start + ':' + e.end;
      if (seen.has(key)) continue;
      seen.add(key);
      uniq.push(e);
    }
    uniq.sort((a, b) => b.start - a.start);
    let out = line;
    for (const e of uniq) {
      const text = out.slice(e.start, e.end);
      let rep;
      if (e.literal) rep = text + '.';
      else if (e.vecInt) rep = 'vec' + e.vecInt + '(' + text + ')';
      else if (e.cast === 'int') rep = 'int(' + text + ')';
      else if (e.cast && /^vec[234]$/.test(e.cast)) rep = e.cast + '(float(' + text + '))';
      else rep = 'float(' + text + ')';
      out = out.slice(0, e.start) + rep + out.slice(e.end);
    }
    return out;
  }

  /** Tipo esperado del argumento. */
  function expectedParam(sigs, name, arity, a) {
    const list = sigs && sigs.get(name);
    if (!list) return null;
    const fitting = list.filter((p) => p.length === arity);
    if (!fitting.length) return null;
    let kind = null;
    for (const p of fitting) {
      const k = p[a];
      if (k !== 'int' && k !== 'float') return null;
      if (kind === null) kind = k;
      else if (kind !== k) return null; // sobrecargas ambiguas: mejor no tocar
    }
    return kind;
  }

  /** Operando completo de un argumento. */
  function argOperand(toks, a, b, types) {
    const start = toks[a];
    if (start.kind === 'id' && toks[a + 1] && toks[a + 1].text === '.' && toks[b] && toks[b].kind === 'id') {
      const ty = GL_SCALAR[start.text] || types.get(start.text);
      return ty ? { type: ty, start: start.start, end: toks[b].end, literal: false } : null;
    }
    const o = operandAt(toks, a, types);
    if (!o || o.end !== toks[b].end) return null;
    return o;
  }

  /** Conversiones int/float en argumentos. */
  function argEdits(toks, types, sigs) {
    const edits = [];
    for (let i = 0; i < toks.length - 1; i++) {
      const t = toks[i];
      const known = FLOAT_FUNCS.has(t.text) || !!(sigs && sigs.has(t.text));
      if (t.kind !== 'id' || !known) continue;
      if (toks[i + 1].text !== '(') continue;
      const close = matchingClose(toks, i + 1);
      if (close < 0) continue;
      const commas = [];
      let depth = 0;
      for (let k = i + 2; k < close; k++) {
        const tk = toks[k];
        if (tk.text === '(' || tk.text === '[') depth++;
        else if (tk.text === ')' || tk.text === ']') depth--;
        else if (tk.text === ',' && depth === 0) commas.push(k);
      }
      const starts = [i + 2].concat(commas.map((c) => c + 1));
      const ends = commas.map((c) => c - 1).concat([close - 1]);
      if (starts[0] > ends[0]) continue; // sin argumentos
      for (let a = 0; a < starts.length; a++) {
        const o = argOperand(toks, starts[a], ends[a], types);
        if (!o) continue;
        const want = expectedParam(sigs, t.text, starts.length, a) ||
          (FLOAT_FUNCS.has(t.text) ? 'float' : null);
        if (want === 'float' && o.type === 'int') { o.cast = 'float'; edits.push(o); }
        else if (want === 'int' && o.type === 'float') { o.cast = 'int'; edits.push(o); }
      }
    }
    return edits;
  }

  /** Nombre → firmas. */
  function collectSignatures(src) {
    const sigs = new Map();
    const clean = stripComments(String(src).replace(/\r\n?/g, '\n'));
    const re = /\b(?:void|bool|int|uint|float|vec2|vec3|vec4|ivec2|ivec3|ivec4|uvec2|uvec3|uvec4|mat2|mat3|mat4)\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*\{/g;
    let m;
    while ((m = re.exec(clean))) {
      const params = m[2].trim() ? m[2].split(',').map((p) => {
        const text = p.trim().replace(/^(?:(?:const|in|out|inout|lowp|mediump|highp)\s+)+/, '');
        const head = /^([A-Za-z_]\w*)/.exec(text);
        return head ? (GL_SCALAR[head[1]] || 'float') : 'unknown';
      }) : [];
      if (!sigs.has(m[1])) sigs.set(m[1], []);
      sigs.get(m[1]).push(params);
    }
    return sigs;
  }

  /** Tipos por línea, con alcance de bloque. */
  function scopeTypes(src) {
    const lines = stripComments(String(src).replace(/\r\n?/g, '\n')).split('\n');
    const header = new Map([
      ['openfl_TextureSize', 'float'], ['openfl_TextureCoordv', 'float'],
      ['iResolution', 'float'], ['iChannelResolution', 'float'],
      ['camPos', 'float'], ['camSize', 'float'], ['camZoom', 'float']
    ]);
    const defines = new Map(header);
    const defRe = /^[ \t]*#define[ \t]+([A-Za-z_]\w*)[ \t]+(-?[0-9.]+)[ \t]*$/gm;
    let dm;
    while ((dm = defRe.exec(lines.join('\n')))) {
      defines.set(dm[1], /^-?[0-9]+$/.test(dm[2]) ? 'int' : 'float');
    }
    const frames = [new Map(defines)];
    const out = [];
    let depth = 0;
    for (const line of lines) {
      const closes = (line.match(/\}/g) || []).length;
      const opens = (line.match(/\{/g) || []).length;
      for (let k = 0; k < closes && depth > 0; k++) depth--;
      frames.length = depth + 1;
      if (!frames[depth]) frames[depth] = new Map();
      const decl = /\b(int|uint|float|bool|vec2|vec3|vec4|ivec2|ivec3|ivec4|uvec2|uvec3|uvec4|mat2|mat3|mat4)\s+([A-Za-z_]\w*)/g;
      let m;
      while ((m = decl.exec(line))) {
        if (!frames[depth].has(m[2])) frames[depth].set(m[2], GL_SCALAR[m[1]] || 'float');
      }
      const merged = new Map(defines);
      for (let d = 0; d <= depth; d++) if (frames[d]) frames[d].forEach((v, k2) => merged.set(k2, v));
      out.push(merged);
      for (let k = 0; k < opens; k++) {
        depth++;
        if (!frames[depth]) frames[depth] = new Map();
      }
    }
    return out;
  }

  /** Swizzle: el operando real es .xy. */
  function withSwizzle(toks, idx, o) {
    if (!o) return null;
    const t = toks[idx];
    const dot = toks[idx + 1];
    const swz = toks[idx + 2];
    if (t && t.kind === 'id' && dot && dot.text === '.' && swz && swz.kind === 'id' && /^[xyzwrgba]{1,4}$/.test(swz.text)) {
      o.end = swz.end;
    }
    return o;
  }

  /** Enteros junto a un operador float. */
  function opEdits(toks, types) {
    const BIN = ['*', '/', '+', '-', '<', '>', '<=', '>=', '==', '!='];
    const edits = [];
    for (let i = 1; i < toks.length - 1; i++) {
      const t = toks[i];
      if (t.kind !== 'op' || BIN.indexOf(t.text) < 0) continue;
      const prev = toks[i - 1];
      const unary = (t.text === '-' || t.text === '+') && prev.kind === 'op' && ')]'.indexOf(prev.text) < 0;
      if (unary) continue;
      const left = withSwizzle(toks, i - 1, operandAt(toks, i - 1, types));
      const right = withSwizzle(toks, i + 1, operandAt(toks, i + 1, types));
      if (!left || !right) continue;
      if (left.type === 'int' && right.type === 'float') { left.cast = 'float'; edits.push(left); }
      else if (left.type === 'float' && right.type === 'int') { right.cast = 'float'; edits.push(right); }
    }
    return edits;
  }

  /** Asignaciones int → float (=, +=, -=, *=, /=). */
  function assignEdits(toks, types) {
    const ASSIGN = ['=', '+=', '-=', '*=', '/='];
    const edits = [];
    for (let i = 1; i < toks.length; i++) {
      const t = toks[i];
      if (t.kind !== 'op' || ASSIGN.indexOf(t.text) < 0) continue;
      const left = operandAt(toks, i - 1, types);
      if (!left || left.type !== 'float') continue;

      // fin de la expresión
      let end = -1;
      let depth = 0;
      for (let k = i + 1; k < toks.length; k++) {
        const tk = toks[k];
        if (tk.text === '(' || tk.text === '[') depth++;
        else if (tk.text === ')' || tk.text === ']') {
          if (depth === 0) { end = k; break; }
          depth--;
        } else if (depth === 0 && (tk.text === ';' || tk.text === ',')) { end = k; break; }
      }
      if (end <= i + 1) continue;
      const rhsType = exprType(toks, i + 1, end - 1, types);
      if (rhsType !== 'int' && rhsType !== 'float') continue;

      // una declaración manda sobre el mapa
      let lhsType = left.type;
      let base = i - 1;
      let swz = '';
      if (toks[base - 1] && toks[base - 1].text === '.') {
        swz = toks[base].text; // `pos.xy = ...`
        base -= 2;
      }
      const before = toks[base - 1];
      if (before && GL_SCALAR[before.text]) lhsType = GL_SCALAR[before.text];

      let cast = null;
      if (lhsType === 'float' && rhsType === 'int') {
        cast = 'float';
        // el destino manda
        if (/^[xyzwrgba]{2,4}$/.test(swz)) {
          if (t.text === '=') cast = 'vec' + swz.length;
        } else if (t.text === '=' && before && /^vec[234]$/.test(before.text)) {
          cast = before.text;
        }
      } else if (lhsType === 'int' && rhsType === 'float') {
        cast = 'int';
      }
      if (!cast) continue;

      const first = toks[i + 1];
      const single = end === i + 2 && first.kind === 'num' && /^[0-9]+$/.test(first.text);
      edits.push({
        type: rhsType,
        start: first.start,
        end: toks[end - 1].end,
        literal: single && cast === 'float',
        cast: cast
      });
    }
    return edits;
  }

  /** Dimensión de los ivecN/uvecN. */
  function vectorIntDims(src) {
    const dims = new Map();
    const clean = stripComments(String(src).replace(/\r\n?/g, '\n'));
    const re = /\b[ui]vec([234])\s+([A-Za-z_]\w*)/g;
    let m;
    while ((m = re.exec(clean))) dims.set(m[2], Number(m[1]));
    return dims;
  }

  /** Argumentos en llamadas de varias líneas. */
  function multilineCallEdits(toks, sigs, text) {
    const edits = [];
    if (!sigs || !sigs.size) return edits;
    const lineStart = [0];
    for (let i = 0; i < text.length; i++) if (text[i] === '\n') lineStart.push(i + 1);
    const lineOf = (off) => {
      let lo = 0;
      let hi = lineStart.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (lineStart[mid] <= off) lo = mid; else hi = mid - 1;
      }
      return lo;
    };
    for (let i = 0; i < toks.length - 1; i++) {
      const t = toks[i];
      if (t.kind !== 'id' || !sigs.has(t.text) || !toks[i + 1] || toks[i + 1].text !== '(') continue;
      const close = matchingClose(toks, i + 1);
      if (close < 0) continue;
      if (lineOf(t.start) === lineOf(toks[close].start)) continue; // de una línea: lo ve el pase normal
      const commas = [];
      let depth = 0;
      for (let k = i + 2; k < close; k++) {
        const tk = toks[k];
        if (tk.text === '(' || tk.text === '[') depth++;
        else if (tk.text === ')' || tk.text === ']') depth--;
        else if (tk.text === ',' && depth === 0) commas.push(k);
      }
      const starts = [i + 2].concat(commas.map((c) => c + 1));
      const ends = commas.map((c) => c - 1).concat([close - 1]);
      if (starts[0] > ends[0]) continue;
      for (let a = 0; a < starts.length; a++) {
        const one = toks[starts[a]];
        if (!one || ends[a] !== starts[a] || one.kind !== 'num' || !/^[0-9]+$/.test(one.text)) continue;
        if (expectedParam(sigs, t.text, starts.length, a) !== 'float') continue;
        edits.push({ type: 'int', start: one.start, end: one.end, literal: true, cast: 'float' });
      }
    }
    return edits;
  }

  /** { src, count } con las conversiones, o null. */
  function fixIntFloatMix(src) {
    const text = String(src).replace(/\r\n?/g, '\n');
    const sigs = collectSignatures(text);
    // primero las llamadas de varias líneas
    const multi = multilineCallEdits(tokenize(text), sigs, text);
    const work = multi.length ? applyEdits(text, multi) : text;
    const scoped = scopeTypes(work);
    const vecDims = vectorIntDims(work);
    const vecIntFix = (edits, code) => edits.map((e) => {
      const raw = code.slice(e.start, e.end);
      const dim = /^[A-Za-z_]\w*$/.test(raw) ? vecDims.get(raw) : 0;
      if (!dim || e.cast !== 'float') return e;
      const c = Object.assign({}, e, { cast: null, vecInt: dim, literal: false });
      return c;
    });
    let count = multi.length;
    const lines = work.split('\n').map((line, li) => {
      const types = scoped[li] || new Map();
      if (!line || /^[ \t]*#/.test(line) || /\b0[xX][0-9a-fA-F]/.test(line)) return line;
      const cut = line.indexOf('//');
      const code = cut >= 0 ? line.slice(0, cut) : line;
      const tail = cut >= 0 ? line.slice(cut) : '';
      const noLogic = code.replace(/&&/g, ' ').replace(/\|\|/g, ' ');
      if (/[%&|^]|<<|>>/.test(noLogic)) return line; // bit a bit: float no sirve
      // float x = 1: el literal tiene que ser float
      const declFixed = code.replace(/\bfloat(\s+[A-Za-z_]\w*\s*=\s*)(-?\d+)(\s*;)/g,
        (all, mid, num, semi) => 'float' + mid + num + '.0' + semi);
      const toks = tokenize(declFixed);
      if (!toks.length) return line;
      const withArgs = applyEdits(declFixed, vecIntFix(argEdits(toks, types, sigs), declFixed));
      const withOps = applyEdits(withArgs, vecIntFix(opEdits(tokenize(withArgs), types), withArgs));
      const withAssign = applyEdits(withOps, assignEdits(tokenize(withOps), types));
      if (withAssign === code) return line;
      count++;
      return withAssign + tail;
    });
    return count ? { src: lines.join('\n'), count: count } : null;
  }

  /** Valor por defecto de un uniform. */
  function parseUniformDefault(type, text) {
    // vec3(1.0): el nombre del constructor no es un valor
    const t = String(text).trim().replace(/\b[iu]?vec[234]\s*\(/g, '(').replace(/\bmat[234]\s*\(/g, '(');
    const nums = (t.match(/-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) || []).map(Number);
    const size = type === 'vec2' ? 2 : type === 'vec3' ? 3 : type === 'vec4' ? 4 : 0;
    if (!nums.length) {
      if (/true/.test(t)) return size ? new Array(size).fill(1) : 1;
      if (/false/.test(t)) return size ? new Array(size).fill(0) : 0;
      return undefined;
    }
    if (!size) return /int|bool/.test(type) ? Math.round(nums[0]) : nums[0];
    if (nums.length === 1) return new Array(size).fill(nums[0]);
    return nums.slice(0, size);
  }

  /** uniform float x = 0.5: se saca el inicializador. */
  function stripUniformDefaults(src, defaults) {
    return src.split('\n').map((line) => {
      const m = /^([ \t]*uniform[ \t]+)((?:(?:lowp|mediump|highp)[ \t]+)?)(\w+)[ \t]+([A-Za-z_]\w*)[ \t]*=[ \t]*([^;]+);(.*)$/.exec(line);
      if (!m) return line;
      const val = parseUniformDefault(m[3], m[5]);
      if (defaults && defaults[m[4]] === undefined && val !== undefined) defaults[m[4]] = val;
      return m[1] + m[2] + m[3] + ' ' + m[4] + ';' + m[6];
    }).join('\n');
  }

  /** Expande un .frag. */
  function preprocess(src, es3, defaults, vertVaryings) {
    const vertOut = new Map((vertVaryings || []).map((v) => [v.name, v.type]));
    let body = String(src).replace(/\r\n?/g, '\n');
    body = body.replace(/^[ \t]*#pragma[ \t]+header[ \t]*$/gm, '');
    // directivas que resuelve el estudio
    body = body.replace(/^[ \t]*#version[^\n]*$/gm, '');
    body = body.replace(/^[ \t]*#(?:include|import)[^\n]*$/gm, '');
    body = body.replace(/^[ \t]*#pragma[ \t]+opengl[ \t]*$/gm, '');
    body = stripUniformDefaults(body, defaults);
    // ES 3.00: loops con tope no constante
    if (!es3) body = fixDynamicLoops(body, collectConstants(body));
    const hoisted = hoistGlobals(body);
    body = hoisted.body;

    const has = (re) => re.test(body);
    const head = [];
    const tail = [];
    head.push('#ifdef GL_FRAGMENT_PRECISION_HIGH');
    head.push('precision highp float;');
    head.push('#else');
    head.push('precision mediump float;');
    head.push('#endif');

    if (!vertOut.has('openfl_TextureCoordv') && !has(/(?:varying|in)\s+(?:lowp\s+|mediump\s+|highp\s+)?vec2\s+openfl_TextureCoordv/)) {
      head.push(es3 ? 'in vec2 openfl_TextureCoordv;' : 'varying vec2 openfl_TextureCoordv;');
    }
    if (!has(/uniform\s+(?:lowp\s+|mediump\s+|highp\s+)?vec2\s+openfl_TextureSize/)) {
      head.push('uniform vec2 openfl_TextureSize;');
    }
    if (!has(/uniform\s+(?:lowp\s+|mediump\s+|highp\s+)?sampler2D\s+bitmap/)) {
      head.push('uniform sampler2D bitmap;');
    }
    if (!es3 && /\bflixel_texture2D\b/.test(body) && !/#define\s+flixel_texture2D/.test(body)) {
      head.push('#define flixel_texture2D texture2D');
    }
    if (/\biTime\b/.test(body) && !/uniform\s+(?:lowp\s+|mediump\s+|highp\s+)?float\s+iTime/.test(body)) {
      head.push('uniform float iTime;');
    }
    if (/\biTimeDelta\b/.test(body) && !/uniform\s+(?:lowp\s+|mediump\s+|highp\s+)?float\s+iTimeDelta/.test(body)) {
      head.push('uniform float iTimeDelta;');
    }
    // iMouse: centro del lienzo
    if (/\biMouse\b/.test(body) && !/uniform\s+(?:lowp\s+|mediump\s+|highp\s+)?vec4\s+iMouse/.test(body)) {
      head.push('uniform vec4 iMouse;');
    }
    // cámara = cuadro entero
    const definesCam = /\bvec2\s+getCamPos\s*\(/.test(body) || /\bvec2\s+camToOg\s*\(/.test(body);
    if (/\b(?:getCamPos|camToOg|textureCam)\b/.test(body) && !definesCam) {
      const tex = es3 ? 'texture' : 'texture2D';
      head.push('uniform vec4 _camSize;');
      head.push('float mapCam(float v, float inMin, float inMax, float outMin, float outMax) {');
      head.push('  return outMin + (v - inMin) * (outMax - outMin) / (inMax - inMin);');
      head.push('}');
      head.push('vec4 camRect() { return _camSize / vec4(openfl_TextureSize, openfl_TextureSize); }');
      head.push('vec2 getCamPos(vec2 pos) {');
      head.push('  vec4 r = camRect();');
      head.push('  return vec2(mapCam(pos.x, r.x, r.x + r.z, 0.0, 1.0), mapCam(pos.y, r.y, r.y + r.w, 0.0, 1.0));');
      head.push('}');
      head.push('vec2 camToOg(vec2 pos) {');
      head.push('  vec4 r = camRect();');
      head.push('  return vec2(mapCam(pos.x, 0.0, 1.0, r.x, r.x + r.z), mapCam(pos.y, 0.0, 1.0, r.y, r.y + r.w));');
      head.push('}');
      head.push('vec4 textureCam(sampler2D tex, vec2 pos) { return ' + tex + '(tex, camToOg(pos)); }');
    }
    // encabezado de Flixel: valores neutros
    const typed = (name) => new RegExp('\\b(?:lowp\\s+|mediump\\s+|highp\\s+)?(?:float|vec2|vec3|vec4|int|bool)\\s+' + name + '\\b').test(body);
    const injected = new Set();
    const need = (name, type) => {
      if (injected.has(name) || typed(name) || vertOut.has(name)) return;
      injected.add(name);
      head.push('uniform ' + type + ' ' + name + ';');
    };
    const colorVars = [['openfl_ColorMultiplierv', 'vec4'], ['openfl_ColorOffsetv', 'vec4']];
    if (/\bopenfl_Alphav\b/.test(body)) need('openfl_Alphav', 'float');
    for (const [n, t] of colorVars) {
      if (new RegExp('\\b' + n + '\\b').test(body)) need(n, t);
    }
    // banderas de V-Slice: false
    for (const n of ['hasTransform', 'hasColorTransform', 'hasColorOffset']) {
      if (new RegExp('\\b' + n + '\\b').test(body) && !typed(n)) head.push('const bool ' + n + ' = false;');
    }
    // map(): helper de Psych
    if (/\bmap\s*\(/.test(body) && !/\b(?:float|vec[234])\s+map\s*\(/.test(body)) {
      head.push('float map(float v, float inMin, float inMax, float outMin, float outMax) {');
      head.push('  return outMin + (v - inMin) * (outMax - outMin) / (inMax - inMin);');
      head.push('}');
    }
    // applyFlixelEffects
    if (/\bapplyFlixelEffects\s*\(/.test(body) && !/\bvec4\s+applyFlixelEffects\s*\(/.test(body)) {
      need('openfl_Alphav', 'float');
      for (const [n, t] of colorVars) need(n, t);
      head.push('vec4 applyFlixelEffects(vec4 c) {');
      head.push('  vec4 r = clamp(c * openfl_ColorMultiplierv + openfl_ColorOffsetv, 0.0, 1.0);');
      head.push('  return vec4(r.rgb * openfl_Alphav, r.a * openfl_Alphav);');
      head.push('}');
    }
    // post-proceso de V-Slice: identidad
    if (/\buCameraBounds\b/.test(body)) need('uCameraBounds', 'vec4');
    if (/\buFrameBounds\b/.test(body)) need('uFrameBounds', 'vec4');
    if (/\buScreenResolution\b/.test(body)) need('uScreenResolution', 'vec2');
    if (/\b(?:screenCoord|screenToWorld|worldToScreen|screenToFrame|screenToBitmap|sampleBitmapScreen|sampleBitmapWorld)\b/.test(body)) {
      // helpers: los dos uniforms
      need('uCameraBounds', 'vec4');
      need('uFrameBounds', 'vec4');
      // screenCoord del vertex shader
      if (!vertOut.has('screenCoord') && !/\bvec2\s+screenCoord\b/.test(body)) head.push(es3 ? 'in vec2 screenCoord;' : 'varying vec2 screenCoord;');
      const tex = es3 ? 'texture' : 'texture2D';
      // declarados antes, definidos después
      const helpers = [
        ['screenToWorld',
          'vec2 screenToWorld(vec2 p) { return vec2(uCameraBounds.x + p.x * (uCameraBounds.z - uCameraBounds.x), uCameraBounds.y + p.y * (uCameraBounds.w - uCameraBounds.y)); }'],
        ['worldToScreen',
          'vec2 worldToScreen(vec2 p) { return vec2((p.x - uCameraBounds.x) / (uCameraBounds.z - uCameraBounds.x), (p.y - uCameraBounds.y) / (uCameraBounds.w - uCameraBounds.y)); }'],
        ['screenToFrame',
          'vec2 screenToFrame(vec2 p) { return vec2((clamp(p.x, uFrameBounds.x, uFrameBounds.z) - uFrameBounds.x) / (uFrameBounds.z - uFrameBounds.x), (clamp(p.y, uFrameBounds.y, uFrameBounds.w) - uFrameBounds.y) / (uFrameBounds.w - uFrameBounds.y)); }'],
        ['screenToBitmap',
          'vec2 screenToBitmap(vec2 p) { return p * (openfl_TextureCoordv / screenCoord); }'],
        ['sampleBitmapScreen',
          'vec4 sampleBitmapScreen(vec2 p) { return ' + tex + '(bitmap, screenToBitmap(p)); }'],
        ['sampleBitmapWorld',
          'vec4 sampleBitmapWorld(vec2 p) { return sampleBitmapScreen(worldToScreen(p)); }']
      ];
      for (const h of helpers) {
        if (new RegExp('\\bvec[234]\\s+' + h[0] + '\\s*\\(').test(body)) continue;
        head.push(h[1].slice(0, h[1].indexOf(')') + 1) + ';');
        tail.push(h[1]);
      }
    }
    if (/\bfragColor\b/.test(body) && !/#define\s+fragColor\b/.test(body)) {
      head.push('#define fragColor ' + (es3 ? 'fnfFragColor' : 'gl_FragColor'));
    }

    // salidas del .vert
    for (const [vName, vType] of vertOut) {
      if (new RegExp('\\b(?:varying|in)\\s+(?:(?:lowp|mediump|highp)\\s+)?' + vType + '\\s+' + vName + '\\b').test(body)) continue;
      head.push((es3 ? 'in ' : 'varying ') + vType + ' ' + vName + ';');
    }

    if (es3) {
      // ES 3.00: sin varying/texture2D/gl_FragColor
      body = body
        .replace(/\bvarying\b/g, 'in')
        .replace(/\bflixel_texture2D\b/g, 'texture')
        .replace(/\btexture2D\b/g, 'texture')
        .replace(/\bgl_FragColor\b/g, 'fnfFragColor');
      head.push('out vec4 fnfFragColor;');
    }

    const wrapped = hoisted.assignments.length > 0;
    const parts = [head.join('\n')];
    if (wrapped) parts.push('#define main fnfMain');
    parts.push('#line 1');
    parts.push(body);
    if (tail.length) parts.push(tail.join('\n'));
    if (wrapped) {
      parts.push('#undef main');
      parts.push('#undef mainImage');
      parts.push('void main() {');
      for (const a of hoisted.assignments) parts.push('  ' + a);
      parts.push('  fnfMain();');
      parts.push('}');
    }
    return parts.join('\n');
  }

  // 4. WebGL
  function createShader(type, src, label) {
    const gl = state.gl;
    if (state.es3 && !/^#version\s/.test(src)) src = '#version 300 es\n' + src;
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh) || 'error desconocido';
      gl.deleteShader(sh);
      throw new Error('Error compilando el ' + label + ':\n' + log);
    }
    return sh;
  }

  function buildProgram(fragSrc, vertGlsl) {
    const gl = state.gl;
    const vs = createShader(gl.VERTEX_SHADER, vertGlsl === undefined ? vertSource(state.es3) : vertGlsl, 'vertex shader');
    const fs = createShader(gl.FRAGMENT_SHADER, fragSrc, 'fragment shader');
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog) || 'error desconocido';
      gl.deleteProgram(prog);
      throw new Error('Error enlazando el programa:\n' + log);
    }
    return prog;
  }

  function collectUniforms(prog) {
    const gl = state.gl;
    const out = [];
    const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(prog, i);
      if (!info) continue;
      const name = info.name.replace(/\[0\]$/, '');
      out.push({
        name: name,
        type: info.type,
        size: info.size,
        loc: gl.getUniformLocation(prog, info.name)
      });
    }
    return out;
  }

  function bindQuad(prog, customVert) {
    const gl = state.gl;
    const custom = customVert === undefined ? (prog === state.prog && !!state.vertSource) : customVert;
    let a = state.attribs.get(prog);
    if (!a) {
      const posName = custom ? 'openfl_Position' : 'aPos';
      const uvName = custom ? 'openfl_TextureCoord' : 'aUv';
      a = {
        custom: custom,
        pos: gl.getAttribLocation(prog, posName),
        uv: gl.getAttribLocation(prog, uvName),
        flip: gl.getUniformLocation(prog, 'uFlipUv')
      };
      if (custom) {
        a.extra = [];
        const n = gl.getProgramParameter(prog, gl.ACTIVE_ATTRIBUTES);
        for (let i = 0; i < n; i++) {
          const info = gl.getActiveAttrib(prog, i);
          if (!info || info.name === posName || info.name === uvName) continue;
          a.extra.push(gl.getAttribLocation(prog, info.name));
        }
      }
      state.attribs.set(prog, a);
    }

    if (a.custom) {
      // openfl_Position en píxeles; z = 0, w = 1
      if (a.pos >= 0) {
        gl.bindBuffer(gl.ARRAY_BUFFER, state.quadPix);
        gl.enableVertexAttribArray(a.pos);
        gl.vertexAttribPointer(a.pos, 2, gl.FLOAT, false, 16, 0);
      }
      if (a.uv >= 0) {
        const flip = state.yAxis === 'flixel';
        gl.bindBuffer(gl.ARRAY_BUFFER, flip ? state.uvFlip : state.quadPix);
        gl.enableVertexAttribArray(a.uv);
        if (flip) gl.vertexAttribPointer(a.uv, 2, gl.FLOAT, false, 8, 0);
        else gl.vertexAttribPointer(a.uv, 2, gl.FLOAT, false, 16, 8);
      }
      // atributos sin buffer: 0
      for (const loc of a.extra) {
        if (loc < 0) continue;
        gl.disableVertexAttribArray(loc);
        gl.vertexAttrib1f(loc, 0);
      }
      return a;
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, state.quad);
    if (a.pos >= 0) {
      gl.enableVertexAttribArray(a.pos);
      gl.vertexAttribPointer(a.pos, 2, gl.FLOAT, false, 16, 0);
    }
    if (a.uv >= 0) {
      gl.enableVertexAttribArray(a.uv);
      gl.vertexAttribPointer(a.uv, 2, gl.FLOAT, false, 16, 8);
    }
    if (a.flip) gl.uniform1f(a.flip, state.yAxis === 'flixel' ? 1 : 0);
    return a;
  }

  function initGL() {
    // la vista es un canvas 2D con los píxeles ya compuestos
    const view = $('view');
    state.view2d = view.getContext('2d');

    const glCanvas = document.createElement('canvas');
    const attrs = {
      alpha: true,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
      antialias: false,
      depth: false,
      stencil: false
    };
    let gl = null;
    try { gl = glCanvas.getContext('webgl2', attrs); } catch (e) { gl = null; }
    if (!gl) gl = glCanvas.getContext('webgl', attrs) || glCanvas.getContext('experimental-webgl', attrs);
    if (!gl) throw new Error('Tu navegador no tiene WebGL disponible.');

    state.es3 = !!(window.WebGL2RenderingContext && gl instanceof WebGL2RenderingContext);
    state.glCanvas = glCanvas;
    state.gl = gl;

    // quad de pantalla completa
    const data = new Float32Array([
      -1, -1, 0, 0,
      1, -1, 1, 0,
      -1, 1, 0, 1,
      1, 1, 1, 1
    ]);
    state.quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, state.quad);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);

    // quad en píxeles para los .vert
    state.quadPix = gl.createBuffer();
    // uv con Y invertida
    state.uvFlip = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, state.uvFlip);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 1, 1, 1, 0, 0, 1, 0]), gl.STATIC_DRAW);

    state.imageTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, state.imageTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));

    state.progComposite = buildProgram(compositeSource(state.es3));
    state.compositeLocs = {};
    const names = ['uSrc', 'uBg', 'uBgColor', 'uBgMode', 'uAlphaMode', 'uBoost'];
    for (const n of names) state.compositeLocs[n] = gl.getUniformLocation(state.progComposite, n);

    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    resizeTargets();
  }

  function resizeTargets() {
    const gl = state.gl;
    const view = $('view');
    const W = state.W;
    const H = state.H;

    view.width = W;
    view.height = H;
    state.glCanvas.width = W;
    state.glCanvas.height = H;
    state.rawPixels = null;
    state.viewImage = null;
    state.viewStage = null;

    // quad del .vert + matriz a clip
    if (state.quadPix) {
      gl.bindBuffer(gl.ARRAY_BUFFER, state.quadPix);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
        0, 0, 0, 0,
        W, 0, 1, 0,
        0, H, 0, 1,
        W, H, 1, 1
      ]), gl.STATIC_DRAW);
    }
    state.ortho = new Float32Array([2 / W, 0, 0, 0, 0, 2 / H, 0, 0, 0, 0, 1, 0, -1, -1, 0, 1]);

    if (state.sceneTex) gl.deleteTexture(state.sceneTex);
    if (state.fbo) gl.deleteFramebuffer(state.fbo);

    state.sceneTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, state.sceneTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

    state.fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, state.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, state.sceneTex, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (!ok) throw new Error('No se pudo crear el buffer de render ' + W + '×' + H + '.');

    // textura de salida
    if (state.outTex) gl.deleteTexture(state.outTex);
    if (state.outFbo) gl.deleteFramebuffer(state.outFbo);
    state.outTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, state.outTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    state.outFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, state.outFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, state.outTex, 0);
    const okOut = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (!okOut) throw new Error('No se pudo crear la salida de ' + W + '×' + H + '.');

    refreshImageTexture();
    layoutView();
    $('statsSize').textContent = W + '×' + H;
    updateExportInfo();
  }

  /** Vuelve transparente el color elegido (borde suave). */
  function keyByColor(ctx, w, h, hex) {
    if (!w || !h) return;
    const k = hexToRgb(hex);
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    const near = 0.08;
    const far = 0.3;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue; // fuera de la imagen: no tocar
      const dr = d[i] / 255 - k[0];
      const dg = d[i + 1] / 255 - k[1];
      const db = d[i + 2] / 255 - k[2];
      const dist = Math.max(Math.abs(dr), Math.abs(dg), Math.abs(db));
      if (dist <= near) d[i + 3] = 0;
      else if (dist < far) d[i + 3] = Math.round((d[i + 3] * (dist - near)) / (far - near));
    }
    ctx.putImageData(img, 0, 0);
  }

  /** Imagen encajada (contain) al lienzo. */
  function sourceCanvas() {
    const c = state.srcCanvas || (state.srcCanvas = document.createElement('canvas'));
    if (c.width !== state.W || c.height !== state.H) {
      c.width = state.W;
      c.height = state.H;
    }
    const ctx = c.getContext('2d');
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, state.W, state.H);
    if (state.image) {
      const iw = state.image.naturalWidth || state.image.width;
      const ih = state.image.naturalHeight || state.image.height;
      if (iw && ih) {
        const s = Math.min(state.W / iw, state.H / ih);
        const dw = iw * s;
        const dh = ih * s;
        ctx.imageSmoothingEnabled = true;
        if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(state.image, (state.W - dw) / 2, (state.H - dh) / 2, dw, dh);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    if (state.key.on) keyByColor(ctx, state.W, state.H, state.key.color);
    return c;
  }

  function refreshImageTexture() {
    const gl = state.gl;
    if (!gl) return;
    const src = sourceCanvas();
    gl.bindTexture(gl.TEXTURE_2D, state.imageTex);
    // Y = 0 abajo: se da vuelta la textura
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, state.yAxis === 'shadertoy');
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  }

  // 5. Pases de dibujo
  const TIME_RE = /^(i_?time|u_?time|time|ftime|elapsed_?time|iGlobalTime)$/i;
  const IDENT2 = new Float32Array([1, 0, 0, 1]);
  const IDENT3 = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  const IDENT4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

  function setPass1Uniforms(t) {
    const gl = state.gl;
    const prog = state.prog;
    if (!prog) return;

    // iTimeDelta
    const delta = state.lastPassT === undefined ? 0 : Math.abs(t - state.lastPassT);
    state.lastPassT = t;

    let unit = 0;
    for (const u of state.uniforms) {
      const loc = u.loc;
      if (!loc) continue;
      if (u.name === 'iTimeDelta') { gl.uniform1f(loc, delta); continue; }
      // matrices de escenario: neutras
      if (u.type === gl.FLOAT_MAT4) {
        gl.uniformMatrix4fv(loc, false, u.name === 'openfl_Matrix' ? state.ortho : IDENT4);
        continue;
      }
      if (u.type === gl.FLOAT_MAT3) { gl.uniformMatrix3fv(loc, false, IDENT3); continue; }
      if (u.type === gl.FLOAT_MAT2) { gl.uniformMatrix2fv(loc, false, IDENT2); continue; }
      if (u.name === 'openfl_Alpha' || u.name === 'alpha') { gl.uniform1f(loc, 1); continue; }
      if (u.name === 'openfl_ColorMultiplier' || u.name === 'colorMultiplier') { gl.uniform4f(loc, 1, 1, 1, 1); continue; }
      if (u.name === 'openfl_ColorOffset' || u.name === 'colorOffset') { gl.uniform4f(loc, 0, 0, 0, 0); continue; }
      if (u.name === 'openfl_HasColorTransform' || u.name === 'hasColorTransform' || u.name === 'hasColorOffset' || u.name === 'hasTransform') { gl.uniform1i(loc, 0); continue; }
      if (u.name === 'screenX') { gl.uniform1f(loc, state.W / 2); continue; }
      if (u.name === 'screenY') { gl.uniform1f(loc, state.H / 2); continue; }
      if (u.name === '_camSize') { gl.uniform4f(loc, 0, 0, state.W, state.H); continue; }
      if (u.name === 'iMouse') {
        gl.uniform4f(loc, state.W * 0.5, state.H * 0.5, state.W * 0.5, state.H * 0.5);
        continue;
      }
      // valores neutros de Flixel
      if (u.name === 'openfl_Alphav') { gl.uniform1f(loc, 1); continue; }
      if (u.name === 'openfl_ColorMultiplierv') { gl.uniform4f(loc, 1, 1, 1, 1); continue; }
      if (u.name === 'openfl_ColorOffsetv') { gl.uniform4f(loc, 0, 0, 0, 0); continue; }
      // cámara = cuadro
      if (u.name === 'uCameraBounds' || u.name === 'uFrameBounds') {
        gl.uniform4f(loc, 0, 0, state.W, state.H);
        continue;
      }
      if (u.name === 'uScreenResolution') { gl.uniform2f(loc, state.W, state.H); continue; }
      if (u.type === gl.SAMPLER_2D) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, state.imageTex);
        gl.uniform1i(loc, unit);
        unit++;
        continue;
      }
      if (u.name === 'openfl_TextureSize' || u.name === 'iResolution') {
        gl.uniform2f(loc, state.W, state.H);
        continue;
      }
      if (TIME_RE.test(u.name)) {
        gl.uniform1f(loc, t);
        continue;
      }
      if (u.name === 'openfl_TextureCoordv' || u.name === 'uFlipUv') continue;

      // parámetro animado en este tiempo
      const sampled = tlSample(u.name, t);
      const v = sampled === undefined ? state.values[u.name] : sampled;
      if (v === undefined) continue;
      switch (u.type) {
        case gl.FLOAT: gl.uniform1f(loc, v); break;
        case gl.FLOAT_VEC2: gl.uniform2f(loc, v[0], v[1]); break;
        case gl.FLOAT_VEC3: gl.uniform3f(loc, v[0], v[1], v[2]); break;
        case gl.FLOAT_VEC4: gl.uniform4f(loc, v[0], v[1], v[2], v[3]); break;
        case gl.INT: gl.uniform1i(loc, Array.isArray(v) ? Math.round(v[0]) : Math.round(v)); break;
        case gl.BOOL:
        case gl.SAMPLER_CUBE: gl.uniform1i(loc, Array.isArray(v) ? v[0] : (v ? 1 : 0)); break;
        default: break;
      }
    }
  }

  function render(t) {
    const gl = state.gl;
    if (!gl) return;
    const W = state.W;
    const H = state.H;

    // pase 1: shader
    gl.bindFramebuffer(gl.FRAMEBUFFER, state.fbo);
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    if (state.prog) {
      gl.useProgram(state.prog);
      bindQuad(state.prog);
      setPass1Uniforms(t);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    // pase 2: composición
    gl.bindFramebuffer(gl.FRAMEBUFFER, state.outFbo);
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(state.progComposite);
    bindQuad(state.progComposite);

    const L = state.compositeLocs;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, state.sceneTex);
    gl.uniform1i(L.uSrc, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, state.imageTex);
    gl.uniform1i(L.uBg, 1);
    gl.activeTexture(gl.TEXTURE0);

    const rgb = hexToRgb(state.output.color);
    gl.uniform3f(L.uBgColor, rgb[0], rgb[1], rgb[2]);
    gl.uniform1f(L.uBgMode, state.output.bg === 'color' ? 1 : state.output.bg === 'image' ? 2 : 0);
    gl.uniform1f(L.uAlphaMode, state.output.alpha === 'luma' ? 1 : state.output.alpha === 'source' ? 2 : 0);
    gl.uniform1f(L.uBoost, state.output.boost);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** Cuadro actual como RGBA. */
  function readPixelsFlipped(t, target) {
    const gl = state.gl;
    const W = state.W;
    const H = state.H;
    const stride = W * 4;

    render(t);

    if (!state.rawPixels || state.rawPixels.length !== W * H * 4) {
      state.rawPixels = new Uint8Array(W * H * 4);
    }
    const raw = state.rawPixels;
    gl.bindFramebuffer(gl.FRAMEBUFFER, state.outFbo);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, raw);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    const out = target || new Uint8Array(W * H * 4);
    for (let y = 0; y < H; y++) {
      out.set(raw.subarray((H - 1 - y) * stride, (H - y) * stride), y * stride);
    }
    return out;
  }

  function grabFrame(t) {
    return readPixelsFlipped(t);
  }

  /** Canvas con el cuadro completo. */
  function viewStage() {
    let st = state.viewStage;
    if (!st || st.canvas.width !== state.W || st.canvas.height !== state.H) {
      const c = st ? st.canvas : document.createElement('canvas');
      c.width = state.W;
      c.height = state.H;
      st = { canvas: c, ctx: c.getContext('2d') };
      state.viewStage = st;
    }
    return st;
  }

  /** Tiempo del cuadro: pasos de 1/FPS. */
  function previewTime() {
    if (!state.hasTime) return state.time;
    const fps = expFps();
    const sp = state.speed > 0 ? state.speed : 1;
    return (Math.floor((state.time * fps) / sp) * sp) / fps;
  }

  /** Pinta en la vista los píxeles que se exportan. */
  function present() {
    if (!state.view2d) return;
    if (!state.viewImage || state.viewImage.width !== state.W || state.viewImage.height !== state.H) {
      state.viewImage = state.view2d.createImageData(state.W, state.H);
    }
    readPixelsFlipped(previewTime(), state.viewImage.data);

    const full = viewStage();
    full.ctx.putImageData(state.viewImage, 0, 0);

    const view = $('view');
    const dpr = window.devicePixelRatio || 1;
    // un solo factor para ancho y alto
    const perPixel = view.clientWidth ? (view.clientWidth * viewport.scale) / state.W : 1;
    const bw = clamp(Math.round(state.W * perPixel * dpr), 1, state.W);
    const bh = clamp(Math.round(state.H * perPixel * dpr), 1, state.H);
    if (view.width !== bw || view.height !== bh) {
      view.width = bw;
      view.height = bh;
      updateViewRendering();
    }

    const ctx = state.view2d;
    ctx.clearRect(0, 0, bw, bh);
    // 100 %: copia sin filtro
    const oneToOne = bw === state.W && bh === state.H;
    ctx.imageSmoothingEnabled = !oneToOne;
    if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(full.canvas, 0, 0, state.W, state.H, 0, 0, bw, bh);
  }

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

  // resaltado GLSL
  const HL_TOKENS = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(#[^\n]*)|("(?:\\.|[^"\\])*")|(\b(?:0[xX][0-9a-fA-F]+|\d*\.?\d+(?:[eE][+-]?\d+)?)\b)|([A-Za-z_]\w*)|([{}()\[\];,.=+\-*\/%<>!&|^~?:]+)/g;
  const HL_KEYWORDS = /^(?:if|else|for|while|do|return|break|continue|discard|struct|uniform|varying|attribute|const|in|out|inout|precision|highp|mediump|lowp|true|false|define|shader_type|canvas_item|fragment|vertex|light|render_mode|source_color|hint_range|hint_screen_texture|instance|flat)$/;
  const HL_TYPES = /^(?:void|bool|int|uint|float|double|vec[234]|ivec[234]|uvec[234]|bvec[234]|mat[234]|mat[234]x[234]|sampler2D|samplerCube|sampler3D)$/;
  const HL_BUILTINS = /^(?:gl_[A-Za-z_]\w*|i[A-Z][A-Za-z0-9_]*|bitmap|flixel_texture2D|openfl_[A-Za-z_]\w*|texture2D|texture|mix|clamp|smoothstep|step|length|normalize|distance|dot|cross|reflect|refract|pow|exp|exp2|log|log2|sqrt|inversesqrt|abs|sign|floor|ceil|fract|mod|min|max|sin|cos|tan|asin|acos|atan|radians|degrees|dFdx|dFdy|fwidth|noise|COLOR|UV|TEXTURE|TIME|SCREEN_UV|SCREEN_TEXTURE|SCREEN_PIXEL_SIZE|TEXTURE_PIXEL_SIZE|FRAGCOORD|MODULATE|VERTEX)$/;

  function hlEscape(s) {
    return s.replace(/[&<>]/g, (c) => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : '&gt;'));
  }

  /** GLSL → HTML resaltado. */
  function highlightGlsl(src) {
    const text = String(src || '');
    let out = '';
    let last = 0;
    let m;
    HL_TOKENS.lastIndex = 0;
    while ((m = HL_TOKENS.exec(text))) {
      if (m.index > last) out += hlEscape(text.slice(last, m.index));
      let cls = '';
      if (m[1]) cls = 'hl-c';
      else if (m[2]) cls = 'hl-p';
      else if (m[3]) cls = 'hl-s';
      else if (m[4]) cls = 'hl-n';
      else if (m[5]) {
        cls = HL_KEYWORDS.test(m[5]) ? 'hl-k'
          : HL_TYPES.test(m[5]) ? 'hl-t'
          : HL_BUILTINS.test(m[5]) ? 'hl-b' : '';
      } else cls = 'hl-o';
      out += cls ? '<span class="' + cls + '">' + hlEscape(m[0]) + '</span>' : hlEscape(m[0]);
      last = m.index + m[0].length;
    }
    out += hlEscape(text.slice(last));
    return out + '\n'; // línea extra: el <pre> queda tan alto como el textarea
  }

  function syncFragScroll() {
    const ta = $('fragSource');
    const out = $('fragHighlight');
    if (!ta || !out) return;
    // La barra vertical del textarea no existe en el <pre>: se descuenta su ancho.
    const cs = getComputedStyle(ta);
    const bar = ta.offsetWidth - ta.clientWidth -
      parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth);
    out.style.right = Math.max(0, bar) + 'px';
    out.scrollTop = ta.scrollTop;
    out.scrollLeft = ta.scrollLeft;
  }

  /** Repinta el resaltado. */
  function renderFragHighlight() {
    const ta = $('fragSource');
    const out = $('fragHighlight');
    if (!ta || !out) return;
    out.innerHTML = highlightGlsl(ta.value);
    syncFragScroll();
  }

  // 6. Shaders de Godot (.gdshader)
  /** Índice de un carácter fuera de paréntesis. */
  function gdTopLevel(s, ch) {
    let depth = 0;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === '(' || c === '[' || c === '{') depth++;
      else if (c === ')' || c === ']' || c === '}') depth--;
      else if (c === ch && depth === 0) return i;
    }
    return -1;
  }

  /** Cierre de un bloque `{`, sin contar comentarios. */
  function blockEnd(src, open) {
    let depth = 0;
    for (let i = open; i < src.length; i++) {
      const c = src[i];
      if (c === '/' && src[i + 1] === '/') {
        while (i < src.length && src[i] !== '\n') i++;
        continue;
      }
      if (c === '/' && src[i + 1] === '*') {
        i = src.indexOf('*/', i + 2);
        if (i < 0) return src.length - 1;
        i++;
        continue;
      }
      if (c === '{') depth++;
      else if (c === '}') {
        depth--;
        if (depth === 0) return i;
      }
    }
    return src.length - 1;
  }

  /** Quita una función de etapa (vertex, light) del cuerpo. */
  function stripGdStage(src, name) {
    const re = new RegExp('\\bvoid\\s+' + name + '\\s*\\(\\s*\\)\\s*\\{', 'g');
    let out = src;
    let found = false;
    let m;
    while ((m = re.exec(out))) {
      const open = out.indexOf('{', m.index);
      const close = blockEnd(out, open);
      out = out.slice(0, m.index) + out.slice(close + 1);
      re.lastIndex = m.index;
      found = true;
    }
    return { src: out, found: found };
  }

  /** Valor cero de un tipo de Godot. */
  function gdZeroExpr(type) {
    if (/^vec[234]$/.test(type)) return type + '(0.0)';
    if (/^[iu]vec[234]$/.test(type)) return type + '(0)';
    if (type === 'float') return '0.0';
    if (type === 'int') return '0';
    if (type === 'bool') return 'false';
    return null;
  }

  /** Valor inicial de un uniform de Godot sin `=`. */
  function gdDefaultValue(type) {
    const v = /^vec([234])$/.exec(type);
    if (v) return new Array(Number(v[1])).fill(0);
    if (type === 'float') return 0;
    if (type === 'int') return 0;
    if (type === 'bool') return false;
    return undefined;
  }

  /** Rango y color de un hint de Godot. */
  function gdHintMeta(hint, type) {
    const meta = {};
    if (!hint) return meta;
    const r = /hint_range\s*\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*(?:,\s*(-?[\d.]+)\s*)?\)/.exec(hint);
    if (r) {
      meta.min = parseFloat(r[1]);
      meta.max = parseFloat(r[2]);
      meta.step = r[3] ? parseFloat(r[3]) : 0.01;
    }
    if (/(?:^|,)\s*(?:source_color|hint_color)\s*(?:,|$)/.test(hint) && /^(?:vec[34]|float)$/.test(type)) {
      meta.color = true;
    }
    return meta;
  }

  /** Una línea `uniform` de Godot sin hints. */
  function gdUniformLine(line) {
    const m = /^([ \t]*)(instance[ \t]+)?uniform[ \t]+([^;]+);(.*)$/.exec(line);
    if (!m) return null;
    let decl = m[3];
    let def = '';
    const eq = gdTopLevel(decl, '=');
    if (eq >= 0) {
      def = decl.slice(eq + 1).trim();
      decl = decl.slice(0, eq);
    }
    let hint = '';
    const colon = gdTopLevel(decl, ':');
    if (colon >= 0) {
      hint = decl.slice(colon + 1).trim();
      decl = decl.slice(0, colon);
    }
    const dm = /^[ \t]*(?:(?:lowp|mediump|highp)[ \t]+)?(\w+)[ \t]+([A-Za-z_]\w*)[ \t]*$/.exec(decl);
    if (!dm) return null;
    return {
      line: m[1] + 'uniform ' + dm[1] + ' ' + dm[2] + (def ? ' = ' + def : '') + ';' + m[4],
      type: dm[1],
      name: dm[2],
      def: def,
      meta: gdHintMeta(hint, dm[1])
    };
  }

  /** Pone el prefijo y el sufijo de salida dentro de main(). */
  function gdWrapMain(body, init, tail) {
    const m = /\bvoid\s+main\s*\(\s*\)\s*\{/.exec(body);
    if (!m) return null;
    const open = body.indexOf('{', m.index);
    const close = blockEnd(body, open);
    return body.slice(0, open + 1) + '\n  ' + init +
      body.slice(open + 1, close) + '\n  ' + tail + '\n' + body.slice(close);
  }

  /**
   * .gdshader (Godot canvas_item) → GLSL de Flixel.
   * Devuelve null si el texto no es un shader de Godot.
   */
  function translateGdShader(src) {
    const text = String(src).replace(/\r\n?/g, '\n');
    if (!/^\s*shader_type\s+\w+\s*;/m.test(text)) return null;
    const kind = (/^\s*shader_type\s+(\w+)\s*;/m.exec(text) || [])[1];
    if (kind !== 'canvas_item') {
      throw new Error('Shader de Godot "' + kind + '": Shader Studio solo dibuja en 2D. Cambiá shader_type a canvas_item.');
    }

    const warnings = [];
    const uniforms = {};
    const defaults = {};

    let body = text
      .replace(/^[ \t]*shader_type[^\n]*$/gm, '')
      .replace(/^[ \t]*render_mode[^\n]*$/gm, '')
      .replace(/^[ \t]*group_uniforms[^\n]*$/gm, '');

    // vertex() y light(): el lienzo es un quad fijo
    const vtx = stripGdStage(body, 'vertex');
    body = vtx.src;
    const light = stripGdStage(body, 'light');
    body = light.src;
    if (vtx.found || light.found) {
      warnings.push('vertex()/light() ignorados: el lienzo es un quad fijo.');
    }

    // uniforms: sin hints, con su valor inicial
    body = body.split('\n').map((line) => {
      const u = gdUniformLine(line);
      if (!u) return line;
      if (u.meta.color || u.meta.min !== undefined) uniforms[u.name] = u.meta;
      const val = u.def ? parseUniformDefault(u.type, u.def) : gdDefaultValue(u.type);
      if (val !== undefined) defaults[u.name] = val;
      return u.line;
    }).join('\n');

    // varying: sin vertex() se quedan en cero
    let varyings = 0;
    body = body.replace(/^[ \t]*(?:flat[ \t]+)?varying[ \t]+(?:(?:lowp|mediump|highp)[ \t]+)?(\w+)[ \t]+([A-Za-z_]\w*)[ \t]*;[ \t]*$/gm,
      (all, type, name) => {
        const z = gdZeroExpr(type);
        if (!z) return all;
        varyings++;
        return type + ' ' + name + ' = ' + z + ';';
      });
    if (varyings) warnings.push('varying en cero: vertex() no se ejecuta.');

    // literales con sufijo de Godot: 10.0f
    body = body.replace(/\b(\d+\.\d*|\.\d+|\d+)([eE][-+]?\d+)?f\b/g, '$1$2');

    const hasFragment = /\bvoid\s+fragment\s*\(\s*\)/.test(body);
    body = body.replace(/\bvoid\s+fragment\s*\(\s*\)/, 'void main()');

    if (/\bSCREEN_TEXTURE\b/.test(body)) {
      warnings.push('SCREEN_TEXTURE usa la imagen cargada.');
    }

    body = body
      .replace(/\bSCREEN_PIXEL_SIZE\b/g, '(vec2(1.0) / openfl_TextureSize)')
      .replace(/\bTEXTURE_PIXEL_SIZE\b/g, '(vec2(1.0) / openfl_TextureSize)')
      .replace(/\bFRAGCOORD\b/g, '(vec4(openfl_TextureCoordv * openfl_TextureSize, 0.0, 1.0))')
      .replace(/\bSCREEN_UV\b/g, 'openfl_TextureCoordv')
      .replace(/\bPOINT_COORD\b/g, 'openfl_TextureCoordv')
      .replace(/\bUV\b/g, 'openfl_TextureCoordv')
      .replace(/\bTIME\b/g, 'iTime')
      .replace(/\bMODULATE\b/g, 'vec4(1.0)')
      .replace(/\bVERTEX\b/g, '(openfl_TextureCoordv * openfl_TextureSize)')
      .replace(/\bTEXTURE\b/g, 'bitmap')
      .replace(/\btexture\s*\(/g, 'flixel_texture2D(');

    // COLOR empieza con la textura, como en Godot; se escribe al final.
    const init = 'vec4 COLOR = flixel_texture2D(bitmap, openfl_TextureCoordv);';
    const tail = 'gl_FragColor = COLOR;';
    if (hasFragment) {
      const wrapped = gdWrapMain(body, init, tail);
      if (wrapped) body = wrapped;
    } else {
      body += '\nvoid main() {\n  ' + init + '\n  ' + tail + '\n}\n';
    }

    return { code: body, warnings: warnings, uniforms: uniforms, defaults: defaults };
  }

  // 7. Carga de shader
  function applyShader(src, label, options) {
    const opts = options || {};
    const status = $('shaderStatus');
    let glsl;
    try {
      const gd = translateGdShader(src);
      let workSrc = gd ? gd.code : String(src);
      let floatCount = 0;
      const defaults = gd ? Object.assign({}, gd.defaults) : {};
      const vertVaryings = state.vertSource ? vertVaryingList(state.vertSource) : null;
      const vertGlsl = state.vertSource ? preprocessVert(state.vertSource, state.es3) : undefined;
      glsl = preprocess(workSrc, state.es3, defaults, vertVaryings);
      let prog = null;
      let lastErr = null;
      for (let attempt = 0; attempt < 3 && !prog; attempt++) {
        try {
          prog = buildProgram(glsl, vertGlsl);
        } catch (err) {
          lastErr = err;
          // conversión int → float
          const fixed = fixIntFloatMix(workSrc);
          if (!fixed) break;
          workSrc = fixed.src;
          floatCount += fixed.count;
          glsl = preprocess(workSrc, state.es3, undefined, vertVaryings);
        }
      }
      if (!prog) throw lastErr;
      if (state.prog) state.gl.deleteProgram(state.prog);
      state.prog = prog;
      state.uniforms = collectUniforms(prog);
      state.source = src;
      state.glsl = glsl;
      state.vertGlsl = vertGlsl || '';
      state.gdMeta = gd ? gd.uniforms : {};
      state.shaderLabel = label || 'personalizado';
      state.attribs.delete(prog);

      // valores por defecto de uniforms
      for (const u of state.uniforms) {
        const n = u.type === state.gl.FLOAT_VEC2 ? 2 : u.type === state.gl.FLOAT_VEC3 ? 3 : u.type === state.gl.FLOAT_VEC4 ? 4 : 0;
        const cur = state.values[u.name];
        const dflt = defaults[u.name]; // `uniform float cx = 0.5;` → 0.5
        if (n) {
          if (!Array.isArray(cur) || cur.length !== n) {
            state.values[u.name] = (Array.isArray(dflt) && dflt.length === n) ? dflt.slice() : new Array(n).fill(1);
          }
        } else if (cur === undefined) {
          if (u.type === state.gl.BOOL) state.values[u.name] = dflt === undefined ? true : !!dflt;
          else if (u.type === state.gl.INT) state.values[u.name] = dflt === undefined ? 1 : Math.round(dflt);
          else if (u.type === state.gl.FLOAT) state.values[u.name] = dflt === undefined ? 1 : +dflt;
        }
      }

      $('glslOut').innerHTML = highlightGlsl(
        (vertGlsl ? '// ---- vertex shader ----\n' + vertGlsl + '\n\n// ---- fragment shader ----\n' : '') + glsl
      );
      renderFragHighlight();
      $('statsShader').textContent = state.shaderLabel;
      $('stageEmpty').style.display = 'none';
      // sin iTime: salida estática
      state.hasTime = state.uniforms.some((u) => TIME_RE.test(u.name));

      const sprite = gd ? true : usesBitmap(src);
      $('statsSprite').textContent = sprite ? 'requerido' : 'opcional';
      $('chipSprite').className = 'chip' + (sprite ? ' warn' : ' ok');

      if (opts.autoOutput !== false) {
        state.output.alpha = sprite ? 'shader' : 'luma';
        state.output.bg = 'transparent';
        syncOutputUI();
      }

      rebuildParams();
      syncAnimationUI();
      updateExportInfo();
      state.alphaTouched = false;
      checkShaderAlpha();
      status.className = 'status ok';
      const ignoredIncludes = (String(src).match(/^[ \t]*#(?:include|import)\b/gm) || []).length;
      status.textContent = 'Shader compilado.' +
        (gd ? ' Godot: canvas_item.' : '') +
        (floatCount ? ' Conversiones int → float: ' + floatCount + '.' : '') +
        (ignoredIncludes ? ' #include/#import ignorados: ' + ignoredIncludes + '.' : '') +
        (state.vertSource ? ' Vertex shader: ' + state.vertName + '.' : '') +
        (gd && gd.warnings.length ? ' ' + gd.warnings.join(' ') : '');
      return true;
    } catch (err) {
      status.className = 'status err';
      status.textContent = String(err && err.message ? err.message : err);
      $('glslOut').innerHTML = highlightGlsl(glsl || '');
      renderFragHighlight();
      $('statsShader').textContent = state.shaderLabel + ' (error)';
      return false;
    }
  }

  // 8. Parámetros
  const SKIP_PARAMS = /^(openfl_|bitmap$|iChannel\d$|iTime$|iFrame$|iResolution$|uFlipUv$|uTime$|iTimeDelta$|iMouse$|_camSize$|uCameraBounds$|uFrameBounds$|uScreenResolution$|screenX$|screenY$|alpha$|colorMultiplier$|colorOffset$|hasColorTransform$|hasColorOffset$|hasTransform$)/i;

  function numberInput(value, step) {
    const inp = document.createElement('input');
    inp.type = 'number';
    inp.className = 'num';
    inp.step = String(step);
    inp.value = String(Number.isFinite(value) ? +value.toFixed(4) : 0);
    return inp;
  }

  /** Uniforms editables y animables. */
  function paramUniforms() {
    const gl = state.gl;
    if (!gl) return [];
    return state.uniforms.filter((u) => {
      if (u.type === gl.SAMPLER_2D || u.type === gl.SAMPLER_CUBE) return false;
      if (SKIP_PARAMS.test(u.name) || TIME_RE.test(u.name)) return false;
      if (u.type === gl.FLOAT_MAT2 || u.type === gl.FLOAT_MAT3 || u.type === gl.FLOAT_MAT4) return false;
      if (u.size > 1) return false;
      return true;
    });
  }

  function rebuildParams() {
    const host = $('params');
    host.textContent = '';
    const gl = state.gl;
    const params = paramUniforms();
    state.paramInputs = new Map();

    if (!params.length) {
      const p = document.createElement('div');
      p.className = 'params-empty';
      p.textContent = '— este shader no declara parámetros extra —';
      host.appendChild(p);
      return;
    }

    const isVecType = (t) => t === gl.FLOAT_VEC2 || t === gl.FLOAT_VEC3 || t === gl.FLOAT_VEC4;

    for (const u of params) {
      const wrap = document.createElement('div');
      wrap.className = isVecType(u.type) ? 'param vec' : 'param';

      const name = document.createElement('div');
      name.className = 'pname';
      name.textContent = u.name;
      name.title = u.name;
      wrap.appendChild(name);

      const meta = {
        isBool: u.type === gl.BOOL,
        isVec: isVecType(u.type),
        isInt: u.type === gl.INT,
        inputs: []
      };

      if (u.type === gl.BOOL) {
        const lab = document.createElement('label');
        lab.className = 'check';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = state.values[u.name] !== false;
        cb.addEventListener('change', () => {
          state.values[u.name] = cb.checked;
          tlTouch(u.name);
          requestRender();
        });
        meta.inputs.push(cb);
        lab.appendChild(cb);
        wrap.appendChild(lab);
      } else if (isVecType(u.type) && state.gdMeta[u.name] && state.gdMeta[u.name].color &&
          (u.type === gl.FLOAT_VEC3 || u.type === gl.FLOAT_VEC4)) {
        // source_color de Godot: selector de color
        const inp = document.createElement('input');
        inp.type = 'color';
        inp.className = 'color';
        inp.value = rgbToHex(state.values[u.name]);
        inp.title = u.name;
        inp.addEventListener('input', () => {
          const rgb = hexToRgb(inp.value);
          const v = state.values[u.name];
          v[0] = rgb[0];
          v[1] = rgb[1];
          v[2] = rgb[2];
          tlTouch(u.name);
          requestRender();
        });
        meta.inputs.push(inp);
        wrap.appendChild(inp);
      } else if (isVecType(u.type)) {
        const count = u.type === gl.FLOAT_VEC2 ? 2 : u.type === gl.FLOAT_VEC3 ? 3 : 4;
        const box = document.createElement('div');
        box.className = 'nums';
        for (let i = 0; i < count; i++) {
          const inp = numberInput(state.values[u.name][i], 0.01);
          inp.title = u.name + '.' + 'xyzw'[i];
          inp.addEventListener('input', () => {
            const v = parseFloat(inp.value);
            if (Number.isFinite(v)) {
              state.values[u.name][i] = v;
              tlTouch(u.name);
              requestRender();
            }
          });
          meta.inputs.push(inp);
          box.appendChild(inp);
        }
        wrap.appendChild(box);
      } else {
        const isInt = u.type === gl.INT;
        const gm = state.gdMeta[u.name] || {};
        const inp = numberInput(state.values[u.name], isInt ? 1 : (gm.step || 0.01));
        inp.classList.add('single');
        if (gm.min !== undefined) inp.min = String(gm.min);
        if (gm.max !== undefined) inp.max = String(gm.max);
        if (gm.step !== undefined) inp.step = String(gm.step);
        inp.addEventListener('input', () => {
          const v = parseFloat(inp.value);
          if (Number.isFinite(v)) {
            state.values[u.name] = isInt ? Math.round(v) : v;
            tlTouch(u.name);
            requestRender();
          }
        });
        meta.inputs.push(inp);
        wrap.appendChild(inp);
      }

      const keyBtn = document.createElement('button');
      keyBtn.type = 'button';
      keyBtn.className = 'keybtn';
      keyBtn.dataset.name = u.name;
      keyBtn.textContent = '◆';
      keyBtn.addEventListener('click', () => tlSetKey(u.name, state.time, state.values[u.name]));
      wrap.appendChild(keyBtn);

      state.paramInputs.set(u.name, meta);
      host.appendChild(wrap);
    }
  }

  // 9. UI
  function syncOutputUI() {
    $('bgMode').value = state.output.bg;
    $('bgColor').value = state.output.color;
    $('alphaMode').value = state.output.alpha;
    $('alphaBoost').value = String(state.output.boost);
    $('alphaBoostOut').textContent = state.output.boost.toFixed(2) + '×';
    $('keyBg').checked = state.key.on;
    $('keyColor').value = state.key.color;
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
    if (!/^image\//.test(file.type || '')) return;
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
    const imgFile = list.filter((f) => /^image\//.test(f.type || ''))[0];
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

  /* Presets en localStorage. */
  const PRESET_STORE = 'shaderstudio.presets';

  /** [{ name, source, savedAt }] */
  function savedPresets() {
    try {
      const raw = window.localStorage.getItem(PRESET_STORE);
      const list = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(list)) return [];
      return list.filter((p) => p && typeof p.name === 'string' && typeof p.source === 'string');
    } catch (e) {
      return []; // localStorage bloqueado o JSON roto: se arranca sin guardados
    }
  }

  function storePresets(list) {
    try {
      window.localStorage.setItem(PRESET_STORE, JSON.stringify(list));
      return true;
    } catch (e) {
      return false;
    }
  }

  function presetHint(text) {
    const el = $('presetInfo');
    if (el) el.textContent = text;
  }

  /** Preset por clave; null si no existe. */
  function presetSource(key) {
    if (key && key.indexOf('local:') === 0) {
      const name = key.slice(6);
      const p = savedPresets().filter((x) => x.name === name)[0];
      return p ? { label: p.name, source: p.source } : null;
    }
    return PRESETS[key] || null;
  }

  function syncPresetButtons() {
    const key = $('shaderPreset').value;
    $('deletePreset').disabled = key.indexOf('local:') !== 0;
  }

  /** Rehace el <select>. */
  function refreshPresetSelect(keep) {
    const sel = $('shaderPreset');
    const current = keep === undefined ? sel.value : keep;
    sel.textContent = '';

    const built = document.createElement('optgroup');
    built.label = 'Incluidos';
    for (const key of Object.keys(PRESETS)) {
      const o = document.createElement('option');
      o.value = key;
      o.textContent = PRESETS[key].label +
        (usesBitmap(PRESETS[key].source) ? ' — necesita sprite' : ' — sin sprite');
      built.appendChild(o);
    }
    sel.appendChild(built);

    const saved = savedPresets();
    if (saved.length) {
      const group = document.createElement('optgroup');
      group.label = 'Guardados en este navegador';
      for (const p of saved) {
        const o = document.createElement('option');
        o.value = 'local:' + p.name;
        o.textContent = p.name;
        group.appendChild(o);
      }
      sel.appendChild(group);
    }

    const custom = document.createElement('option');
    custom.value = 'custom';
    custom.textContent = 'Personalizado';
    sel.appendChild(custom);

    const exists = Array.prototype.some.call(sel.options, (o) => o.value === current);
    sel.value = exists ? current : 'custom';
    syncPresetButtons();
  }

  /** Guarda el preset del editor. */
  function saveCurrentPreset() {
    const src = $('fragSource').value;
    if (!src.trim()) {
      presetHint('No hay código para guardar.');
      return;
    }
    const suggested = String(state.shaderLabel || 'preset').replace(/\.(frag|glsl|gdshader)$/i, '');
    const name = ($('presetName').value.trim() || suggested).slice(0, 60);
    if (!name) {
      presetHint('Falta el nombre del preset.');
      return;
    }
    const list = savedPresets();
    const at = list.findIndex((p) => p.name === name);
    if (at >= 0 && !window.confirm('Ya existe el preset "' + name + '". ¿Reemplazarlo?')) return;
    const entry = { name: name, source: src, savedAt: Date.now() };
    if (at >= 0) list[at] = entry;
    else list.push(entry);
    if (!storePresets(list)) {
      presetHint('No se pudo guardar: almacenamiento bloqueado o sin espacio.');
      return;
    }
    $('presetName').value = name;
    refreshPresetSelect('local:' + name);
    presetHint('Preset "' + name + '" guardado (' + list.length + ' en total).');
  }

  function deleteCurrentPreset() {
    const key = $('shaderPreset').value;
    if (key.indexOf('local:') !== 0) return;
    const name = key.slice(6);
    if (!window.confirm('¿Borrar el preset "' + name + '"? No se puede deshacer.')) return;
    storePresets(savedPresets().filter((p) => p.name !== name));
    refreshPresetSelect('custom');
    presetHint('Preset "' + name + '" borrado.');
  }

  function loadPreset(key) {
    const p = presetSource(key);
    if (!p) return;
    $('fragSource').value = p.source;
    $('shaderPreset').value = key;
    syncPresetButtons();
    applyShader(p.source, p.label);
    if (!usesBitmap(p.source) && !state.image) {
      // mejor en lienzo cuadrado
      if (state.W !== 512 || state.H !== 512) {
        state.W = 512;
        state.H = 512;
        $('canvasW').value = '512';
        $('canvasH').value = '512';
        resizeTargets();
      }
    }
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

  // 12. Eventos
  function wireEvents() {
    const canvasEl = $('view');

    $('shaderPreset').addEventListener('change', (e) => {
      const v = e.target.value;
      syncPresetButtons();
      const p = presetSource(v);
      if (p) $('presetName').value = String(p.label).replace(/\.(frag|glsl)$/i, '');
      if (v === 'custom') return;
      loadPreset(v);
    });

    $('savePreset').addEventListener('click', saveCurrentPreset);
    $('deletePreset').addEventListener('click', deleteCurrentPreset);
    $('presetName').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        saveCurrentPreset();
      }
    });

    $('applyFrag').addEventListener('click', () => {
      $('shaderPreset').value = 'custom';
      syncPresetButtons();
      applyShader($('fragSource').value, 'personalizado');
    });

    $('resetFrag').addEventListener('click', () => {
      const key = $('shaderPreset').value === 'custom' ? 'fire' : $('shaderPreset').value;
      loadPreset(key);
    });

    $('openFrag').addEventListener('click', () => $('fragFile').click());
    $('openVert').addEventListener('click', () => $('vertFile').click());
    $('vertFile').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (f) loadVertFile(f);
      e.target.value = '';
    });
    $('clearVert').addEventListener('click', clearVert);
    $('fragFile').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (f) loadFragFile(f);
      e.target.value = '';
    });

    $('openImage').addEventListener('click', () => $('imageFile').click());
    $('imageFile').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (f) loadImageFile(f);
      e.target.value = '';
    });

    $('openSheet').addEventListener('click', () => $('sheetFile').click());
    $('openSpritemap').addEventListener('click', () => $('spritemapFile').click());
    $('spritemapFile').addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length) loadSpritemapFiles(e.target.files);
      e.target.value = '';
    });
    $('sheetFile').addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length) loadSheetFiles(e.target.files);
      e.target.value = '';
    });
    $('sheetAnim').addEventListener('change', (e) => setSheetAnim(Number(e.target.value)));
    $('sheetFrame').addEventListener('input', (e) => {
      // lee el cuadro antes de frenar
      const cuadro = Number(e.target.value);
      // elegir cuadro frena
      if (state.sheet) setPlaying(false);
      setSheetFrame(cuadro);
    });
    $('sheetPlay').addEventListener('click', () => {
      if (!state.sheet) return;
      togglePlay();
    });

    $('splitCount').addEventListener('input', syncSplitUI);
    $('splitApply').addEventListener('click', () => {
      splitImage(Number($('splitCount').value));
    });
    $('splitUndo').addEventListener('click', unsplitImage);

    $('clearImage').addEventListener('click', () => {
      state.image = null;
      state.splitSource = null;
      state.split = null;
      clearSheet();
      $('imageInfo').textContent = 'Sin imagen cargada.';
      refreshImageTexture();
      checkShaderAlpha();
      requestRender();
    });

    $('playBtn').addEventListener('click', togglePlay);
    $('rewind').addEventListener('click', () => setTime(0));

    $('speed').addEventListener('input', (e) => {
      state.speed = Number(e.target.value);
      $('speedOut').textContent = state.speed.toFixed(2) + '×';
    });

    $('time').addEventListener('input', (e) => setTime(Number(e.target.value)));

    $('canvasW').addEventListener('change', () => setCanvasSize(Number($('canvasW').value), state.H));
    $('canvasH').addEventListener('change', () => setCanvasSize(state.W, Number($('canvasH').value)));

    $('sizeFromImage').addEventListener('click', () => {
      if (!state.image) {
        $('imageInfo').textContent = 'Cargá una imagen primero para usar su tamaño.';
        return;
      }
      const size = imageSize(state.image);
      setCanvasSize(size[0], size[1]);
    });

    $('sizeSquare').addEventListener('click', () => setCanvasSize(512, 512));

    $('yAxis').addEventListener('change', (e) => {
      state.yAxis = e.target.value;
      refreshImageTexture();
      requestRender();
    });

    $('keyBg').addEventListener('change', (e) => {
      state.key.on = e.target.checked;
      refreshImageTexture();
      requestRender();
    });
    $('keyColor').addEventListener('input', (e) => {
      state.key.color = e.target.value;
      if (state.key.on) refreshImageTexture();
      requestRender();
    });

    $('bgMode').addEventListener('change', (e) => {
      state.output.bg = e.target.value;
      requestRender();
    });
    $('bgColor').addEventListener('input', (e) => {
      state.output.color = e.target.value;
      requestRender();
    });
    $('alphaMode').addEventListener('change', (e) => {
      state.output.alpha = e.target.value;
      state.alphaTouched = true;
      requestRender();
    });
    $('alphaBoost').addEventListener('input', (e) => {
      state.output.boost = Number(e.target.value);
      $('alphaBoostOut').textContent = state.output.boost.toFixed(2) + '×';
      requestRender();
    });

    $('exportPng').addEventListener('click', exportPng);
    $('exportZip').addEventListener('click', exportSheetZip);
    $('exportWebp').addEventListener('click', exportWebp);
    ['expFps', 'expFrames'].forEach((id) => $(id).addEventListener('input', updateExportInfo));

    // arrastrar y soltar
    const stage = $('stage');
    ['dragenter', 'dragover'].forEach((ev) =>
      stage.addEventListener(ev, (e) => {
        e.preventDefault();
        stage.classList.add('dragover');
      })
    );
    ['dragleave', 'drop'].forEach((ev) =>
      stage.addEventListener(ev, () => stage.classList.remove('dragover'))
    );

    window.addEventListener('dragover', (e) => e.preventDefault());
    window.addEventListener('drop', (e) => {
      e.preventDefault();
      stage.classList.remove('dragover');
      const files = Array.from((e.dataTransfer && e.dataTransfer.files) || []);
      if (!files.length) return;
      if (files.some((f) => /\.json$/i.test(f.name || ''))) {
        loadSpritemapFiles(files);
        return;
      }
      if (files.some((f) => /\.xml$/i.test(f.name || '') || /xml/i.test(f.type || ''))) {
        loadSheetFiles(files);
        return;
      }
      const f = files[0];
      if ((window.ASTC && window.ASTC.isAstcFile(f)) || /^image\//.test(f.type)) loadImageFile(f);
      else if (/\.vert$/i.test(f.name || '')) loadVertFile(f);
      else loadFragFile(f);
    });

    window.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && state.timeline.sel) {
        e.preventDefault();
        tlDeleteSelected();
      }
    });

    canvasEl.addEventListener('dblclick', () => {
      if (state.image) loadImageFileDialog();
    });
  }

  function loadImageFileDialog() {
    $('imageFile').click();
  }

  /** Un solo estado de reproducción. */
  function setPlaying(on) {
    if (state.playing === !!on) return;
    state.playing = !!on;
    syncAnimationUI();
    syncSheetUI();
    requestRender();
  }

  function togglePlay() {
    if (!timeActive()) return;
    setPlaying(!state.playing);
  }

  // 13. Arranque

  /* Aviso al cerrar: nada se guarda solo. */
  const UNLOAD_IGNORE = /^(presetName|tlZoom|time|speed|sheetFrame|fragFile|vertFile|imageFile|sheetFile|spritemapFile)$/;
  let dirty = false;

  function guardUnload() {
    const mark = (e) => {
      const t = e.target;
      if (t && t.id && UNLOAD_IGNORE.test(t.id)) return;
      dirty = true;
    };
    document.addEventListener('input', mark, true);
    document.addEventListener('change', mark, true);
    document.addEventListener('drop', mark, true);
    window.addEventListener('beforeunload', (e) => {
      if (!dirty) return undefined;
      e.preventDefault();
      e.returnValue = 'Hay cambios sin guardar en Shader Studio.';
      return e.returnValue;
    });
  }

  function init() {
    try {
      initGL();
    } catch (err) {
      $('shaderStatus').className = 'status err';
      $('shaderStatus').textContent = 'WebGL no está disponible: ' + (err && err.message ? err.message : err);
      return;
    }
    wireEvents();
    wireTimeline();
    wireView();
    applyTheme(savedTheme(), false);
    guardUnload();
    $('fragSource').addEventListener('input', renderFragHighlight);
    $('fragSource').addEventListener('scroll', syncFragScroll);
    syncOutputUI();
    syncVertUI();
    refreshPresetSelect('fire');
    loadPreset('fire');
    syncTimeline();
    loadBuildInfo();
    requestAnimationFrame(tick);
  }

  /* Commit y fecha de la página publicada (GitHub). */
  const REPO_COMMITS = 'https://api.github.com/repos/EdwinrccDEV/Shader-studio/commits/main';

  async function loadBuildInfo() {
    const chip = $('chipBuild');
    if (!chip) return;
    try {
      const res = await fetch(REPO_COMMITS, { headers: { Accept: 'application/vnd.github+json' } });
      if (!res.ok) return;
      const data = await res.json();
      const sha = String(data.sha || '');
      const info = data.commit && (data.commit.committer || data.commit.author);
      const when = info && info.date ? new Date(info.date) : null;
      if (sha.length < 7 || !when || isNaN(when.getTime())) return;
      $('statsBuild').textContent = sha.slice(0, 7);
      $('statsBuildDate').textContent = when.toLocaleDateString('es', {
        day: 'numeric', month: 'short', year: 'numeric'
      });
      chip.title = 'Commit ' + sha + ' · ' + when.toLocaleString('es');
      chip.hidden = false;
    } catch (err) {
      // sin red o API bloqueada: el chip no se muestra
    }
  }

  // para pruebas automáticas
  window.ShaderStudio = {
    state: state, grabFrame: grabFrame, exportWebp: exportWebp, applyShader: applyShader,
    loadVertFile: loadVertFile, clearVert: clearVert, preprocessVert: preprocessVert, vertVaryingList: vertVaryingList,
    timeline: { setKey: tlSetKey, sample: tlSample, sync: syncTimeline, draw: drawTimeline },
    preprocess: preprocess, fixIntFloatMix: fixIntFloatMix, collectTypes: collectTypes, tokenize: tokenize,
    translateGdShader: translateGdShader, gdUniformLine: gdUniformLine,
    highlightGlsl: highlightGlsl,
    scopeTypes: scopeTypes, collectSignatures: collectSignatures,
    presets: { list: savedPresets, refresh: refreshPresetSelect },
    sheet: {
      parse: parseSheetXml, apply: applySheet, setAnim: setSheetAnim, setFrame: setSheetFrame,
      tick: sheetTick, frameAt: sheetFrameAt, info: sheetAnimInfo
    },
    image: {
      load: loadImageFile, split: splitImage, unsplit: unsplitImage,
      syncSplit: syncSplitUI, syncSheet: syncSheetUI
    },
    loadWebP: loadWebP,
    spritemap: { load: loadSpritemapFiles, apply: applyAtlas, anims: atlasAnims }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
