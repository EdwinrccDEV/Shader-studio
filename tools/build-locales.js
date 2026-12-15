'use strict';
// Arma locales/bundle.js desde locales/*.json (respaldo para file://).
// Uso: node tools/build-locales.js
const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, '..', 'locales');
const langs = ['es', 'en', 'pt-BR'];
const all = {};
for (const code of langs) {
  all[code] = JSON.parse(fs.readFileSync(path.join(dir, code + '.json'), 'utf8'));
}
const out = 'window.SHADER_STUDIO_LOCALES = ' + JSON.stringify(all) + ';\n';
fs.writeFileSync(path.join(dir, 'bundle.js'), out, 'utf8');
console.log('locales/bundle.js: ' + langs.join(', ') + ' (' + Object.keys(all.es).length + ' claves)');
