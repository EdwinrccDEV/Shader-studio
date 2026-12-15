'use strict';
// Shader Studio — presets guardados por el usuario.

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

/** Nombre visible de un preset incluido. */
function presetLabel(key) {
  const p = PRESETS[key];
  if (!p) return '';
  const tr = t('preset.' + key);
  return tr !== 'preset.' + key ? tr : p.label;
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
  built.label = t('presets.builtIn');
  for (const key of Object.keys(PRESETS)) {
    const o = document.createElement('option');
    o.value = key;
    o.textContent = presetLabel(key) +
      (usesBitmap(PRESETS[key].source) ? t('presets.needsSprite') : t('presets.noSprite'));
    built.appendChild(o);
  }
  sel.appendChild(built);

  const saved = savedPresets();
  if (saved.length) {
    const group = document.createElement('optgroup');
    group.label = t('presets.saved');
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
  custom.textContent = t('common.custom');
  sel.appendChild(custom);

  const exists = Array.prototype.some.call(sel.options, (o) => o.value === current);
  sel.value = exists ? current : 'custom';
  syncPresetButtons();
}

/** Guarda el preset del editor. */
function saveCurrentPreset() {
  const src = $('fragSource').value;
  if (!src.trim()) {
    presetHint(t('presets.noCode'));
    return;
  }
  const suggested = String(state.shaderLabel || 'preset').replace(/\.(frag|glsl|gdshader)$/i, '');
  const name = ($('presetName').value.trim() || suggested).slice(0, 60);
  if (!name) {
    presetHint(t('presets.noName'));
    return;
  }
  const list = savedPresets();
  const at = list.findIndex((p) => p.name === name);
  if (at >= 0 && !window.confirm(t('presets.confirmReplace', { name: name }))) return;
  const entry = { name: name, source: src, savedAt: Date.now() };
  if (at >= 0) list[at] = entry;
  else list.push(entry);
  if (!storePresets(list)) {
    presetHint(t('presets.saveFail'));
    return;
  }
  $('presetName').value = name;
  refreshPresetSelect('local:' + name);
  presetHint(t('presets.savedMsg', { name: name, count: list.length }));
}

function deleteCurrentPreset() {
  const key = $('shaderPreset').value;
  if (key.indexOf('local:') !== 0) return;
  const name = key.slice(6);
  if (!window.confirm(t('presets.confirmDelete', { name: name }))) return;
  storePresets(savedPresets().filter((p) => p.name !== name));
  refreshPresetSelect('custom');
  presetHint(t('presets.deletedMsg', { name: name }));
}

function loadPreset(key) {
  const p = presetSource(key);
  if (!p) return;
  $('fragSource').value = p.source;
  $('shaderPreset').value = key;
  syncPresetButtons();
  applyShader(p.source, PRESETS[key] ? presetLabel(key) : p.label, { presetKey: PRESETS[key] ? key : null });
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
