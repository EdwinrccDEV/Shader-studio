'use strict';
// Shader Studio — resaltado del código y sincronía de scroll.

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
