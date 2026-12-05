// Dérive les niveaux inférieurs d'une texture depuis sa version Réaliste (moyenne pondérée par l'alpha).
// Usage : node downsample.js <dossier du mod> <chemin sous assets/, ex. lapapeterie_economie/textures/block/etal.png> ...
'use strict';
const path = require('path');
const L = require('./lib');
const LEVELS = {very_low: 1 / 32, low: 1 / 16, '': 1 / 8, high: 1 / 4, very_high: 1 / 2, ultra: 1};
const [mod, ...rels] = process.argv.slice(2);
const res = path.join(mod, 'src/main/resources');
for (const rel of rels) {
    const src = L.readPng(path.join(res, 'lapapeterie_quality/realistic/assets', rel));
    for (const [lvl, k] of Object.entries(LEVELS)) {
        const w = Math.max(1, Math.round(src.w * k)), h = Math.max(1, Math.round(src.h * k)), f = src.w / w, px = new Float32Array(w * h * 4);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            let r = 0, g = 0, b = 0, a = 0, n = 0;
            for (let j = Math.floor(y * f); j < Math.floor((y + 1) * f); j++) for (let i = Math.floor(x * f); i < Math.floor((x + 1) * f); i++) {
                const o = (j * src.w + i) * 4, al = src.px[o + 3];
                r += src.px[o] * al; g += src.px[o + 1] * al; b += src.px[o + 2] * al; a += al; n++;
            }
            const o = (y * w + x) * 4;
            if (a) { px[o] = r / a; px[o + 1] = g / a; px[o + 2] = b / a; }
            px[o + 3] = a / n;
        }
        L.writePng(path.join(res, lvl ? 'lapapeterie_quality/' + lvl + '/assets' : 'assets', rel), w, h, px);
    }
}
