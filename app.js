'use strict';
/*
 * Shader Studio — aplica shaders .frag de Friday Night Funkin' (Flixel/OpenFL)
 * a una imagen y exporta PNG (estático) o WebP animado (libwebp en WebAssembly).
 */
(function () {

  const $ = (id) => document.getElementById(id);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  /* ================================================================ *
   * 1. Ejemplos embebidos (mismo contenido que fire.frag / glitch.frag)
   * ================================================================ */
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

  /* ================================================================ *
   * 2. Estado
   * ================================================================ */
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
    paramInputs: new Map(),
    timeline: { px: 16, tracks: new Map(), sel: null, drag: null, scrub: false }
  };

  /* ================================================================ *
   * 3. GLSL: preámbulo compatible Flixel / OpenFL
   * ================================================================ */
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
    // El shader pintó todo el cuadro (alfa 1): se recorta con el alfa del cuadro
    // original, así el fondo que agrega el shader no tapa al sprite.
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

  /**
   * WebGL2 compila GLSL ES 3.00, que acepta lo que los .frag de ShaderToy/Flixel
   * dan por hecho (int mezclado con float, arrays con índice dinámico, loops con
   * tope no constante). Estos dos generadores adaptan los shaders fijos de la app.
   */
  function vertSource(es3) {
    if (!es3) return VERT_SRC;
    return '#version 300 es\n' + VERT_SRC
      .replace(/\battribute\b/g, 'in')
      .replace(/\bvarying\b/g, 'out');
  }

  /* ---- .vert de escenario (OpenFL / Flixel) ---- */

  /**
   * Encabezado que OpenFL inyecta con `#pragma header` en un .vert. Se declara
   * solo lo que el shader no declara por su cuenta.
   */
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

  /** ¿El shader ya declara ese nombre con attribute/in/varying/out/uniform? */
  function declaredSelf(body, name) {
    return new RegExp('\\b(?:attribute|in|varying|out|uniform)\\s+(?:(?:lowp|mediump|highp)\\s+)?(?:\\w+\\s+)?' + name + '\\b').test(body);
  }

  function toEs3Body(src) {
    return src
      .replace(/\battribute\b/g, 'in')
      .replace(/\bvarying\b/g, 'out')
      .replace(/\btexture2D\b/g, 'texture');
  }

  /** Expande un .vert de FNF (escenario de OpenFL) al GLSL que WebGL entiende. */
  function preprocessVert(src, es3) {
    let body = String(src).replace(/\r\n?/g, '\n');
    // `#pragma header` lo pone VERT_PRELUDE; `modifierUniforms` y
    // `modifierFunctions` los usa modchart para meter código en el .frag.
    body = body.replace(/^[ \t]*#pragma[ \t]+(?:header|modifierUniforms|modifierFunctions|opengl)[ \t]*$/gm, '');
    body = body.replace(/^[ \t]*#version[^\n]*$/gm, '');
    body = body.replace(/^[ \t]*#(?:include|import)[^\n]*$/gm, '');

    const prelude = [];
    for (const [name, decl] of VERT_PRELUDE) {
      if (!declaredSelf(body, name)) prelude.push(decl);
    }
    // Uniforms que el estudio completa solo y que algunos .vert dan por hechos.
    if (/\biTime\b/.test(body) && !declaredSelf(body, 'iTime')) prelude.push('uniform float iTime;');
    if (/\bopenfl_TextureSize\b/.test(body) && !declaredSelf(body, 'openfl_TextureSize')) prelude.push('uniform vec2 openfl_TextureSize;');
    if (/\biResolution\b/.test(body) && !declaredSelf(body, 'iResolution')) prelude.push('uniform vec2 iResolution;');

    // Lo que el .frag espera del vértice: si el .vert no lo escribe, se escribe acá.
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

  /** Salidas (`varying` / `out`) que declara un .vert: el .frag las recibe igual. */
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

  /** Detecta si el shader lee el bitmap (ignora comentarios, #define y declaraciones). */
  function usesBitmap(src) {
    const cleaned = stripComments(String(src))
      .replace(/^[ \t]*#define[^\n]*/gm, ' ')
      .replace(/^[ \t]*uniform[^\n]*/gm, ' ');
    return /\b(bitmap|iChannel[0-3])\b/.test(cleaned);
  }

  /** Quita comentarios conservando los saltos de línea (para no perder las líneas de error). */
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

  /** Nombres que son constantes en tiempo de compilación (const / #define numérico). */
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

  /**
   * GLSL ES exige que el índice de un for se compare con una expresión constante
   * (`for(int i=0; i<steps; i++)` no compila). Pasamos esos loops a un tope fijo
   * con un break equivalente, sin agregar líneas (para no romper los números de error).
   */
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

  /**
   * Los .frag de FNF inicializan variables globales con varyings/uniforms
   * (`vec2 uv = openfl_TextureCoordv.xy;`). Eso es válido en OpenGL nativo pero
   * GLSL ES lo rechaza, así que pasamos esas inicializaciones al inicio de main().
   */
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

  /* ---- int ↔ float ---------------------------------------------------------
   * Los .frag de Flixel/ShaderToy se escriben para OpenGL de escritorio, que
   * convierte solo los enteros a float (`vShift*0`, `uv.x<1`, `clamp(x,0,1)`).
   * GLSL ES no hace esa conversión, así que cuando el shader no compila se
   * infiere el tipo de cada operando y se agrega la conversión explícita en los
   * enteros que quedan junto a un float. Es un paso de rescate: los shaders que
   * ya compilan no se tocan.
   */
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

  /** Nombre → 'int' | 'float' para todo lo declarado en el shader. */
  function collectTypes(src) {
    const types = new Map();
    const clean = stripComments(src);
    // lo que aporta el encabezado: sin esto `uv.x < 1` con `uv` de otro uniform no se arregla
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

  /** Tipo (int/float/unknown) de una expresión entre dos índices de token. */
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

  /** Operando (tipo + rango de texto) que termina/empieza en `idx`. */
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
    // `color[0]` / `arr[i]`: el elemento tiene el tipo escalar del contenedor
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

  /** Tipo esperado del argumento `a` según las firmas del propio shader. */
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

  /** Operando completo de un argumento (cubre `v.x`, `a[0]` y literales). */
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

  /** Argumentos enteros donde la función espera float (y al revés). */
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

  /** Nombre → firmas (lista de tipos de parámetro) de las funciones del shader. */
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

  /**
   * Tipos por línea con alcance de bloque. Antes era un solo mapa global y un
   * `vec3 i` dentro de una función contagiaba a los `for (int i ...)` de más abajo.
   */
  function scopeTypes(src) {
    const lines = stripComments(String(src).replace(/\r\n?/g, '\n')).split('\n');
    //
    // lo que aporta el encabezado: sin esto `openfl_TextureSize.x / 2` no se arregla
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

  /** Si el operando es `v` y sigue `.xy`/`.x`, el operando real es el swizzle. */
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

  /** Operandos enteros junto a un operador con el otro lado float. */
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

  /**
   * Asignaciones con enteros a la derecha: `pos.x = 0;`, `float fi = i;` o
   * `color /= steps * stepsInside;`. GLSL ES no convierte int → float solo en
   * `=`, `+=`, `-=`, `*=` y `/=` (los operadores binarios ya los ve opEdits).
   */
  function assignEdits(toks, types) {
    const ASSIGN = ['=', '+=', '-=', '*=', '/='];
    const edits = [];
    for (let i = 1; i < toks.length; i++) {
      const t = toks[i];
      if (t.kind !== 'op' || ASSIGN.indexOf(t.text) < 0) continue;
      const left = operandAt(toks, i - 1, types);
      if (!left || left.type !== 'float') continue;

      // fin de la expresión de la derecha (sin cruzar el paréntesis que la envuelve)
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

      // una declaración explícita manda sobre el mapa (`for (int i = ...)`)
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
        // el destino manda: una declaración de vecN necesita su constructor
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

  /** dimensión de los `ivecN`/`uvecN` declarados, para convertirlos con vecN() */
  function vectorIntDims(src) {
    const dims = new Map();
    const clean = stripComments(String(src).replace(/\r\n?/g, '\n'));
    const re = /\b[ui]vec([234])\s+([A-Za-z_]\w*)/g;
    let m;
    while ((m = re.exec(clean))) dims.set(m[2], Number(m[1]));
    return dims;
  }

  /**
   * Argumentos enteros sueltos en llamadas repartidas en varias líneas (el pase
   * normal trabaja línea por línea y ahí no ve el paréntesis que cierra).
   */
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

  /** Devuelve { src, count } con las conversiones agregadas, o null si no hacía falta. */
  function fixIntFloatMix(src) {
    const text = String(src).replace(/\r\n?/g, '\n');
    const sigs = collectSignatures(text);
    // primero las llamadas que ocupan varias líneas (offsets del texto original)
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
      // `float intensity = 1;` tampoco pasa en ES 3.00: el literal tiene que ser float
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

  /** Valor por defecto de un `uniform ... = valor;` (para el panel de parámetros). */
  function parseUniformDefault(type, text) {
    const t = String(text).trim();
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

  /**
   * `uniform float cx = 0.5;` anda en OpenGL de escritorio pero GLSL ES lo rechaza
   * ("cannot initialize this type of qualifier"): se saca el inicializador y el
   * valor queda como valor inicial del parámetro.
   */
  function stripUniformDefaults(src, defaults) {
    return src.split('\n').map((line) => {
      const m = /^([ \t]*uniform[ \t]+)((?:(?:lowp|mediump|highp)[ \t]+)?)(\w+)[ \t]+([A-Za-z_]\w*)[ \t]*=[ \t]*([^;]+);(.*)$/.exec(line);
      if (!m) return line;
      const val = parseUniformDefault(m[3], m[5]);
      if (defaults && defaults[m[4]] === undefined && val !== undefined) defaults[m[4]] = val;
      return m[1] + m[2] + m[3] + ' ' + m[4] + ';' + m[6];
    }).join('\n');
  }

  /** Expande un .frag de FNF al GLSL que WebGL entiende. */
  function preprocess(src, es3, defaults, vertVaryings) {
    const vertOut = new Map((vertVaryings || []).map((v) => [v.name, v.type]));
    let body = String(src).replace(/\r\n?/g, '\n');
    body = body.replace(/^[ \t]*#pragma[ \t]+header[ \t]*$/gm, '');
    // Directivas que GLSL ES no entiende o que el estudio resuelve solo: el
    // `#version` lo pone createShader, `#pragma opengl` no significa nada acá y
    // los `#include`/`#import` de ShaderTool y V-Slice no se pueden leer desde
    // un HTML suelto (se ignoran y se avisa en el estado).
    body = body.replace(/^[ \t]*#version[^\n]*$/gm, '');
    body = body.replace(/^[ \t]*#(?:include|import)[^\n]*$/gm, '');
    body = body.replace(/^[ \t]*#pragma[ \t]+opengl[ \t]*$/gm, '');
    body = stripUniformDefaults(body, defaults);
    // GLSL ES 3.00 ya permite los loops con tope no constante.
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
    // iMouse de ShaderToy: (x, y, clickX, clickY) en píxeles. Acá no hay mouse que
    // seguir (el export tiene que ser idéntico al verlo): el centro del lienzo.
    if (/\biMouse\b/.test(body) && !/uniform\s+(?:lowp\s+|mediump\s+|highp\s+)?vec4\s+iMouse/.test(body)) {
      head.push('uniform vec4 iMouse;');
    }
    // Shaders de cámara (Psych/Codename): getCamPos/textureCam esperan la cámara.
    // Como acá la cámara es el cuadro entero, _camSize = (0, 0, ancho, alto) y las
    // dos funciones quedan casi identidad, pero el shader compila y se ve igual.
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
    // Encabezado de Flixel: estas variables las inyecta el motor. Acá no hay
    // transformación de color por sprite, así que van con valores neutros.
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
    // Banderas que V-Slice le pasa al shader: sin transformación de color, false.
    for (const n of ['hasTransform', 'hasColorTransform', 'hasColorOffset']) {
      if (new RegExp('\\b' + n + '\\b').test(body) && !typed(n)) head.push('const bool ' + n + ' = false;');
    }
    // `map(valor, min, max, nuevoMin, nuevoMax)`: helper de Psych que varios
    // shaders usan sin definirlo.
    if (/\bmap\s*\(/.test(body) && !/\b(?:float|vec[234])\s+map\s*\(/.test(body)) {
      head.push('float map(float v, float inMin, float inMax, float outMin, float outMax) {');
      head.push('  return outMin + (v - inMin) * (outMax - outMin) / (inMax - inMin);');
      head.push('}');
    }
    // `applyFlixelEffects`: el pipeline de transformación de color de V-Slice.
    if (/\bapplyFlixelEffects\s*\(/.test(body) && !/\bvec4\s+applyFlixelEffects\s*\(/.test(body)) {
      need('openfl_Alphav', 'float');
      for (const [n, t] of colorVars) need(n, t);
      head.push('vec4 applyFlixelEffects(vec4 c) {');
      head.push('  vec4 r = clamp(c * openfl_ColorMultiplierv + openfl_ColorOffsetv, 0.0, 1.0);');
      head.push('  return vec4(r.rgb * openfl_Alphav, r.a * openfl_Alphav);');
      head.push('}');
    }
    // Uniforms de post-proceso de V-Slice (base/postprocess.frag): la cámara acá
    // es el cuadro entero, así que screenToFrame queda identidad.
    if (/\buCameraBounds\b/.test(body)) need('uCameraBounds', 'vec4');
    if (/\buFrameBounds\b/.test(body)) need('uFrameBounds', 'vec4');
    if (/\buScreenResolution\b/.test(body)) need('uScreenResolution', 'vec2');
    if (/\b(?:screenCoord|screenToWorld|worldToScreen|screenToFrame|screenToBitmap|sampleBitmapScreen|sampleBitmapWorld)\b/.test(body)) {
      // los helpers pueden necesitar los dos uniforms aunque el shader no los nombre
      need('uCameraBounds', 'vec4');
      need('uFrameBounds', 'vec4');
      // screenCoord lo entrega el vertex shader (la coord de textura del cuadro)
      if (!vertOut.has('screenCoord') && !/\bvec2\s+screenCoord\b/.test(body)) head.push(es3 ? 'in vec2 screenCoord;' : 'varying vec2 screenCoord;');
      const tex = es3 ? 'texture' : 'texture2D';
      // Se declaran en el encabezado y se definen después del cuerpo: así pueden
      // usar uniforms que declara el propio shader (uCameraBounds) sin duplicarlos.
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

    // Salidas del .vert: el .frag las recibe con el mismo tipo y nombre.
    for (const [vName, vType] of vertOut) {
      if (new RegExp('\\b(?:varying|in)\\s+(?:(?:lowp|mediump|highp)\\s+)?' + vType + '\\s+' + vName + '\\b').test(body)) continue;
      head.push((es3 ? 'in ' : 'varying ') + vType + ' ' + vName + ';');
    }

    if (es3) {
      // ES 3.00 no tiene `varying`, `texture2D` ni `gl_FragColor`.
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

  /* ================================================================ *
   * 4. WebGL
   * ================================================================ */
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
      // `openfl_Position` viene en píxeles y `openfl_Matrix` lo lleva a clip.
      // Es vec4 y el buffer trae 2 floats: z = 0, w = 1.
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
      // Atributos del .vert sin buffer (noteCurPos, vertexID…): constantes en 0.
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
    // La vista visible es un canvas 2D que recibe los píxeles del WebGL ya compuestos:
    // así se ve exactamente el RGBA que se exporta (alfa incluido). El canvas WebGL
    // vive fuera del DOM porque mostrarlo directo miente con los píxeles transparentes.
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

    // Quad de pantalla completa: 2 triángulos (strip), uv con y = 0 abajo.
    const data = new Float32Array([
      -1, -1, 0, 0,
      1, -1, 1, 0,
      -1, 1, 0, 1,
      1, 1, 1, 1
    ]);
    state.quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, state.quad);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);

    // Quad en píxeles para los .vert: openfl_Position está en coordenadas de pantalla.
    state.quadPix = gl.createBuffer();
    // UV con la Y dada vuelta: el .vert copia la coord tal cual, sin uFlipUv.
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

    // Quad del .vert en píxeles + matriz que lo lleva a clip (-1…1).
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

    // salida del pase de composición (de acá se leen los píxeles)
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

  /**
   * Vuelve transparente el color elegido (fondo del sprite). Deja un borde suave
   * para no cortar el borde de la imagen con dientes de sierra.
   */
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

  /** Lienzo auxiliar con la imagen encajada (contain) al tamaño del lienzo. */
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
    // Con y = 0 abajo (ShaderToy) hay que dar vuelta la textura para que la imagen se vea derecha.
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, state.yAxis === 'shadertoy');
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  }

  /* ================================================================ *
   * 5. Pases de dibujo
   * ================================================================ */
  const TIME_RE = /^(i_?time|u_?time|time|ftime|elapsed_?time|iGlobalTime)$/i;
  const IDENT2 = new Float32Array([1, 0, 0, 1]);
  const IDENT3 = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  const IDENT4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

  function setPass1Uniforms(t) {
    const gl = state.gl;
    const prog = state.prog;
    if (!prog) return;

    // iTimeDelta de ShaderToy: tiempo entre el cuadro anterior y este.
    const delta = state.lastPassT === undefined ? 0 : Math.abs(t - state.lastPassT);
    state.lastPassT = t;

    let unit = 0;
    for (const u of state.uniforms) {
      const loc = u.loc;
      if (!loc) continue;
      if (u.name === 'iTimeDelta') { gl.uniform1f(loc, delta); continue; }
      // Matrices y datos de escenario: el .vert los espera con valores neutros.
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
      // valores neutros del encabezado de Flixel (no hay color transform)
      if (u.name === 'openfl_Alphav') { gl.uniform1f(loc, 1); continue; }
      if (u.name === 'openfl_ColorMultiplierv') { gl.uniform4f(loc, 1, 1, 1, 1); continue; }
      if (u.name === 'openfl_ColorOffsetv') { gl.uniform4f(loc, 0, 0, 0, 0); continue; }
      // cámara = cuadro entero, igual que _camSize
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

      // si el parámetro está animado, manda el valor interpolado en este tiempo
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

    // ---- pase 1: shader del .frag sobre la textura de la imagen ----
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

    // ---- pase 2: composición (fondo, mezcla, alfa) a la textura de salida ----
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

  /** Lee el cuadro actual como RGBA recto, en orden de filas de arriba a abajo. */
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

  /** Lienzo auxiliar con el cuadro completo: la vista se escala desde acá. */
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

  /**
   * Tiempo del cuadro que se va a exportar: la vista avanza en pasos de 1/FPS,
   * igual que el WebP. Así lo que se ve es lo que sale en el archivo.
   */
  function previewTime() {
    if (!state.hasTime) return state.time;
    const fps = expFps();
    const sp = state.speed > 0 ? state.speed : 1;
    return (Math.floor((state.time * fps) / sp) * sp) / fps;
  }

  /**
   * Muestra en la vista exactamente los píxeles que se exportarían.
   * El canvas visible se pinta al tamaño que ocupa en pantalla (× zoom × dpr):
   * así no se deja un bitmap gigante para que el navegador lo reduzca y, al
   * acercarse, se ve el detalle real en vez de una copia agrandada.
   */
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
    // Un solo factor para ancho y alto: si se calculan por separado y el CSS
    // recorta el alto, la vista se estira y se ve borrosa.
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
    // A 100 % el bitmap mide lo mismo que la imagen: copiar sin filtro deja los
    // píxeles intactos. Al achicar sí conviene suavizar.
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

  /* ---- resaltado del editor GLSL: un <pre> debajo del textarea ---- */
  const HL_TOKENS = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(#[^\n]*)|("(?:\\.|[^"\\])*")|(\b(?:0[xX][0-9a-fA-F]+|\d*\.?\d+(?:[eE][+-]?\d+)?)\b)|([A-Za-z_]\w*)|([{}()\[\];,.=+\-*\/%<>!&|^~?:]+)/g;
  const HL_KEYWORDS = /^(?:if|else|for|while|do|return|break|continue|discard|struct|uniform|varying|attribute|const|in|out|inout|precision|highp|mediump|lowp|true|false|define)$/;
  const HL_TYPES = /^(?:void|bool|int|uint|float|double|vec[234]|ivec[234]|uvec[234]|bvec[234]|mat[234]|mat[234]x[234]|sampler2D|samplerCube|sampler3D)$/;
  const HL_BUILTINS = /^(?:gl_[A-Za-z_]\w*|i[A-Z][A-Za-z0-9_]*|bitmap|flixel_texture2D|openfl_[A-Za-z_]\w*|texture2D|texture|mix|clamp|smoothstep|step|length|normalize|distance|dot|cross|reflect|refract|pow|exp|exp2|log|log2|sqrt|inversesqrt|abs|sign|floor|ceil|fract|mod|min|max|sin|cos|tan|asin|acos|atan|radians|degrees|dFdx|dFdy|fwidth|noise)$/;

  function hlEscape(s) {
    return s.replace(/[&<>]/g, (c) => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : '&gt;'));
  }

  /** GLSL → HTML con clases hl-* (cada token en su span). */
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
    out.scrollTop = ta.scrollTop;
    out.scrollLeft = ta.scrollLeft;
  }

  /** Repinta el resaltado del editor y mantiene el scroll alineado. */
  function renderFragHighlight() {
    const ta = $('fragSource');
    const out = $('fragHighlight');
    if (!ta || !out) return;
    out.innerHTML = highlightGlsl(ta.value);
    syncFragScroll();
  }

  /* ================================================================ *
   * 6. Carga de shader
   * ================================================================ */
  function applyShader(src, label, options) {
    const opts = options || {};
    const status = $('shaderStatus');
    let glsl;
    try {
      let workSrc = String(src);
      let floatCount = 0;
      const defaults = {};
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
          // Rescate: WebGL no convierte int → float como el OpenGL de escritorio.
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
      state.shaderLabel = label || 'personalizado';
      state.attribs.delete(prog);

      // valores por defecto para uniforms nuevos (o que cambiaron de tipo)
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
      // si el shader no usa iTime la salida es estática: no hay nada que animar
      state.hasTime = state.uniforms.some((u) => TIME_RE.test(u.name));

      const sprite = usesBitmap(src);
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
      status.textContent = 'Shader "' + state.shaderLabel + '" compilado y aplicado.' +
        (floatCount ? ' Se agregaron ' + floatCount + ' conversiones int → float: WebGL no las hace solo.' : '') +
        (ignoredIncludes ? ' Se ignoraron ' + ignoredIncludes + ' #include/#import (el estudio no puede leer archivos sueltos).' : '') +
        (sprite ? '' : ' No usa la imagen: podés exportar el efecto solo.') +
        (state.vertSource ? ' Vertex shader: ' + state.vertName + '.' : '');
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

  /* ================================================================ *
   * 7. UI: parámetros del shader
   * ================================================================ */
  const SKIP_PARAMS = /^(openfl_|bitmap$|iChannel\d$|iTime$|iFrame$|iResolution$|uFlipUv$|uTime$|iTimeDelta$|iMouse$|_camSize$|uCameraBounds$|uFrameBounds$|uScreenResolution$|screenX$|screenY$|alpha$|colorMultiplier$|colorOffset$|hasColorTransform$|hasColorOffset$|hasTransform$)/i;

  function numberInput(value, step) {
    const inp = document.createElement('input');
    inp.type = 'number';
    inp.className = 'num';
    inp.step = String(step);
    inp.value = String(Number.isFinite(value) ? +value.toFixed(4) : 0);
    return inp;
  }

  /** Uniforms editables a mano: los del panel 4 y los que puede animar la timeline. */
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
        const inp = numberInput(state.values[u.name], isInt ? 1 : 0.01);
        inp.classList.add('single');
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

  /* ================================================================ *
   * 8. UI general
   * ================================================================ */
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

  /** Hay algo que avanza con el reloj: el iTime del shader o los cuadros de la hoja. */
  function timeActive() { return !!(state.hasTime || state.sheet); }

  /** Habilita o apaga los controles de tiempo según si hay algo que animar. */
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

  /** FPS del panel 6 (entero, 1..60). */
  function expFps() { return clamp(Math.round(Number($('expFps').value) || 24), 1, 60); }

  /** Cantidad de cuadros del WebP tal como la pide el usuario. */
  function expFrames() { return clamp(Math.round(Number($('expFrames').value) || 1), 1, 6000); }

  /** Duración resultante: cuadros / FPS. El usuario nunca escribe segundos. */
  function expDur() { return expFrames() / expFps(); }

  /** Resumen de duración y cuadros de lo que se va a exportar. */
  function updateExportInfo() {
    const info = $('exportInfo');
    const webpBtn = $('exportWebp');
    const fps = expFps();
    const frames = expFrames();
    const dur = frames / fps;
    const ms = Math.round(1000 / fps);
    const anim = sheetAnimInfo();

    // el ZIP sólo existe si hay spritesheet: exporta todas sus animaciones
    const zipRow = $('zipRow');
    if (zipRow) {
      zipRow.hidden = !anim;
      $('exportZip').disabled = !anim || state.exporting;
    }

    // el tiempo de la vista vive dentro de lo que se exporta
    $('time').max = String(dur);
    if (state.time > dur) state.time = dur;

    ['expFps', 'expFrames'].forEach((id) => { $(id).disabled = !(state.hasTime || anim); });

    if (!state.hasTime && !anim) {
      webpBtn.disabled = true;
      info.textContent = 'Shader estático (no usa iTime): 1 cuadro, ' + state.W + '×' + state.H +
        '. Usá “Exportar PNG”.';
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

  /** ¿La imagen/cuadro actual tiene alguna zona transparente? (muestra 48×48). */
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

  /**
   * Muchos shaders de FNF sólo pintan RGB y dejan el alfa en 0 (`bitmap` transparente,
   * `gl_FragColor = vec4(color, sampled.a)`), así que el archivo exportado sale invisible.
   * En ese caso pasamos el alfa a “desde el brillo” y avisamos.
   * Otros devuelven alfa 1 en todo el cuadro: el fondo que agregan (casi siempre negro)
   * tapa el sprite. Ahí pasamos el alfa a “del cuadro” para recortar al original.
   */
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
      warn.textContent = 'Este shader no escribe alfa: todo el cuadro sale con alfa 0 y el archivo ' +
        'quedaría transparente (o el efecto se perdería sobre el fondo). Usá “Desde el brillo” ' +
        'para que el alfa salga del color, o cargá una imagen con alfa.';
    } else if (flatOpaque) {
      if (!state.alphaTouched && state.output.alpha !== 'source') {
        state.output.alpha = 'source';
        syncOutputUI();
        present();
      }
      warn.textContent = 'Este shader devuelve alfa 1 en todo el cuadro: el fondo que pinta tapa ' +
        'al sprite. Canal alfa en “Del cuadro” para recortar el resultado al alfa original.';
    } else {
      warn.textContent = '';
    }
  }

  let alphaProbeTimer = 0;

  /** Revisa el alfa un poco después del último cambio (params, tamaño, tiempo, imagen). */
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
    // el rango de la animación es exactamente la duración de exportación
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

  /** Aplica una imagen ya decodificada (Image o canvas) al lienzo y a la hoja. */
  function useLoadedImage(img, name, bytes) {
    // Si había un XML esperando su imagen, esta completa el spritesheet.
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
    $('imageInfo').textContent = name + ' — ' + iw + '×' + ih +
      (bytes ? ' · ' + (bytes / 1024).toFixed(0) + ' KB' : '');
    // El lienzo toma el tamaño de la imagen al importarla: es el mismo ajuste
    // que el botón «Usar tamaño de la imagen», así que ya no hace falta tocarlo.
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

  /** Carga un .astc: se decodifica a un canvas y sigue como cualquier imagen. */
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

  function loadImageFile(file) {
    if (!file) return;
    if (window.ASTC && window.ASTC.isAstcFile(file)) {
      loadAstcImage(file);
      return;
    }
    if (!/^image\//.test(file.type || '')) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      useLoadedImage(img, file.name, file.size);
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      $('imageInfo').textContent = 'No se pudo abrir la imagen.';
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }

  /* ---- spritesheet de FNF: XML Sparrow + PNG, cuadro por cuadro ---- *
   * La hoja entera puede medir miles de píxeles. En vez de subirla al lienzo
   * se recorta el cuadro actual en un canvas del tamaño de la animación: así
   * el shader y la vista manejan un solo sprite y no toda la hoja.
   */

  /** Lee los SubTexture del XML (Sparrow v2, el que exporta FNF). */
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
        // igual que Flixel: el recorte se apoya en (-frameX, -frameY) del cuadro sin recortar
        ox: trimmed ? -num(el, 'frameX', 0) : 0,
        oy: trimmed ? -num(el, 'frameY', 0) : 0,
        fw: Math.max(1, trimmed ? num(el, 'frameWidth', w) : w),
        fh: Math.max(1, trimmed ? num(el, 'frameHeight', h) : h)
      });
    }
    if (!frames.length) throw new Error('El XML no tiene cuadros (SubTexture) con tamaño.');

    // Cada animación son los nombres sin el número final: "BF idle dance0000".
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

  /** Tamaño del cuadro para la animación actual: el más grande del grupo. */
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

  /** Datos de la animación elegida para exportar como WebP (null si no hay hoja). */
  function sheetAnimInfo() {
    const s = state.sheet;
    if (!s) return null;
    const anim = s.anims[s.anim];
    const total = anim.frames.length;
    const fps = expFps();
    return { name: anim.name, total: total, fps: fps, dur: total / fps };
  }

  /** Cuadro del spritesheet que toca en el cuadro `i` de la exportación. */
  function sheetFrameAt(i, fps, anim) {
    return Math.min(anim.total - 1, Math.floor((i / fps) * anim.fps));
  }

  /** El panel 6 arranca con los cuadros reales de la animación elegida. */
  function syncExportToSheet() {
    const s = state.sheet;
    if (!s) return;
    $('expFrames').value = String(s.anims[s.anim].frames.length);
  }

  function clearSheet() {
    if (state.sheet && state.sheet.atlas && state.sheet.atlas.dispose) state.sheet.atlas.dispose();
    state.sheet = null;
    state.sheetPending = null;
    const panel = $('sheetPanel');
    if (panel) panel.hidden = true;
    updateExportInfo();
    syncAnimationUI();
  }

  /** Recorta el cuadro actual: es la única imagen que ven el shader y la vista. */
  function applySheetFrame() {
    const s = state.sheet;
    if (!s) return;

    const c = state.frameCanvas || (state.frameCanvas = document.createElement('canvas'));
    if (c.width !== s.cellW || c.height !== s.cellH) {
      c.width = s.cellW;
      c.height = s.cellH;
    }
    if (s.atlas) {
      // spritemap de Animate: el cuadro se arma con matrices, no se recorta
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

    const total = s.anims[s.anim].frames.length;
    const range = $('sheetFrame');
    range.max = String(Math.max(0, total - 1));
    range.value = String(s.frame);
    $('sheetFrameOut').textContent = (s.frame + 1) + ' / ' + total;
    // un solo estado de reproducción para la hoja y el timeline
    $('sheetPlay').textContent = state.playing ? 'Pausar' : 'Reproducir';
  }

  function applySheet(parsed, img, xmlName, pngName) {
    // si había un spritemap cargado, sus imágenes ya no se usan
    if (state.sheet && state.sheet.atlas && state.sheet.atlas.dispose) state.sheet.atlas.dispose();
    state.sheetPending = null;
    const sheet = {
      image: img,
      name: xmlName || 'spritesheet',
      frames: parsed.frames,
      anims: parsed.anims,
      animsKey: parsed.anims.map((a) => a.name).join('\n'),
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
    // El lienzo pasa a ser el cuadro, no la hoja entera.
    setCanvasSize(sheet.cellW, sheet.cellH);
    refreshImageTexture();
    updateExportInfo(); // la duración de exportación pasa a ser la de la animación
    setTime(0);         // la hoja arranca en el cuadro 0 y el timeline también
    syncAnimationUI();

    const size = imageSize(img);
    $('imageInfo').textContent = (xmlName || 'spritesheet') + ' — hoja ' + size[0] + '×' + size[1] +
      (pngName ? ' (' + pngName + ')' : '') + ' · ' + parsed.frames.length + ' cuadros · ' +
      parsed.anims.length + ' animaciones';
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
    // el cuadro mueve el reloj del timeline: los dos son lo mismo
    const dur = tlDur();
    setTime(total > 1 ? (s.frame / total) * dur : 0);
    applySheetFrame();
    syncSheetUI();
    requestRender();
  }

  /** El cuadro de la hoja sale del reloj del timeline: un solo reloj, sin desfase. */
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

  /** Carga el XML y, si el PNG viene en el mismo lote, arma la hoja completa. */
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
      // Sin PNG en este lote: si ya hay una hoja cargada se reusa esa imagen.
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

  /* ---- spritemaps de Adobe Animate (Animation.json + spritemapN.json + PNG) ---- *
   * Cada cuadro se dibuja desde el atlas, así que el lienzo recibe el cuadro ya
   * armado, igual que con el recorte de un spritesheet Sparrow.
   */

  /** Animaciones completas del atlas; las piezas sueltas solo si no hay otra cosa. */
  function atlasAnims(atlas) {
    const all = atlas.getAnimations();
    const keep = all.filter((a) => a.group !== 'part');
    // una etiqueta y el símbolo "Animations/Nombre" son la misma animación: queda la primera
    const seen = new Set();
    return (keep.length ? keep : all).filter((a) => {
      const key = String(a.name || '').split('/').pop().trim().toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  /** Arma la hoja a partir del atlas: tamaño de lienzo = caja de cada animación. */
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
      animsKey: anims.map((a) => a.name).join('\n'),
      anim: 0,
      frame: 0,
      cellW: anims[0].cellW,
      cellH: anims[0].cellH
    };
    const prev = state.sheet;
    state.sheet = sheet;
    if (prev && prev.atlas && prev.atlas !== atlas && prev.atlas.dispose) prev.atlas.dispose();

    applySheetFrame();
    syncSheetUI();
    setCanvasSize(sheet.cellW, sheet.cellH);
    refreshImageTexture();
    // el FPS de la animación se usa tal cual, como pide el atlas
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

  /** Carga un spritemap: Animation.json + spritemapN.json + PNG, juntos o desde una carpeta. */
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
      $('presetName').value = String(file.name).replace(/\.(frag|glsl)$/i, '');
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

  /** Carga un .vert de OpenFL y recompila el .frag con él. */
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
        // El .vert no compila con este .frag: se vuelve al anterior y se avisa.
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

  /* ---- presets propios, guardados en el navegador (localStorage) ---- */
  const PRESET_STORE = 'shaderstudio.presets';

  /** Presets guardados: [{ name, source, savedAt }]. */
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

  /** Preset por clave (`fire`, `local:mi-preset`); null si no existe. */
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

  /** Rehace el <select>: incluidos, guardados y “personalizado”. */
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

  /** Guarda el código del editor como preset del navegador (reemplaza si el nombre existe). */
  function saveCurrentPreset() {
    const src = $('fragSource').value;
    if (!src.trim()) {
      presetHint('No hay código en el editor para guardar.');
      return;
    }
    const suggested = String(state.shaderLabel || 'preset').replace(/\.(frag|glsl)$/i, '');
    const name = ($('presetName').value.trim() || suggested).slice(0, 60);
    if (!name) {
      presetHint('Poné un nombre para el preset.');
      return;
    }
    const list = savedPresets();
    const at = list.findIndex((p) => p.name === name);
    if (at >= 0 && !window.confirm('Ya existe el preset "' + name + '". ¿Reemplazarlo?')) return;
    const entry = { name: name, source: src, savedAt: Date.now() };
    if (at >= 0) list[at] = entry;
    else list.push(entry);
    if (!storePresets(list)) {
      presetHint('El navegador no dejó guardar: localStorage está bloqueado o sin espacio.');
      return;
    }
    $('presetName').value = name;
    refreshPresetSelect('local:' + name);
    presetHint('Preset "' + name + '" guardado en este navegador (' + list.length + ' en total).');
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
      // el efecto solo se ve mejor en un lienzo cuadrado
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

  /* ================================================================ *
   * 9. Exportar
   * ================================================================ */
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

  /* ---- WebP animado propio: un cuadro por vez ----
     `encodeAnimation` de libwebp en WebAssembly pide todos los cuadros RGBA en el
     heap (tope de 2 GB): una animación larga no entra. Acá cada cuadro se codifica
     solo y se copia al contenedor animado, así la memoria no crece con la cantidad
     de cuadros. */

  function writeU24(arr, off, value) {
    arr[off] = value & 0xff;
    arr[off + 1] = (value >> 8) & 0xff;
    arr[off + 2] = (value >> 16) & 0xff;
  }

  /** ¿El cuadro trae canal alfa? (chunk ALPH después de la cabecera de 16 bytes) */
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

  /**
   * Codifica un cuadro RGBA y devuelve lo que va dentro del ANMF:
   * 16 bytes de cabecera (posición, tamaño, duración, flags) + datos comprimidos.
   * libwebp recorta el cuadro a su contenido y guarda la posición: se respeta.
   */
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
        // se copia la cabecera tal cual: trae el recorte y la posición del cuadro
        const frame = bytes.slice(p + 8, p + 8 + size);
        writeU24(frame, 12, durationMs);
        // borrar el cuadro después de mostrarlo: no queda nada del anterior
        frame[15] = 0x03;
        return frame;
      }
      // con un solo cuadro libwebp puede devolver un WebP suelto: se juntan sus chunks
      if (id === 'ALPH' || id === 'VP8 ' || id === 'VP8L') {
        still.push(bytes.slice(p, Math.min(bytes.length, p + 8 + size + (size & 1))));
      }
      p += 8 + size + (size & 1);
    }
    if (!still.length) throw new Error('libwebp no pudo codificar un cuadro.');

    // WebP suelto: el cuadro ocupa el lienzo entero, sin recorte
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

  /** Contenedor WebP animado que se arma cuadro por cuadro. */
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
        // fondo transparente y 0 repeticiones (infinito): esos 6 bytes ya son cero

        const head = new Uint8Array(12);
        head.set([0x52, 0x49, 0x46, 0x46], 0); // RIFF
        new DataView(head.buffer).setUint32(4, total - 8, true);
        head.set([0x57, 0x45, 0x42, 0x50], 8); // WEBP

        return new Blob([head, vp8x, anim].concat(parts), { type: 'image/webp' });
      }
    };
  }

  /* ---- ZIP propio (método «store»: los WebP ya vienen comprimidos) ---- */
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

  /** Nombre de archivo seguro y en minúsculas: «BF idle dance» → «bf-idle-dance». */
  function fileSlug(name) {
    return String(name || '').trim().replace(/[^\w\-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'animacion';
  }

  /** Arma un ZIP con los archivos tal cual (sin comprimir). `files` = [{ name, bytes }]. */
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

  /** Calidad fija del codificador WebP (el panel 6 ya no la pide). */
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

      // Cada cuadro se codifica y se guarda comprimido: la memoria no depende
      // de la cantidad de cuadros, así que una animación larga sí entra.
      const mux = webpAnimMuxer(state.W, state.H);
      status.textContent = 'Renderizando 0/' + count + ' cuadros…';
      const frameMs = 1000 / fps;
      for (let i = 0; i < count; i++) {
        const t = (i / fps) * state.speed;
        if (anim) {
          // cada cuadro de salida lleva el recorte de la animación que le toca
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
      // la vista vuelve al cuadro que estaba viendo el usuario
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

  /** Todas las animaciones de la hoja en un ZIP: un WebP animado por animación. */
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
      // la hoja vuelve a la animación y el cuadro que se estaban viendo
      if (state.sheet) {
        setSheetAnim(prevAnim);
        setSheetFrame(prevFrame);
      }
      // el ZIP recorre las animaciones: se devuelven los valores que puso el usuario
      $('expFps').value = prevExpFps;
      $('expFrames').value = prevExpFrames;
      state.exporting = false;
      $('exportPng').disabled = false;
      $('exportWebp').disabled = false;
      updateExportInfo();
      requestRender();
    }
  }

  /* ================================================================ *
   * 9b. Timeline: animar parámetros en el tiempo (sólo PC)
   * ================================================================ */
  const TL_RULER = 26;
  const TL_ROW = 30;
  const TL_MIN_ROWS = 3;

  function tlFps() { return expFps(); }
  function tlDur() { return expDur(); }
  function tlFrames() { return expFrames(); }
  function tlPx() { return clamp(Number($('tlZoom').value) || 16, 3, 40); }

  /** Nombres animados, en el orden del panel de parámetros. */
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

  /** bool e int no se interpolan: el valor cambia recién en el key siguiente. */
  function tlStepped(name) {
    const meta = state.paramInputs.get(name);
    return !!(meta && (meta.isBool || meta.isInt));
  }

  /** Valor animado de `name` en el tiempo t (undefined si no tiene keys). */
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

  /** Fija el valor de `name` en el tiempo t, redondeado al cuadro más cercano. */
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

  /** Si el parámetro ya está animado, editar su valor escribe un key en el tiempo actual. */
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

  /** Muestra en los campos del panel 4 el valor que toca en este tiempo. */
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

  /** Rehace la columna de nombres y el tamaño del lienzo de la timeline. */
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

    // una línea por cuadro (si el zoom es muy chico, cada N cuadros)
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

    // marquitas de cuadro dentro de la regla
    ctx.strokeStyle = C.tlTick;
    ctx.beginPath();
    for (let f = 0; f <= frames; f += step) {
      const x = Math.round(f * px) + 0.5;
      ctx.moveTo(x, TL_RULER - 5);
      ctx.lineTo(x, TL_RULER);
    }
    ctx.stroke();

    // una marca por segundo: más visible y con etiqueta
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

    // pistas: una fila por parámetro animado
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

    // cursor de tiempo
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

  /* ================================================================ *
   * 9b. Vista del lienzo: mover, zoom y tema claro/oscuro
   * ================================================================ */
  const VIEW_MIN = 0.1;
  const VIEW_MAX = 24;
  const THEME_KEY = 'shaderStudio.theme';
  const viewport = { scale: 1, x: 0, y: 0 };
  let themeCache = null;

  /** Colores del tema para lo que se dibuja en canvas (la timeline). */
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

  /** Porcentaje real: 100 % es un píxel de la imagen por cada píxel CSS. */
  function zoomPercent() {
    const view = $('view');
    if (!view || !state.W || !view.clientWidth) return Math.round(viewport.scale * 100);
    return Math.round((view.clientWidth * viewport.scale / state.W) * 100);
  }

  function updateZoomLabel() {
    const out = $('zoomVal');
    if (out) out.textContent = zoomPercent() + ' %';
  }

  /**
   * Si el navegador tiene que agrandar el bitmap (el lienzo ocupa más píxeles de
   * pantalla que los que tiene), «pixelated» evita la copia borrosa. Al achicar,
   * en cambio, conviene el suavizado normal.
   */
  function updateViewRendering() {
    const cv = $('view');
    if (!cv) return;
    const shown = cv.clientWidth * viewport.scale;
    const crisp = cv.width > 0 && shown > cv.width * 1.001;
    const next = crisp ? 'pixelated' : '';
    if (cv.style.imageRendering !== next) cv.style.imageRendering = next;
  }

  /** Aplica zoom y desplazamiento al canvas visible (no toca los píxeles ni la exportación). */
  function applyView() {
    const cv = $('view');
    if (!cv) return;
    cv.style.transform = 'translate(' + viewport.x.toFixed(1) + 'px, ' + viewport.y.toFixed(1) + 'px) scale(' +
      viewport.scale.toFixed(4) + ')';
    updateViewRendering();
    updateZoomLabel();
  }

  /** 100 % real: la imagen se ve con todos sus píxeles, sin agrandar ni achicar. */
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

  /** Cambia el zoom dejando quieto el punto del lienzo que está bajo el cursor. */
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

  /**
   * Tamaño en CSS del lienzo: encaja en el stage (el zoom se aplica después con
   * la transform). Al fijarlo acá, el bitmap de la vista puede cambiar de tamaño
   * sin mover el layout.
   */
  function layoutView() {
    const view = $('view');
    const stage = $('stage');
    if (!view || !stage) return;
    // El alto de la vista lo limita styles.css (.stage canvas max-height: 58vh):
    // se descuenta acá para que el recuadro quede con la proporción exacta.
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

    // rueda = zoom alrededor del cursor
    stage.addEventListener('wheel', (e) => {
      if (e.target.closest && e.target.closest('.stage-tools')) return;
      e.preventDefault();
      const d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
      setViewZoom(viewport.scale * Math.exp(-d * 0.0015), e.clientX, e.clientY);
    }, { passive: false });

    // arrastrar con el mouse = mover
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

  /* ================================================================ *
   * 10. Bucle de animación
   * ================================================================ */
  function tick(now) {
    const dt = state.lastTs ? Math.min(0.12, (now - state.lastTs) / 1000) : 0;
    state.lastTs = now;

    if (state.playing && !state.exporting && timeActive()) {
      const dur = tlDur();
      state.time += dt * state.speed;
      // la vista da la vuelta en la duración de exportación (lo mismo que se exporta)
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

  /* ================================================================ *
   * 11. Eventos
   * ================================================================ */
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
      // el cuadro se lee antes de frenar: syncSheetUI vuelve a escribir el slider
      const cuadro = Number(e.target.value);
      // al elegir un cuadro a mano se frena todo, igual que el botón del timeline
      if (state.sheet) setPlaying(false);
      setSheetFrame(cuadro);
    });
    $('sheetPlay').addEventListener('click', () => {
      if (!state.sheet) return;
      togglePlay();
    });

    $('clearImage').addEventListener('click', () => {
      state.image = null;
      clearSheet();
      $('imageInfo').textContent = 'Sin imagen: el lienzo queda transparente y el efecto se aplica solo.';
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

  /** Un solo estado de reproducción: shader, timeline y cuadro de la hoja. */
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

  /* ================================================================ *
   * 12. Arranque
   * ================================================================ */

  /* Aviso al cerrar: el proyecto vive solo en esta pestaña, nada se guarda solo.
     Controles de vista (tiempo, zoom, nombre del preset) no disparan el aviso. */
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
    requestAnimationFrame(tick);
  }

  // expuesto para pruebas automáticas desde la consola
  window.ShaderStudio = {
    state: state, grabFrame: grabFrame, exportWebp: exportWebp, applyShader: applyShader,
    loadVertFile: loadVertFile, clearVert: clearVert, preprocessVert: preprocessVert, vertVaryingList: vertVaryingList,
    timeline: { setKey: tlSetKey, sample: tlSample, sync: syncTimeline, draw: drawTimeline },
    preprocess: preprocess, fixIntFloatMix: fixIntFloatMix, collectTypes: collectTypes, tokenize: tokenize,
    highlightGlsl: highlightGlsl,
    scopeTypes: scopeTypes, collectSignatures: collectSignatures,
    presets: { list: savedPresets, refresh: refreshPresetSelect },
    sheet: {
      parse: parseSheetXml, apply: applySheet, setAnim: setSheetAnim, setFrame: setSheetFrame,
      tick: sheetTick, frameAt: sheetFrameAt, info: sheetAnimInfo
    },
    loadWebP: loadWebP,
    spritemap: { load: loadSpritemapFiles, apply: applyAtlas, anims: atlasAnims }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
