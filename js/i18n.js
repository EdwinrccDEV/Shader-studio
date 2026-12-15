'use strict';
// Shader Studio — internacionalización (i18n).
// Textos en locales/<idioma>.json. locale/bundle.js es el respaldo para file://.

const I18N_STORAGE = 'shaderStudio.lang';
const I18N_FALLBACK = 'es';
const I18N_LANGS = ['es', 'en', 'pt-BR'];
const I18N_GUIDES = {
  es: 'https://github.com/EdwinrccDEV/Shader-studio/blob/main/README.md',
  en: 'https://github.com/EdwinrccDEV/Shader-studio/blob/main/README.en.md',
  'pt-BR': 'https://github.com/EdwinrccDEV/Shader-studio/blob/main/README.pt-BR.md'
};
const i18n = { lang: I18N_FALLBACK, dict: {}, fallback: {} };

/** Texto traducido. vars reemplaza los marcadores {nombre}. */
function t(key, vars) {
  let s = i18n.dict[key];
  if (s === undefined) s = i18n.fallback[key];
  if (s === undefined) s = key;
  if (vars) {
    s = String(s).replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? String(vars[k]) : m));
  }
  return s;
}

/** Singular o plural. */
function tn(one, other, n, vars) {
  return t(n === 1 ? one : other, vars);
}

function detectLang() {
  const list = (navigator.languages && navigator.languages.length)
    ? navigator.languages
    : [navigator.language || I18N_FALLBACK];
  for (const raw of list) {
    const l = String(raw || '').toLowerCase();
    if (l.indexOf('es') === 0) return 'es';
    if (l.indexOf('pt') === 0) return 'pt-BR';
    if (l.indexOf('en') === 0) return 'en';
  }
  return I18N_FALLBACK;
}

function savedLang() {
  try {
    const v = window.localStorage.getItem(I18N_STORAGE);
    return I18N_LANGS.indexOf(v) >= 0 ? v : '';
  } catch (e) {
    return '';
  }
}

function bundledLocale(code) {
  const all = window.SHADER_STUDIO_LOCALES;
  return (all && all[code]) || null;
}

async function fetchLocale(code) {
  try {
    if (typeof fetch !== 'function') return null;
    const res = await fetch('locales/' + code + '.json', { cache: 'no-cache' });
    if (!res.ok) return null;
    const data = await res.json();
    return data && typeof data === 'object' ? data : null;
  } catch (e) {
    return null; // file:// u otra causa: se usa el paquete local
  }
}

async function loadLocale(code) {
  const data = await fetchLocale(code);
  return data || bundledLocale(code) || {};
}

function applyLanguage(code, save) {
  if (I18N_LANGS.indexOf(code) < 0) code = I18N_FALLBACK;
  i18n.lang = code;
  document.documentElement.lang = code;
  document.title = t('doc.title');

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.getAttribute('data-i18n'));
  });
  document.querySelectorAll('[data-i18n-html]').forEach((el) => {
    el.innerHTML = t(el.getAttribute('data-i18n-html'));
  });
  document.querySelectorAll('[data-i18n-title]').forEach((el) => {
    el.title = t(el.getAttribute('data-i18n-title'));
  });
  document.querySelectorAll('[data-i18n-aria-label]').forEach((el) => {
    el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria-label')));
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    el.placeholder = t(el.getAttribute('data-i18n-placeholder'));
  });

  const guide = document.querySelector('a.guide-link');
  if (guide) guide.href = I18N_GUIDES[code] || I18N_GUIDES[I18N_FALLBACK];

  const sel = document.getElementById('langSelect');
  if (sel) sel.value = code;
  if (save) {
    try { window.localStorage.setItem(I18N_STORAGE, code); } catch (e) { /* localStorage bloqueado */ }
  }
  refreshLanguageUI();
}

/** Vuelve a pintar los textos dinámicos al cambiar de idioma. */
function refreshLanguageUI() {
  const api = window.ShaderStudio;
  if (!api || !api.state || !api.state.gl) return;
  const st = api.state;

  if (typeof refreshPresetSelect === 'function') refreshPresetSelect();
  if (typeof syncOutputUI === 'function') syncOutputUI();
  if (typeof rebuildParams === 'function') rebuildParams();
  if (typeof syncVertUI === 'function') syncVertUI();
  if (typeof applyTheme === 'function' && typeof currentTheme === 'function') applyTheme(currentTheme(), false);
  if (typeof syncSheetUI === 'function') syncSheetUI();
  if (typeof syncTimeline === 'function') syncTimeline();
  st.chipMode = '';
  if (typeof syncAnimationUI === 'function') syncAnimationUI();
  if (typeof updateExportInfo === 'function') updateExportInfo();

  const shaderEl = document.getElementById('statsShader');
  if (shaderEl && st.prog) {
    if (st.presetKey && typeof presetLabel === 'function') st.shaderLabel = presetLabel(st.presetKey);
    else if (st.shaderLabelCustom) st.shaderLabel = t('main.customLabel');
    shaderEl.textContent = st.shaderLabel;
  }
  if (st.presetKey && st.prog) {
    const sel = document.getElementById('shaderPreset');
    if (sel) sel.value = st.presetKey;
  }
  const spriteEl = document.getElementById('statsSprite');
  if (spriteEl && st.prog) {
    spriteEl.textContent = st.spriteRequired ? t('shader.spriteRequired') : t('shader.spriteOptional');
  }
  if (st.statusOk && typeof compiledStatusText === 'function') {
    const statusEl = document.getElementById('shaderStatus');
    if (statusEl) statusEl.textContent = compiledStatusText();
  }
  if (typeof checkShaderAlpha === 'function') checkShaderAlpha();
  if (typeof setTime === 'function') setTime(st.time);
}

async function initI18n() {
  const wanted = savedLang() || detectLang();
  const fallback = await loadLocale(I18N_FALLBACK);
  const dict = wanted === I18N_FALLBACK ? fallback : await loadLocale(wanted);
  i18n.fallback = fallback || {};
  const ok = wanted === I18N_FALLBACK ? Object.keys(fallback || {}).length > 0 : false;
  i18n.dict = (wanted !== I18N_FALLBACK && Object.keys(dict || {}).length) ? dict : (fallback || {});
  const lang = (wanted !== I18N_FALLBACK && Object.keys(dict || {}).length) ? wanted : I18N_FALLBACK;
  i18n.lang = lang;
  applyLanguage(lang);
  return ok || lang !== I18N_FALLBACK;
}

async function setLanguage(code) {
  if (I18N_LANGS.indexOf(code) < 0 || code === i18n.lang) return;
  const dict = await loadLocale(code);
  if (!dict || !Object.keys(dict).length) return;
  i18n.dict = dict;
  applyLanguage(code, true);
}

function wireLanguageSelect() {
  const sel = document.getElementById('langSelect');
  if (!sel) return;
  sel.value = i18n.lang;
  sel.addEventListener('change', (e) => setLanguage(e.target.value));
}
