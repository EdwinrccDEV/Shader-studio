// Motor de spritemaps (texture atlas de Adobe Animate) de Funkin To Funky.
// Adaptado de Funky Atlas (atlas-engine.js) para Shader Studio: dibuja cada cuadro del atlas
// en un canvas y lo entrega al shader como si fuera un sprite suelto.
//
// Lee Animation.json + spritemapN.json + imágenes y dibuja cualquier frame en un canvas.
// Entiende el formato corto (AN/SD), el largo (ANIMATION/SYMBOL_DICTIONARY) y el de
// Better Texture Atlas (carpeta LIBRARY + metadata.json).
//
// Las reglas de reproducción y la tabla de contraste siguen a flxanimate, y la lectura de LIBRARY
// a FrameForge (ambos MIT, ver LICENSES.txt).
(function () {
    'use strict';

    const IDENTITY = [1, 0, 0, 1, 0, 0];
    const MAX_DEPTH = 32;
    const TINT_CACHE_PIXELS = 12e6;
    const FILTER_CACHE_PIXELS = 24e6;
    const FAR_AWAY = 50000; // piezas basura que Animate deja a millones de píxeles del dibujo

    /** Primer campo presente: cada dato tiene un nombre corto y uno largo según el exportador. */
    function pick(obj, ...names) {
        if (obj) for (const n of names) if (obj[n] !== undefined && obj[n] !== null) return obj[n];
        return undefined;
    }

    const list = v => Array.isArray(v) ? v : [];

    // ── Matrices [a, b, c, d, tx, ty] ──────────────────────────────────────

    function mul(A, B) {
        return [
            A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1],
            A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3],
            A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5],
        ];
    }

    function readMatrix(el) {
        const mx = pick(el, 'MX', 'Matrix');
        const m = pick(el, 'M3D', 'Matrix3D');
        let out = IDENTITY;
        if (Array.isArray(mx) && mx.length >= 6) out = mx.slice(0, 6);
        else if (Array.isArray(m) && m.length >= 16) out = [m[0], m[1], m[4], m[5], m[12], m[13]];
        else if (m && m.m00 !== undefined) out = [m.m00, m.m01, m.m10, m.m11, m.m30, m.m31];
        const pos = pick(el, 'POS', 'Position');
        if (pos) out = [out[0], out[1], out[2], out[3], out[4] + (pos.x || 0), out[5] + (pos.y || 0)];
        return out.every(Number.isFinite) ? out : IDENTITY;
    }

    // ── Color: cada canal es valor * mult + offset ─────────────────────────

    function readColor(c) {
        if (!c) return null;
        const mode = pick(c, 'M', 'mode');
        const num = (def, ...names) => { const v = Number(pick(c, ...names)); return Number.isFinite(v) ? v : def; };
        const out = { m: [1, 1, 1, 1], o: [0, 0, 0, 0] };
        if (mode === 'CA' || mode === 'Alpha') {
            out.m[3] = num(1, 'AM', 'alphaMultiplier');
        } else if (mode === 'CBRT' || mode === 'Brightness') {
            const b = num(0, 'BRT', 'Brightness', 'brightness');
            out.m = [1 - Math.abs(b), 1 - Math.abs(b), 1 - Math.abs(b), 1];
            if (b > 0) out.o = [255 * b, 255 * b, 255 * b, 0];
        } else if (mode === 'T' || mode === 'Tint') {
            const k = num(1, 'TM', 'tintMultiplier');
            const rgb = hexColor(pick(c, 'TC', 'tintColor'));
            out.m = [1 - k, 1 - k, 1 - k, 1];
            out.o = [rgb[0] * k, rgb[1] * k, rgb[2] * k, 0];
        } else if (mode === 'AD' || mode === 'Advanced') {
            out.m = [num(1, 'RM', 'RedMultiplier', 'redMultiplier'), num(1, 'GM', 'greenMultiplier'),
                num(1, 'BM', 'blueMultiplier'), num(1, 'AM', 'alphaMultiplier')];
            out.o = [num(0, 'RO', 'redOffset'), num(0, 'GO', 'greenOffset'),
                num(0, 'BO', 'blueOffset'), num(0, 'AO', 'AlphaOffset', 'alphaOffset')];
        } else return null;
        return out;
    }

    /** Aplica primero el color del hijo y después el del padre. */
    function concatColor(parent, child) {
        if (!parent) return child;
        if (!child) return parent;
        return {
            m: child.m.map((v, i) => v * parent.m[i]),
            o: child.o.map((v, i) => v * parent.m[i] + parent.o[i]),
        };
    }

    const isInvisible = c => !!c && c.m[3] <= 0.002 && c.o[3] <= 0.5;
    const onlyAlpha = c => c.m[0] === 1 && c.m[1] === 1 && c.m[2] === 1 && !c.o[0] && !c.o[1] && !c.o[2] && !c.o[3];
    const clampAlpha = v => Math.max(0, Math.min(1, v));

    function hexColor(text) {
        const n = parseInt(String(text || '#000000').replace(/^#|^0x/i, ''), 16) || 0;
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }

    /** Colorea un canvas ya dibujado (todo salvo el alfa simple, que se aplica al pegarlo). */
    function applyColorToCanvas(canvas, color) {
        const ctx = canvas.getContext('2d');
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const d = img.data, m = color.m, o = color.o;
        const am = o[3] ? m[3] : 1; // el multiplicador de alfa solo va aquí si hay offset de alfa
        for (let i = 0; i < d.length; i += 4) {
            if (!d[i + 3]) continue;
            d[i] = d[i] * m[0] + o[0]; // Uint8ClampedArray recorta a 0-255
            d[i + 1] = d[i + 1] * m[1] + o[1];
            d[i + 2] = d[i + 2] * m[2] + o[2];
            if (o[3]) d[i + 3] = d[i + 3] * am + o[3];
        }
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.putImageData(img, 0, 0);
    }

    // ── Filtros ────────────────────────────────────────────────────────────

    const FILTER_NAMES = {
        BlurFilter: 'BLF', GlowFilter: 'GF', DropShadowFilter: 'DSF', AdjustColorFilter: 'ACF',
        BevelFilter: 'BF', GradientGlowFilter: 'GGF', GradientBevelFilter: 'GBF',
    };

    /** Los filtros vienen como objeto {BLF: {...}} o como lista [{N: 'BLF', ...}]. */
    function readFilters(F) {
        if (!F) return null;
        const raw = Array.isArray(F) ? F.map(f => [pick(f, 'N', 'name'), f]) : Object.entries(F);
        const out = raw.map(([name, f]) => {
            const key = String(name || '').split('_')[0];
            const type = FILTER_NAMES[key] || key;
            const num = (def, ...names) => { const v = Number(pick(f, ...names)); return Number.isFinite(v) ? v : def; };
            return {
                type,
                bx: num(0, 'BLX', 'blurX'), by: num(0, 'BLY', 'blurY'),
                q: Math.max(1, Math.min(15, Math.round(num(1, 'Q', 'quality')))),
                color: hexColor(pick(f, 'C', 'color')),
                alpha: num(1, 'A', 'alpha'), strength: num(1, 'STR', 'strength'),
                dist: num(0, 'DST', 'distance'), angle: num(45, 'AL', 'angle') * Math.PI / 180,
                inner: !!pick(f, 'IN', 'inner'), knockout: !!pick(f, 'KK', 'knockout'), hide: !!pick(f, 'HO', 'hideObject'),
                brightness: num(0, 'BRT', 'brightness'), contrast: num(0, 'CT', 'contrast'),
                saturation: num(0, 'SAT', 'saturation'), hue: num(0, 'H', 'hue'),
            };
        }).filter(f => {
            if (f.type === 'ACF') return f.brightness || f.contrast || f.saturation || f.hue;
            if (f.type === 'BLF') return f.bx > 1 || f.by > 1;
            return true;
        });
        return out.length ? out : null;
    }

    /** Píxeles que un filtro puede pintar fuera del dibujo. Más allá de ~2,5 sigmas ya no se ve nada. */
    function filterReach(filters, scale) {
        let x = 0, y = 0;
        for (const f of filters) {
            if (f.type === 'ACF' || (f.inner && f.type !== 'BLF')) continue;
            const reach = b => b > 1 ? Math.min(f.q * b / 2, 2.5 * Math.sqrt(f.q / 12) * b) + 1 : 0;
            x += (reach(f.bx) + (f.type === 'DSF' ? Math.abs(f.dist * Math.cos(f.angle)) : 0)) * scale;
            y += (reach(f.by) + (f.type === 'DSF' ? Math.abs(f.dist * Math.sin(f.angle)) : 0)) * scale;
        }
        return [Math.ceil(x), Math.ceil(y)];
    }

    /** Desenfoque de caja repetido, como el de Flash. data tiene `ch` valores por píxel. */
    function boxBlur(data, w, h, ch, bx, by, quality) {
        let src = data, dst = new Float32Array(data.length);
        const run = (count, lines, step, lineStep, size, pass) => {
            const n = Math.max(1, Math.round(size));
            if (n < 2) return;
            const left = (n >> 1) - (n % 2 === 0 && pass % 2 ? 1 : 0), right = n - 1 - left;
            for (let line = 0; line < lines; line++) {
                for (let c = 0; c < ch; c++) {
                    const base = line * lineStep + c;
                    let sum = 0;
                    for (let i = 0; i <= Math.min(right, count - 1); i++) sum += src[base + i * step];
                    for (let i = 0; i < count; i++) {
                        dst[base + i * step] = sum / n;
                        const add = i + right + 1, sub = i - left;
                        if (add < count) sum += src[base + add * step];
                        if (sub >= 0) sum -= src[base + sub * step];
                    }
                }
            }
            [src, dst] = [dst, src];
        };
        for (let p = 0; p < quality; p++) {
            run(w, h, ch, w * ch, bx, p);
            run(h, w, w * ch, ch, by, p);
        }
        return src;
    }

    const CONTRAST = [0, .01, .02, .04, .05, .06, .07, .08, .1, .11, .12, .14, .15, .16, .17, .18, .2, .21, .22, .24,
        .25, .27, .28, .3, .32, .34, .36, .38, .4, .42, .44, .46, .48, .5, .53, .56, .59, .62, .65, .68,
        .71, .74, .77, .8, .83, .86, .89, .92, .95, .98, 1, 1.06, 1.12, 1.18, 1.24, 1.3, 1.36, 1.42, 1.48, 1.54,
        1.6, 1.66, 1.72, 1.78, 1.84, 1.9, 1.96, 2, 2.12, 2.25, 2.37, 2.5, 2.62, 2.75, 2.87, 3, 3.2, 3.4, 3.6, 3.8,
        4, 4.3, 4.7, 4.9, 5, 5.5, 6, 6.5, 6.8, 7, 7.3, 7.5, 7.8, 8, 8.4, 8.7, 9, 9.4, 9.6, 9.8, 10];

    function adjustColor(d, f) {
        const bright = f.brightness * 2;
        const cv = Math.max(-100, Math.min(100, Math.trunc(f.contrast)));
        const k = (cv > 0 ? CONTRAST[cv] : cv / 100) + 1;
        const kOff = 63.5 * (1 - k);
        const s = f.saturation > 0 ? 1 + 3 * f.saturation / 100 : 1 + f.saturation / 100;
        // Matriz estándar de rotación de tono (la de feColorMatrix hueRotate).
        const a = f.hue * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
        const H = [
            .213 + cos * .787 - sin * .213, .715 - cos * .715 - sin * .715, .072 - cos * .072 + sin * .928,
            .213 - cos * .213 + sin * .143, .715 + cos * .285 + sin * .140, .072 - cos * .072 - sin * .283,
            .213 - cos * .213 - sin * .787, .715 - cos * .715 + sin * .715, .072 + cos * .928 + sin * .072,
        ];
        for (let i = 0; i < d.length; i += 4) {
            if (!d[i + 3]) continue;
            let r = (d[i] + bright) * k + kOff, g = (d[i + 1] + bright) * k + kOff, b = (d[i + 2] + bright) * k + kOff;
            const lum = (r * .3086 + g * .6094 + b * .082) * (1 - s);
            r = lum + r * s; g = lum + g * s; b = lum + b * s;
            d[i] = r * H[0] + g * H[1] + b * H[2];
            d[i + 1] = r * H[3] + g * H[4] + b * H[5];
            d[i + 2] = r * H[6] + g * H[7] + b * H[8];
        }
    }

    function blurImage(d, w, h, f, scale) {
        const p = new Float32Array(d.length); // con alfa premultiplicado, para no arrastrar color de lo transparente
        for (let i = 0; i < d.length; i += 4) {
            const a = d[i + 3];
            if (!a) continue;
            p[i] = d[i] * a; p[i + 1] = d[i + 1] * a; p[i + 2] = d[i + 2] * a; p[i + 3] = a;
        }
        const out = boxBlur(p, w, h, 4, f.bx * scale, f.by * scale, f.q);
        for (let i = 0; i < d.length; i += 4) {
            const a = out[i + 3];
            if (a < 0.25) { d[i] = d[i + 1] = d[i + 2] = d[i + 3] = 0; continue; }
            d[i] = out[i] / a; d[i + 1] = out[i + 1] / a; d[i + 2] = out[i + 2] / a; d[i + 3] = a;
        }
    }

    /** Resplandor (GF) y sombra paralela (DSF). */
    function glowImage(d, w, h, f, scale) {
        const dx = f.type === 'DSF' ? Math.round(f.dist * Math.cos(f.angle) * scale) : 0;
        const dy = f.type === 'DSF' ? Math.round(f.dist * Math.sin(f.angle) * scale) : 0;
        let a = new Float32Array(w * h);
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const sx = x - dx, sy = y - dy;
                const v = sx >= 0 && sy >= 0 && sx < w && sy < h ? d[(sy * w + sx) * 4 + 3] / 255 : 0;
                a[y * w + x] = f.inner ? 1 - v : v;
            }
        }
        a = boxBlur(a, w, h, 1, f.bx * scale, f.by * scale, f.q);
        for (let p = 0, i = 0; p < a.length; p++, i += 4) {
            const sa = d[i + 3] / 255;
            let ga = Math.max(0, Math.min(1, a[p] * f.strength)) * f.alpha;
            if (f.inner) ga *= sa; else if (!f.hide) ga *= 1 - sa;
            // Peso con el que se conserva el dibujo original
            let keep = f.knockout || f.hide ? 0 : sa;
            if (f.inner && keep) keep = sa - ga;
            const oa = keep + ga;
            if (oa <= 0) { d[i + 3] = 0; continue; }
            for (let c = 0; c < 3; c++) d[i + c] = (d[i + c] * keep + f.color[c] * ga) / oa;
            d[i + 3] = oa * 255;
        }
    }

    // ── Modos de fusión (numeración de OpenFL) ─────────────────────────────

    const BLENDS = {
        0: 'lighter', 2: 'darken', 3: 'difference', 4: 'destination-out', 5: 'hard-light',
        8: 'lighten', 9: 'multiply', 11: 'overlay', 12: 'screen',
    };

    function readBlend(el) {
        let b = pick(el, 'B', 'blend');
        if (b === undefined) {
            const m = /_bl(\d+)_/.exec(String(pick(el, 'IN', 'Instance_Name') || ''));
            if (m) b = m[1];
        }
        return b === undefined ? null : (BLENDS[b] || null);
    }

    // ── Líneas de tiempo ───────────────────────────────────────────────────

    function readElement(e) {
        const asi = pick(e, 'ASI', 'ATLAS_SPRITE_instance');
        if (asi) return { sprite: String(pick(asi, 'N', 'name')), m: readMatrix(asi), blend: readBlend(asi), color: readColor(asi.C) };
        const si = pick(e, 'SI', 'SYMBOL_Instance');
        if (!si) return null;
        const m = readMatrix(si);
        const common = { blend: readBlend(si), color: readColor(pick(si, 'C', 'color')), filters: readFilters(pick(si, 'F', 'filters')) };
        const bitmap = pick(si, 'BM', 'bitmap');
        if (bitmap && pick(bitmap, 'N', 'name')) {
            return { sprite: String(pick(bitmap, 'N', 'name')), m: mul(m, readMatrix(bitmap)), ...common };
        }
        const loop = String(pick(si, 'LP', 'loop') || 'LP');
        const type = pick(si, 'ST', 'symbolType');
        return {
            symbol: String(pick(si, 'SN', 'SYMBOL_name')), m, ...common,
            first: Number(pick(si, 'FF', 'firstFrame')) || 0,
            loop: /^(PO|playonce)/i.test(loop) ? 'once' : /^(SF|singleframe)/i.test(loop) ? 'single' : 'loop',
            reverse: /^(LP|PO)R$/.test(loop),
            clip: type === 'MC' || type === 'movieclip',
        };
    }

    function readTimeline(tl) {
        const layers = list(pick(tl, 'L', 'LAYERS')).map(l => {
            const at = []; // frame → keyframe activo
            const labels = [];
            for (const fr of list(pick(l, 'FR', 'Frames'))) {
                const start = Number(pick(fr, 'I', 'index')) || 0;
                const duration = Math.max(1, Number(pick(fr, 'DU', 'duration')) || 1);
                const name = pick(fr, 'N', 'name');
                const kf = {
                    start, duration,
                    els: list(pick(fr, 'E', 'elements')).map(readElement).filter(Boolean),
                    color: readColor(pick(fr, 'C', 'color')),
                    filters: readFilters(pick(fr, 'F', 'filters')),
                    blend: readBlend(fr),
                };
                if (name && name !== 'None') labels.push({ name: String(name), start, duration });
                for (let i = start; i < start + duration; i++) if (!at[i]) at[i] = kf;
            }
            const type = String(pick(l, 'LT', 'Layer_type') || '');
            return {
                name: String(pick(l, 'LN', 'Layer_name') || ''), at, labels,
                isMask: /^Cl(p|ipper)$/i.test(type), clippedBy: pick(l, 'Clpb', 'Clipped_by') || null,
            };
        });
        for (const l of layers) l.mask = l.clippedBy ? layers.find(x => x.isMask && x.name === l.clippedBy) || null : null;
        return { layers, length: layers.reduce((n, l) => Math.max(n, l.at.length), 0) };
    }

    function union(a, b) {
        if (!a) return b;
        if (!b) return a;
        return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
    }

    function intersect(a, b) {
        if (!a || !b) return null;
        const r = [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
        return r[2] > r[0] && r[3] > r[1] ? r : null;
    }

    const area = b => b ? (b[2] - b[0]) * (b[3] - b[1]) : 0;

    /** Guarda en una caché limitada por píxeles; se descarta lo que lleva más tiempo sin usarse. */
    function remember(cache, key, value, size, limit) {
        if (cache.map.delete(key)) cache.pixels -= size(value);
        cache.map.set(key, value);
        cache.pixels += size(value);
        for (const [k, old] of cache.map) {
            if (cache.pixels <= limit || k === key) break;
            cache.pixels -= size(old);
            cache.map.delete(k);
        }
    }

    const parseJson = text => JSON.parse(text.replace(/^﻿/, ''));

    class Atlas {
        /**
         * @param anim  Animation.json ya leído
         * @param maps  [{ json, image }] — uno por cada spritemap
         * @param extra { library: [{ name, json }], metadata } del formato Better Texture Atlas
         */
        constructor(anim, maps, extra = {}) {
            const an = pick(anim, 'AN', 'ANIMATION');
            const tl = pick(an, 'TL', 'TIMELINE');
            if (!tl) throw new Error('animation: Animation.json no contiene ninguna animación');

            this.sprites = new Map();
            for (const { json, image } of maps) {
                const atlas = pick(json, 'ATLAS', 'atlas');
                const meta = pick(json, 'meta') || pick(atlas, 'meta') || {};
                // Con resolución 0.5 la imagen está a la mitad: se dibuja al doble para encajar.
                const scale = 1 / (parseFloat(meta.resolution) || 1);
                for (const s of list(pick(atlas, 'SPRITES'))) {
                    const sp = s.SPRITE || s;
                    this.sprites.set(String(sp.name), { image, x: sp.x, y: sp.y, w: sp.w, h: sp.h, rotated: !!sp.rotated, scale });
                }
            }
            if (!this.sprites.size) throw new Error('spritemap: el JSON del spritemap no contiene sprites');

            this.symbols = new Map();
            for (const s of list(pick(pick(anim, 'SD', 'SYMBOL_DICTIONARY'), 'S', 'Symbols'))) {
                this.symbols.set(String(pick(s, 'SN', 'SYMBOL_name')), readTimeline(pick(s, 'TL', 'TIMELINE')));
            }
            for (const { name, json } of extra.library || []) {
                if (!this.symbols.has(name)) this.symbols.set(name, readTimeline(pick(json, 'TL', 'TIMELINE') || json));
            }

            this.root = readTimeline(tl);
            this.name = String(pick(an, 'SN', 'SYMBOL_name') || pick(an, 'N', 'name') || 'timeline');
            const md = pick(anim, 'MD', 'metadata') || extra.metadata || {};
            this.fps = Number(pick(md, 'FRT', 'framerate')) || 24;
            this.smooth = true;          // false = pixel art
            this.playMovieClips = false; // los engines muestran los MovieClip parados en su primer frame
            this.scale = 1;
            this._tints = { map: new Map(), pixels: 0 };
            this._filtered = { map: new Map(), pixels: 0 };
            this.missing = this._findMissing();
        }

        /** Libera las imágenes sin esperar al recolector. El atlas ya no se puede volver a dibujar. */
        dispose() {
            for (const image of new Set([...this.sprites.values()].map(s => s.image))) {
                if (image && typeof image.close === 'function') image.close(); // ImageBitmap; el canvas del .astc no tiene close
            }
            this.sprites.clear();
        }

        _findMissing() {
            const sprites = new Set(), symbols = new Set(), filters = new Set();
            let clips = false;
            for (const tl of [this.root, ...this.symbols.values()]) {
                for (const l of tl.layers) for (const kf of new Set(l.at)) for (const el of kf ? kf.els : []) {
                    if (el.sprite !== undefined && !this.sprites.has(el.sprite)) sprites.add(el.sprite);
                    if (el.symbol !== undefined && !this.symbols.has(el.symbol)) symbols.add(el.symbol);
                    if (el.clip && (this.symbols.get(el.symbol) || {}).length > 1) clips = true;
                    for (const f of el.filters || []) if (/^(BF|GGF|GBF)$/.test(f.type)) filters.add(f.type);
                }
            }
            this.hasMovieClips = clips;
            return { sprites: [...sprites], symbols: [...symbols], filters: [...filters] };
        }

        // ── Lista de animaciones ───────────────────────────────────────────

        /** Elementos que se ven en un frame, sin contar las máscaras. */
        _elementsAt(tl, frame) {
            return tl.layers.flatMap(l => l.isMask || !l.at[frame] ? [] : l.at[frame].els);
        }

        /**
         * Devuelve [{ name, kind, tl, start, duration, group }]:
         *  - 'main':  lo que casi seguro quiere el usuario (va marcado de serie)
         *  - 'extra': otras animaciones completas
         *  - 'part':  piezas sueltas (brazos, cabezas...)
         */
        getAnimations() {
            const out = [], used = new Set();
            const add = (group, kind, name, tl, start, duration) => {
                if (duration < 1) return;
                let visible = false;
                for (let f = start; f < start + duration && !visible; f++) visible = !!this._boxTimeline(tl, f, IDENTITY, 0);
                if (!visible) return;
                if (kind === 'symbol') used.add(tl);
                out.push({ group, kind, name, tl, start, duration });
            };
            const len = name => (this.symbols.get(name) || { length: 0 }).length;
            const root = this.root;
            const rootRefs = new Set(), subRefs = new Set(), shown = new Set();
            for (const l of root.layers) for (const kf of new Set(l.at)) for (const el of kf ? kf.els : []) if (el.symbol !== undefined) rootRefs.add(el.symbol);
            for (const tl of this.symbols.values()) for (const l of tl.layers) for (const kf of new Set(l.at)) for (const el of kf ? kf.els : []) if (el.symbol !== undefined) subRefs.add(el.symbol);

            // 1. Etiquetas de la línea de tiempo
            const labels = root.layers.flatMap(l => l.labels).sort((a, b) => a.start - b.start);
            for (const lb of labels) {
                if (shown.has(lb.name)) continue;
                shown.add(lb.name);
                const els = this._elementsAt(root, lb.start);
                // Etiqueta de un solo frame sobre un símbolo animado: es un marcador, la animación es el símbolo.
                if (lb.duration === 1 && els.length === 1 && len(els[0].symbol) > 1) add('main', 'symbol', lb.name, this.symbols.get(els[0].symbol), 0, len(els[0].symbol));
                else add('main', 'label', lb.name, root, lb.start, lb.duration);
            }

            // 2. Sin etiquetas: la línea de tiempo es o bien un "muestrario" de símbolos, o bien la propia animación
            if (!labels.length) {
                const refs = [...rootRefs].filter(n => len(n) > 0);
                const animated = refs.filter(n => len(n) > 1);
                let single = 0;
                for (let f = 0; f < root.length; f++) {
                    const els = this._elementsAt(root, f);
                    if (els.length <= 1 && els.every(e => e.symbol !== undefined)) single++;
                }
                const mostlyAnimated = refs.length > 1 && animated.length * 2 >= refs.length;
                const showcase = animated.length > 0 && (root.length === 1 ||
                    (mostlyAnimated && (single >= root.length * 0.8 || (refs.length > 3 && this._isGrid(root)))));
                if (showcase) for (const n of refs) add('main', 'symbol', n, this.symbols.get(n), 0, len(n));
            }

            // 3. El resto, por si hace falta
            const mainCount = out.length;
            const wholeIsLabel = out.some(a => a.tl === root && a.start === 0 && a.duration === root.length);
            if (!wholeIsLabel) add(mainCount ? 'extra' : 'main', 'timeline', this.name, root, 0, root.length);
            for (const [name, tl] of this.symbols) {
                if (used.has(tl)) continue;
                const loose = !rootRefs.has(name) && !subRefs.has(name);
                const standalone = labels.length && rootRefs.has(name) && !subRefs.has(name);
                add(tl.length > 1 && (loose || standalone) ? 'extra' : 'part', 'symbol', name, tl, 0, tl.length);
            }
            return out;
        }

        /** Varias animaciones colocadas una al lado de otra, sin tocarse: un muestrario, no un personaje montado. */
        _isGrid(tl) {
            const els = this._elementsAt(tl, 0);
            if (els.length < 4 || els.some(e => e.symbol === undefined)) return false;
            const boxes = els.map(e => this._boxElement(e, 0, IDENTITY, 0)).filter(Boolean);
            let touching = 0;
            boxes.forEach((a, i) => { if (boxes.some((b, j) => i !== j && area(intersect(a, b)) > 0.15 * Math.min(area(a), area(b)))) touching++; });
            return touching * 4 <= boxes.length;
        }

        // ── Reproducción ───────────────────────────────────────────────────

        _childFrame(el, local, length) {
            if (length < 2) return 0;
            if (el.clip && !this.playMovieClips) return Math.min(el.first, length - 1);
            const f = el.reverse ? el.first - local : el.first + local;
            if (el.loop === 'single') return Math.max(0, Math.min(el.first, length - 1));
            if (el.loop === 'once') return Math.max(0, Math.min(f, length - 1));
            return ((f % length) + length) % length;
        }

        // ── Tamaño ─────────────────────────────────────────────────────────

        _boxElement(el, local, M, depth) {
            if (isInvisible(el.color)) return null;
            const M2 = mul(M, el.m);
            let box = null;
            if (el.sprite !== undefined) {
                const sp = this.sprites.get(el.sprite);
                if (!sp) return null;
                const w = (sp.rotated ? sp.h : sp.w) * sp.scale, h = (sp.rotated ? sp.w : sp.h) * sp.scale;
                for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) {
                    const X = M2[0] * x + M2[2] * y + M2[4], Y = M2[1] * x + M2[3] * y + M2[5];
                    if (Math.abs(X) > FAR_AWAY || Math.abs(Y) > FAR_AWAY) return null;
                    box = union(box, [X, Y, X, Y]);
                }
            } else {
                const tl = this.symbols.get(el.symbol);
                if (tl) box = this._boxTimeline(tl, this._childFrame(el, local, tl.length), M2, depth + 1);
            }
            return box && el.filters ? this._grow(box, el.filters) : box;
        }

        _grow(box, filters) {
            const [x, y] = filterReach(filters, this.scale);
            return [box[0] - x, box[1] - y, box[2] + x, box[3] + y];
        }

        _boxLayer(layer, frame, M, depth) {
            const kf = layer.at[frame];
            if (!kf || isInvisible(kf.color)) return null;
            let box = null;
            for (const el of kf.els) box = union(box, this._boxElement(el, frame - kf.start, M, depth));
            return box && kf.filters ? this._grow(box, kf.filters) : box;
        }

        _boxTimeline(tl, frame, M, depth) {
            if (depth > MAX_DEPTH) return null;
            let box = null;
            for (const l of tl.layers) {
                if (l.isMask) continue;
                let b = this._boxLayer(l, frame, M, depth);
                if (b && this._maskActive(l, frame)) b = intersect(b, this._boxLayer(l.mask, frame, M, depth));
                box = union(box, b);
            }
            return box;
        }

        /** Una máscara vacía en ese frame no recorta nada. */
        _maskActive(layer, frame) {
            return !!(layer.mask && layer.mask.at[frame] && layer.mask.at[frame].els.length);
        }

        /** Caja [x0, y0, x1, y1] que contiene todos los frames de la animación, o null si no se ve nada. */
        getBounds(anim) {
            let box = null;
            this.scale = 1;
            for (let f = anim.start; f < anim.start + anim.duration; f++) box = union(box, this._boxTimeline(anim.tl, f, IDENTITY, 0));
            return box;
        }

        // ── Dibujo ─────────────────────────────────────────────────────────

        /** Dibuja un frame (absoluto) de la línea de tiempo. (x, y) es el punto que queda en la esquina del canvas. */
        render(canvas, tl, frame, x, y, scale = 1) {
            this.scale = scale;
            const ctx = canvas.getContext('2d');
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = 'source-over';
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            this._drawTimeline({ ctx, x: 0, y: 0 }, tl, frame, [scale, 0, 0, scale, -x * scale, -y * scale], null, 0);
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.globalAlpha = 1;
        }

        _layerGroup(box, readBack) {
            const x = Math.floor(box[0]) - 1, y = Math.floor(box[1]) - 1;
            const canvas = document.createElement('canvas');
            canvas.width = Math.min(16384, Math.ceil(box[2]) + 1 - x);
            canvas.height = Math.min(16384, Math.ceil(box[3]) + 1 - y);
            return { canvas, ctx: canvas.getContext('2d', readBack ? { willReadFrequently: true } : undefined), x, y };
        }

        /** Pega un grupo ya dibujado aplicándole color y fusión. */
        _paste(out, group, color, blend) {
            let alpha = 1;
            if (color) {
                if (!onlyAlpha(color)) {
                    if (group.cached) {
                        const copy = document.createElement('canvas');
                        copy.width = group.canvas.width;
                        copy.height = group.canvas.height;
                        copy.getContext('2d', { willReadFrequently: true }).drawImage(group.canvas, 0, 0);
                        group = { ...group, canvas: copy, cached: false };
                    }
                    applyColorToCanvas(group.canvas, color);
                }
                if (!color.o[3]) alpha = clampAlpha(color.m[3]);
            }
            out.ctx.setTransform(1, 0, 0, 1, 0, 0);
            out.ctx.globalAlpha = alpha;
            if (blend) out.ctx.globalCompositeOperation = blend;
            out.ctx.drawImage(group.canvas, group.x - out.x, group.y - out.y);
            out.ctx.globalCompositeOperation = 'source-over';
            if (!group.cached) group.canvas.width = group.canvas.height = 0; // libera la memoria ya, sin esperar al recolector
        }

        _filter(group, filters) {
            const { width: w, height: h } = group.canvas;
            group.ctx.setTransform(1, 0, 0, 1, 0, 0);
            const img = group.ctx.getImageData(0, 0, w, h);
            for (const f of filters) {
                if (f.type === 'ACF') adjustColor(img.data, f);
                else if (f.type === 'BLF') blurImage(img.data, w, h, f, this.scale);
                else if (f.type === 'GF' || f.type === 'DSF') glowImage(img.data, w, h, f, this.scale);
            }
            group.ctx.putImageData(img, 0, 0);
        }

        _drawTimeline(out, tl, frame, M, color, depth) {
            if (depth > MAX_DEPTH) return;
            const L = tl.layers;
            for (let i = L.length - 1; i >= 0; i--) {
                if (L[i].isMask) continue;
                if (!this._maskActive(L[i], frame)) { this._drawLayer(out, L[i], frame, M, color, depth); continue; }

                // Capas seguidas recortadas por la misma máscara: se dibujan juntas y se recortan una vez.
                const mask = L[i].mask;
                let box = null, j = i;
                for (; j >= 0 && L[j].mask === mask; j--) box = union(box, this._boxLayer(L[j], frame, M, depth));
                box = intersect(box, this._boxLayer(mask, frame, M, depth));
                if (box) {
                    const group = this._layerGroup(box), shape = this._layerGroup(box);
                    for (let k = i; k > j; k--) this._drawLayer(group, L[k], frame, M, color, depth);
                    this._drawLayer(shape, mask, frame, M, null, depth);
                    this._paste(group, shape, null, 'destination-in');
                    this._paste(out, group, null, null);
                }
                i = j + 1;
            }
        }

        _drawLayer(out, layer, frame, M, color, depth) {
            const kf = layer.at[frame];
            if (!kf || !kf.els.length || isInvisible(kf.color)) return;
            const c = concatColor(color, kf.color), local = frame - kf.start;
            if (!kf.filters && !kf.blend) {
                for (const el of kf.els) this._drawElement(out, el, local, M, c, depth);
                return;
            }
            const box = this._boxLayer(layer, frame, M, depth);
            if (!box) return;
            const group = this._layerGroup(box, !!kf.filters);
            for (const el of kf.els) this._drawElement(group, el, local, M, null, depth);
            if (kf.filters) this._filter(group, kf.filters);
            this._paste(out, group, c, kf.blend);
        }

        _drawElement(out, el, local, M, color, depth) {
            const c = concatColor(color, el.color);
            if (isInvisible(c)) return;
            if (!el.filters && !el.blend) { this._drawContent(out, el, local, M, c, depth); return; }
            if (el.filters && el.symbol !== undefined) { this._drawFiltered(out, el, local, M, c, depth); return; }
            const box = this._boxElement(el, local, M, depth);
            if (!box) return;
            const group = this._layerGroup(box, !!el.filters);
            this._drawContent(group, el, local, M, null, depth);
            if (el.filters) this._filter(group, el.filters);
            this._paste(out, group, c, el.blend);
        }

        /** Los filtros son lentos y suelen repetirse frame tras frame: se guarda el resultado, aunque cambie de sitio. */
        _drawFiltered(out, el, local, M, color, depth) {
            const M2 = mul(M, el.m), tl = this.symbols.get(el.symbol);
            if (!tl) return;
            const dx = Math.floor(M2[4]), dy = Math.floor(M2[5]);
            const at = [M2[0], M2[1], M2[2], M2[3], Math.round((M2[4] - dx) * 4) / 4, Math.round((M2[5] - dy) * 4) / 4];
            const frame = this._childFrame(el, local, tl.length);
            const key = [el.symbol, frame, at.map(v => v.toFixed(4)), this.scale, this.smooth, this.playMovieClips, JSON.stringify(el.filters)].join('|');
            let group = this._filtered.map.get(key);
            if (!group) {
                let box = this._boxTimeline(tl, frame, at, depth + 1);
                if (!box) return;
                box = this._grow(box, el.filters);
                group = this._layerGroup(box, true);
                this._drawTimeline(group, tl, frame, at, null, depth + 1);
                this._filter(group, el.filters);
                group.cached = true;
            }
            remember(this._filtered, key, group, g => g.canvas.width * g.canvas.height, FILTER_CACHE_PIXELS);
            this._paste(out, { ...group, x: group.x + dx, y: group.y + dy }, color, el.blend);
        }

        _drawContent(out, el, local, M, color, depth) {
            const M2 = mul(M, el.m);
            if (el.symbol !== undefined) {
                const tl = this.symbols.get(el.symbol);
                if (tl) this._drawTimeline(out, tl, this._childFrame(el, local, tl.length), M2, color, depth + 1);
                return;
            }
            const sp = this.sprites.get(el.sprite);
            if (!sp || !sp.w || !sp.h) return;
            const ctx = out.ctx, s = sp.scale;
            let image = sp.image, sx = sp.x, sy = sp.y, alpha = 1;
            if (color) {
                if (!onlyAlpha(color)) { image = this._tinted(el.sprite, sp, color); sx = sy = 0; }
                if (!color.o[3]) alpha = clampAlpha(color.m[3]);
            }
            ctx.globalAlpha = alpha;
            ctx.imageSmoothingEnabled = this.smooth;
            ctx.imageSmoothingQuality = 'medium';
            ctx.setTransform(M2[0] * s, M2[1] * s, M2[2] * s, M2[3] * s, M2[4] - out.x, M2[5] - out.y);
            if (sp.rotated) ctx.transform(0, -1, 1, 0, 0, sp.w); // guardado girado 90° en la imagen
            ctx.drawImage(image, sx, sy, sp.w, sp.h, 0, 0, sp.w, sp.h);
        }

        /** Copia coloreada de un sprite. Se guardan las últimas, porque el mismo color se repite muchos frames. */
        _tinted(name, sp, color) {
            const rgb = { m: [color.m[0], color.m[1], color.m[2], color.o[3] ? color.m[3] : 1], o: color.o };
            const key = name + '|' + [...rgb.m, ...rgb.o].map(v => Math.round(v * 256)).join();
            let canvas = this._tints.map.get(key);
            if (!canvas) {
                canvas = document.createElement('canvas');
                canvas.width = sp.w;
                canvas.height = sp.h;
                canvas.getContext('2d', { willReadFrequently: true }).drawImage(sp.image, sp.x, sp.y, sp.w, sp.h, 0, 0, sp.w, sp.h);
                applyColorToCanvas(canvas, rgb);
            }
            remember(this._tints, key, canvas, c => c.width * c.height, TINT_CACHE_PIXELS);
            return canvas;
        }
    }

    // ── Búsqueda de spritemaps entre los archivos que suelta el usuario ────

    const dirOf = path => path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '';
    const baseOf = path => path.slice(path.lastIndexOf('/') + 1);
    const isImage = path => /\.(png|webp|jpe?g|astc)$/i.test(path);

    /** Abre los ZIP y devuelve una lista plana de { path, blob() }. */
    async function expandFiles(files) {
        if (typeof JSZip === 'undefined') throw new Error('zip: este editor no incluye JSZip; elegí los archivos o la carpeta con Animation.json y los PNG.');
        const out = [];
        for (const { path, file } of files) {
            if (!/\.zip$/i.test(path)) { out.push({ path, blob: async () => file }); continue; }
            let zip;
            try { zip = await JSZip.loadAsync(file); } catch (e) { throw new Error(`zip: no se pudo abrir "${baseOf(path)}"`); }
            const prefix = path.replace(/\.zip$/i, '');
            for (const entry of Object.values(zip.files)) {
                if (entry.dir || /(^|\/)(__MACOSX\/|\._)/.test(entry.name)) continue;
                out.push({ path: `${prefix}/${entry.name.replace(/\\/g, '/')}`, blob: () => entry.async('blob') });
            }
        }
        return out;
    }

    /** Qué es un JSON con nombre no estándar, mirando solo su principio. */
    async function sniffJson(entry) {
        const head = await (await entry.blob()).slice(0, 2048).text();
        if (/"(ATLAS|SPRITES)"/.test(head)) return 'map';
        if (/"(AN|ANIMATION|SD)"\s*:/.test(head)) return 'anim';
        return null;
    }

    /** Agrupa los archivos por spritemap: [{ name, anim, maps, images, library, metadata }]. */
    async function findBundles(entries) {
        const byDir = new Map();
        const bundle = dir => {
            if (!byDir.has(dir)) byDir.set(dir, { dir, name: baseOf(dir), anim: null, maps: [], images: [], library: [], metadata: null });
            return byDir.get(dir);
        };
        const unknown = [];
        for (const e of entries) {
            const lib = /^(?:(.*)\/)?library\/(.+)\.json$/i.exec(e.path);
            const name = baseOf(e.path).toLowerCase();
            if (lib) bundle(lib[1] || '').library.push({ name: lib[2], entry: e });
            else if (name === 'animation.json') bundle(dirOf(e.path)).anim = e;
            else if (name === 'metadata.json') bundle(dirOf(e.path)).metadata = e;
            else if (/^spritemap.*\.json$/.test(name)) bundle(dirOf(e.path)).maps.push(e);
            else if (isImage(name)) bundle(dirOf(e.path)).images.push(e);
            else if (name.endsWith('.json')) unknown.push(e);
        }
        // Archivos renombrados ("Animation (1).json"): solo si son pocos, no en la carpeta entera de un mod
        if (unknown.length <= 40) {
            for (const e of unknown) {
                const b = bundle(dirOf(e.path)), kind = await sniffJson(e);
                if (kind === 'map') b.maps.push(e);
                else if (kind === 'anim' && !b.anim) b.anim = e;
            }
        }
        return [...byDir.values()].filter(b => b.anim || b.maps.length || (byDir.size === 1 && b.images.length));
    }

    async function loadImage(entry) {
        // El atlas puede venir en .astc (ports móviles): se decodifica a canvas.
        if (/\.astc$/i.test(baseOf(entry.path))) {
            if (!window.ASTC) throw new Error('image: falta lib/astc.js para leer el atlas .astc.');
            try {
                return await window.ASTC.canvasFromBlob(await entry.blob());
            } catch (e) {
                throw new Error(`image: no se pudo decodificar "${baseOf(entry.path)}" (${e.message}).`);
            }
        }
        try {
            // ImageBitmap y no <img>: el navegador puede descartar una <img> ya descomprimida y repetir
            // ese trabajo en cada frame.
            return await createImageBitmap(await entry.blob());
        } catch (e) {
            throw new Error(`image: no se pudo leer la imagen "${baseOf(entry.path)}". Puede estar dañada o ser demasiado grande para este dispositivo.`);
        }
    }

    async function readJson(entry) {
        try { return parseJson(await (await entry.blob()).text()); } catch (e) {
            throw new Error(`json: "${baseOf(entry.path)}" está dañado o incompleto (${e.message})`);
        }
    }

    async function loadBundle(b) {
        if (!b.anim) throw new Error('spritemap: falta Animation.json en esa carpeta.');
        const anim = await readJson(b.anim);
        const stem = p => baseOf(p).replace(/\.[^.]+$/, '').toLowerCase();
        const maps = await Promise.all(b.maps.map(async entry => {
            const json = await readJson(entry);
            const meta = json.meta || (json.ATLAS && json.ATLAS.meta) || {};
            const wanted = String(meta.image || `${stem(entry.path)}.png`);
            const image = b.images.find(i => stem(i.path) === stem(wanted))
                || b.images.find(i => stem(i.path) === stem(entry.path))
                || (b.maps.length === 1 && b.images.length === 1 ? b.images[0] : null);
            if (!image) throw new Error(`faltan: no está la imagen "${wanted}" que usa "${baseOf(entry.path)}"`);
            return { json, image: await loadImage(image) };
        }));
        const library = await Promise.all(b.library.map(async l => ({ name: l.name, json: await readJson(l.entry) })));
        return new Atlas(anim, maps, { library, metadata: b.metadata ? await readJson(b.metadata) : null });
    }

    window.FunkyAtlas = { Atlas, expandFiles, findBundles, loadBundle };
})();
