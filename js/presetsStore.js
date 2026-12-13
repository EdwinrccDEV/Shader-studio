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
