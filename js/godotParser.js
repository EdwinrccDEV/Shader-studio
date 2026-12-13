'use strict';
// Shader Studio — traducción de .gdshader de Godot.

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
