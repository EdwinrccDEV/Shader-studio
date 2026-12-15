'use strict';
// Shader Studio — aplicar shader y parámetros (uniforms editables).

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
    state.shaderLabel = label || t('main.customLabel');
    state.shaderLabelCustom = !label;
    state.presetKey = (opts && opts.presetKey) || null;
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
    state.spriteRequired = sprite;
    $('statsSprite').textContent = sprite ? t('shader.spriteRequired') : t('shader.spriteOptional');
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
    state.statusInfo = {
      gd: !!gd, floatCount: floatCount, ignoredIncludes: ignoredIncludes,
      warnings: gd ? gd.warnings.slice() : []
    };
    state.statusOk = true;
    status.textContent = compiledStatusText();
    return true;
  } catch (err) {
    state.statusOk = false;
    status.className = 'status err';
    status.textContent = String(err && err.message ? err.message : err);
    $('glslOut').innerHTML = highlightGlsl(glsl || '');
    renderFragHighlight();
    $('statsShader').textContent = state.shaderLabel + t('shader.errorSuffix');
    return false;
  }
}

/** Texto de estado tras compilar (se rearma al cambiar de idioma). */
function compiledStatusText() {
  const info = state.statusInfo || {};
  return t('shader.compiled') +
    (info.gd ? t('shader.godot') : '') +
    (info.floatCount ? t('shader.conversions', { count: info.floatCount }) : '') +
    (info.ignoredIncludes ? t('shader.includes', { count: info.ignoredIncludes }) : '') +
    (state.vertSource ? t('shader.vertex', { name: state.vertName }) : '') +
    (info.warnings && info.warnings.length ? ' ' + info.warnings.map((k) => t(k)).join(' ') : '');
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
    p.textContent = t('sec4.emptyShader');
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
      const inp = numberInput(state.values[u.name], isInt ? 1 : (gm.step || 0.1));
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
