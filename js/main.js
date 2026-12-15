'use strict';
// Shader Studio — eventos, arranque y API pública.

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
    applyShader($('fragSource').value);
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
    $('imageInfo').textContent = t('sec2.imageInfoDefault');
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
      $('imageInfo').textContent = t('main.imageHint');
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
    e.returnValue = t('main.unloadWarn');
    return e.returnValue;
  });
}

async function init() {
  try {
    await initI18n();
  } catch (err) {
    // sin traducciones: quedan los textos del HTML
  }
  wireLanguageSelect();
  try {
    initGL();
  } catch (err) {
    $('shaderStatus').className = 'status err';
    $('shaderStatus').textContent = t('main.webglUnavailable', { err: err && err.message ? err.message : err });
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
    $('statsBuildDate').textContent = when.toLocaleDateString(i18n.lang, {
      day: 'numeric', month: 'short', year: 'numeric'
    });
    chip.title = 'Commit ' + sha + ' · ' + when.toLocaleString(i18n.lang);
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
