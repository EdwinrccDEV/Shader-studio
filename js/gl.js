'use strict';
// Shader Studio — WebGL: programa, texturas, render, cuadro y vista.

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

/** Vuelve transparente el color elegido (borde suave, sin halo). */
function keyByColor(ctx, w, h, hex) {
  if (!w || !h) return;
  const k = hexToRgb(hex);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const near = 0.06; // diferencia mínima con la clave para no tocar el píxel
  const far = 0.32;  // diferencia a partir de la cual el píxel es opaco
  const kr = k[0], kg = k[1], kb = k[2];
  const keyR = Math.max(1 - kr, 1e-4), keyG = Math.max(1 - kg, 1e-4), keyB = Math.max(1 - kb, 1e-4);
  const keyRn = Math.max(kr, 1e-4), keyGn = Math.max(kg, 1e-4), keyBn = Math.max(kb, 1e-4);
  // Opacidad real del píxel si es una mezcla del color clave con un color del sprite.
  const cover = (p, key, up, down) => (p > key ? (p - key) / up : (key - p) / down);
  const clean = (i, a0) => {
    const r = d[i] / 255;
    const g = d[i + 1] / 255;
    const b = d[i + 2] / 255;
    const dr = r - kr, dg = g - kg, db = b - kb;
    const dist = Math.max(Math.abs(dr), Math.abs(dg), Math.abs(db));
    if (dist <= near) { d[i + 3] = 0; return; }
    if (dist >= far) return;
    const pc = Math.min(1, Math.max(
      cover(r, kr, keyR, keyRn),
      cover(g, kg, keyG, keyGn),
      cover(b, kb, keyB, keyBn)
    ));
    if (pc <= near) { d[i + 3] = 0; return; }
    const a = (pc - near) / (1 - near);
    d[i + 3] = Math.round(a0 * a);
    // Descontaminar: quitar el color clave mezclado en el borde.
    const inv = 1 / a;
    const keep = 1 - a;
    d[i] = Math.max(0, Math.min(255, Math.round((r - keep * kr) * inv * 255)));
    d[i + 1] = Math.max(0, Math.min(255, Math.round((g - keep * kg) * inv * 255)));
    d[i + 2] = Math.max(0, Math.min(255, Math.round((b - keep * kb) * inv * 255)));
  };

  const done = new Uint8Array(w * h);
  for (let p = 0, i = 0; p < done.length; p++, i += 4) {
    const a0 = d[i + 3];
    if (a0 === 0) { done[p] = 1; continue; } // fuera de la imagen: no tocar
    const before = a0;
    clean(i, a0);
    if (d[i + 3] !== before) done[p] = 1;
  }

  // Segunda pasada: el borde que toca el fondo transparente suele ser una mezcla
  // clara del color clave; se limpia aunque esté lejos del color exacto.
  const edgeFar = 0.55;
  const alpha = new Uint8Array(w * h);
  for (let pass = 0; pass < 2; pass++) {
    for (let p = 0; p < w * h; p++) alpha[p] = d[p * 4 + 3];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = y * w + x;
        const i = p * 4;
        if (done[p] || alpha[p] === 0) continue;
        let border = false;
        for (let dy = -1; dy <= 1 && !border; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= h) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            if ((dx === 0 && dy === 0) || nx < 0 || nx >= w) continue;
            if (alpha[ny * w + nx] === 0) { border = true; break; }
          }
        }
        if (!border) continue;
        const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
        const dist = Math.max(Math.abs(r - kr), Math.abs(g - kg), Math.abs(b - kb));
        if (dist >= edgeFar) { done[p] = 1; continue; }
        done[p] = 1;
        const a0 = alpha[p];
        const pc = Math.min(1, Math.max(
          cover(r, kr, keyR, keyRn),
          cover(g, kg, keyG, keyGn),
          cover(b, kb, keyB, keyBn)
        ));
        if (pc <= near) { d[i + 3] = 0; continue; }
        const a = (pc - near) / (1 - near);
        d[i + 3] = Math.round(a0 * a);
        const inv = 1 / a;
        const keep = 1 - a;
        d[i] = Math.max(0, Math.min(255, Math.round((r - keep * kr) * inv * 255)));
        d[i + 1] = Math.max(0, Math.min(255, Math.round((g - keep * kg) * inv * 255)));
        d[i + 2] = Math.max(0, Math.min(255, Math.round((b - keep * kb) * inv * 255)));
      }
    }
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
