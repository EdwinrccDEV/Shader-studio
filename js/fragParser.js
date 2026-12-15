'use strict';
// Shader Studio — expansión y conversión de .frag a GLSL ES.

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
  const endTok = toks[b];
  if (!start || !endTok) return null;
  // constructor: int(...), float(...), vecN(...)
  if (start.kind === 'id' && toks[a + 1] && toks[a + 1].text === '(' && GL_SCALAR[start.text]) {
    if (matchingClose(toks, a + 1) !== b) return null;
    return {
      type: GL_SCALAR[start.text] === 'int' ? 'int' : 'float',
      start: start.start,
      end: endTok.end,
      literal: false
    };
  }
  if (start.kind === 'id' && toks[a + 1] && toks[a + 1].text === '.' && endTok.kind === 'id') {
    const ty = GL_SCALAR[start.text] || types.get(start.text);
    return ty ? { type: ty, start: start.start, end: endTok.end, literal: false } : null;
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
  if (!es3) {
    body = fixDynamicLoops(body, collectConstants(body));
    // Shadertoy usa texture(); en ES 1.00 es texture2D()
    body = body.split('\n').map((line) =>
      /^[ \t]*#/.test(line) ? line : line.replace(/\btexture\s*\(/g, 'texture2D(')
    ).join('\n');
  }
  const hoisted = hoistGlobals(body);
  body = hoisted.body;
  // Shadertoy puro: solo mainImage(out vec4, in vec2)
  const shadertoy = /\bvoid\s+mainImage\s*\(\s*(?:(?:out|inout|in)\s+)?vec4\s+\w+\s*,\s*(?:(?:out|inout|in)\s+)?vec2\s+\w+\s*\)/.test(body) &&
    !/\bvoid\s+main\s*\(/.test(body) &&
    !/^[ \t]*#define\s+mainImage\b/m.test(body);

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
  // Shadertoy: iResolution e iChannelN
  if (/\biResolution\b/.test(body) && !typed('iResolution')) {
    head.push('uniform vec2 iResolution;');
  }
  const samplerDecl = (name) => new RegExp('\\buniform\\s+(?:(?:lowp|mediump|highp)\\s+)?sampler2D\\s+' + name + '\\b').test(body);
  if (/\biChannel0\b/.test(body) && !samplerDecl('iChannel0') && !/#define\s+iChannel0\b/.test(body)) {
    head.push('#define iChannel0 bitmap');
  }
  for (let n = 1; n < 4; n++) {
    const ch = 'iChannel' + n;
    if (new RegExp('\\b' + ch + '\\b').test(body) && !samplerDecl(ch) &&
        !new RegExp('#define\\s+' + ch + '\\b').test(body)) {
      head.push('uniform sampler2D ' + ch + ';');
    }
  }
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
  if (!shadertoy && /\bfragColor\b/.test(body) && !/#define\s+fragColor\b/.test(body)) {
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
  const renameMain = wrapped && !shadertoy;
  const parts = [head.join('\n')];
  if (renameMain) parts.push('#define main fnfMain');
  parts.push('#line 1');
  parts.push(body);
  if (tail.length) parts.push(tail.join('\n'));
  if (wrapped || shadertoy) {
    if (renameMain) {
      parts.push('#undef main');
      parts.push('#undef mainImage');
    }
    parts.push('void main() {');
    for (const a of hoisted.assignments) parts.push('  ' + a);
    if (shadertoy) {
      parts.push('  mainImage(' + (es3 ? 'fnfFragColor' : 'gl_FragColor') + ', openfl_TextureCoordv * openfl_TextureSize);');
    } else {
      parts.push('  fnfMain();');
    }
    parts.push('}');
  }
  return parts.join('\n');
}
