// La Papeterie - FlenixRoads : textures Réaliste dessinées de zéro (512 px).
// Surfaces (enrobé, béton, boue, enrobés colorés) : 8 versions chacune (base + __rv1..7) pour le hasard par bloc, bords communs.
// Pavés et dalles : disposition des joints gardée, chaque pavé redessiné. Marquages : forme gardée, peinture routière usée.
// Usage : node tools/scratch/flenixroads.js <dossier LaPapeterie-FlenixRoads>
'use strict';
const fs = require('fs');
const path = require('path');
const L = require('./lib');
const {Canvas, sd, M, mix, mul, col, hash, fbm, vnoise} = L;
const {repaint} = require('./regions');

const MOD = process.argv[2], S = 512;
const SRC = path.join(MOD, 'src/main/resources/assets/flenixroads/textures/block');
const OUT = path.join(MOD, 'src/main/resources/lapapeterie_quality/realistic/assets/flenixroads/textures/block');
const save = (cv, n) => cv.save(path.join(OUT, n + '.png'));
const mean = img => { const m = [0, 0, 0]; let n = 0; for (let i = 0; i < img.px.length; i += 4) if (img.px[i + 3] > 128) { m[0] += img.px[i]; m[1] += img.px[i + 1]; m[2] += img.px[i + 2]; n++; } return m.map(v => v / Math.max(1, n)); };
const wrap = (fn) => (x, y) => fn(((x % S) + S) % S, ((y % S) + S) % S);

// granulats : petites pierres réparties (cellules), périodique sur 512
function aggregate(x, y, s, cell, k) {
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell), n = S / cell; let best = 9, tone = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const gx = cx + i, gy = cy + j, wx = ((gx % n) + n) % n, wy = ((gy % n) + n) % n;
        const px = (gx + hash(wx, wy, s)) * cell, py = (gy + hash(wx, wy, s + 1)) * cell, r = cell * (0.25 + hash(wx, wy, s + 2) * 0.3);
        const d = Math.hypot(x - px, y - py) / r; if (d < best) { best = d; tone = hash(wx, wy, s + 3); }
    }
    if (best > 1) return 0;
    return (tone - 0.45) * k * (1 - best * best * 0.6);
}
// fbm périodique (cellules entières sur 512)
function pfbm(x, y, cells, s, oct = 4) { let v = 0, a = 1, nn = 0, c = cells; for (let o = 0; o < oct; o++) { const u = x / S * c, w = y / S * c; const x0 = Math.floor(u), y0 = Math.floor(w), tx = u - x0, ty = w - y0, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty); const h = (i, j) => hash(((i % c) + c) % c, ((j % c) + c) % c, s + o * 31); const a0 = h(x0, y0), b = h(x0 + 1, y0), cc = h(x0, y0 + 1), d = h(x0 + 1, y0 + 1); v += a * (a0 + (b - a0) * sx + (cc - a0) * sy + (a0 - b - cc + d) * sx * sy); nn += a; a *= 0.5; c *= 2; } return v / nn; }

// Les variantes ont un bord commun : leurs détails propres s'effacent près des bords, donc tout bloc se raccorde à tout voisin.
const edge = (x, y) => { const d = Math.min(x, y, S - 1 - x, S - 1 - y) / (S * 0.16); return d >= 1 ? 1 : d * d * (3 - 2 * d); };
const lerp = (a, b, t) => a + (b - a) * t;

function asphalt(base, s, variant, coarse = 1) {
    const cv = new Canvas(S, S), b = col(base);
    const crackOn = variant > 0 && hash(variant, 1, s) > 0.45, stainOn = variant > 0 && hash(variant, 2, s) > 0.5;
    cv.fill((x, y) => {
        const w = variant > 0 ? edge(x, y) : 0;
        // fond commun à toutes les variantes, très doux (pas de tache sombre d'un bloc à l'autre)
        let k = 0.93 + pfbm(x, y, 4, s, 4) * 0.1;
        const own = 0.93 + pfbm(x, y, 4, s + variant * 101, 4) * 0.1;
        k = lerp(k, own, w);
        k += lerp(aggregate(x, y, s, 7 * coarse, 0.5), aggregate(x, y, s + variant * 7, 7 * coarse, 0.5), w);
        k += lerp(aggregate(x + 3, y + 5, s + 50, 3.5 * coarse, 0.3), aggregate(x + 3, y + 5, s + 50 + variant, 3.5 * coarse, 0.3), w);
        k += (hash(x, y, s + variant) - 0.5) * 0.06;
        if (crackOn && w > 0.5) { const f = pfbm(x, y, 3, s + variant * 13, 4); const g = pfbm(x, y, 2, s + variant * 17, 2); if (Math.abs(f - 0.5) < 0.004 && g > 0.6) k *= 0.55; }
        if (stainOn) { const st = pfbm(x, y, 3, s + variant * 23, 5); if (st > 0.7) k *= 1 - Math.min(0.12, (st - 0.7) * 1.5) * w; }
        return mul(b, k);
    });
    return cv;
}
function concrete(base, s, variant) {
    const cv = new Canvas(S, S), b = col(base);
    cv.fill((x, y) => {
        const w = variant > 0 ? edge(x, y) : 0;
        let k = lerp(0.92 + pfbm(x, y, 3, s, 5) * 0.12, 0.92 + pfbm(x, y, 3, s + variant * 31, 5) * 0.12, w) + (hash(x, y, s + variant) - 0.5) * 0.06;
        if (hash(x >> 1, y >> 1, s + variant * 5) > 0.992) k -= 0.25; // pores
        k += aggregate(x, y, s + variant, 10, 0.12);
        if (variant > 0 && w > 0.5 && Math.abs(pfbm(x, y, 2, s + variant * 41, 4) - 0.5) < 0.004 && pfbm(x, y, 2, s + 9 * variant, 2) > 0.62) k *= 0.65;
        return mul(b, k);
    });
    return cv;
}
function mud(base, s, variant, dried) {
    const cv = new Canvas(S, S), b = col(base);
    cv.fill((x, y) => {
        const n = lerp(pfbm(x, y, 4, s, 5), pfbm(x, y, 4, s + variant * 11, 5), variant > 0 ? edge(x, y) : 0);
        let k = 0.8 + n * 0.4 + aggregate(x, y, s + variant, 9, 0.25);
        if (dried) { const w = L.hash; const c = pfbm(x, y, 6, s + variant * 3, 3); if (Math.abs(c - 0.5) < 0.012) k *= 0.55; }
        else if (n < 0.38) return mix(mul(b, 0.55), [120, 130, 140], 0.25 * (0.38 - n) * 8); // flaques
        return mul(b, k);
    });
    return cv;
}

// pavés / dalles : joints repérés (zones sombres), chaque pavé teinté au hasard, chanfreiné, ébréché
function pavers(img, s, variant, clay, tol = 30) {
    const m = mean(img);
    return repaint(img, 8, 'pavers', s + variant * 97, {tol, minArea: 2, bevel: 14,
        mat: (c) => (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) < (0.3 * m[0] + 0.59 * m[1] + 0.11 * m[2]) * 0.8 ? 'concrete' : clay ? 'clay' : 'concrete',
        tint: (id) => 0.9 + hash(id, variant, s) * 0.2});
}

// marquage : forme gardée, peinture lisse, usure (manques, grain)
function marking(img, s) {
    const cv = repaint(img, 8, 'paint', s, {tol: 60, minArea: 2, bevel: 6, mat: () => 'paint'});
    for (let y = 0; y < cv.h; y++) for (let x = 0; x < cv.w; x++) {
        const o = (y * cv.w + x) * 4; if (cv.px[o + 3] === 0) continue;
        const wear = pfbm(x, y, 8, s, 4), grit = hash(x, y, s + 1);
        let a = cv.px[o + 3] * (wear > 0.76 ? Math.max(0, 1 - (wear - 0.76) * 7) : 1) * (grit > 0.97 ? 0.3 : 1);
        cv.px[o + 3] = a;
        for (let c = 0; c < 3; c++) cv.px[o + c] *= 0.92 + pfbm(x, y, 16, s + 2, 2) * 0.1;
    }
    return cv;
}

const files = fs.readdirSync(SRC).filter(f => f.endsWith('.png') && !fs.existsSync(path.join(SRC, f + '.mcmeta')));
let n = 0;
for (const f of files) {
    const name = f.replace('.png', ''), img = L.readPng(path.join(SRC, f)), s = name.length * 131 + name.charCodeAt(name.length - 1) * 7;
    const m = mean(img);
    const opaque = (() => { for (let i = 3; i < img.px.length; i += 4) if (img.px[i] < 16) return false; return true; })();
    if (name === 'blank') continue;
    if (!opaque) { save(marking(img, s), name); n++; continue; }
    let gen = null;
    if (/^streetblocks/.test(name)) gen = v => pavers(img, s, v, (m[0] - m[2]) > 25);
    else if (/^sidewalk/.test(name)) gen = v => pavers(img, s, v, false, 14);
    else if (/muddydried/.test(name)) gen = v => mud(m, s, v, true);
    else if (/muddy/.test(name)) gen = v => mud(m, s, v, false);
    else if (/concrete|pale|white/.test(name)) gen = v => concrete(m, s, v);
    else gen = v => asphalt(m, s, v, /fine/.test(name) ? 0.6 : 1);
    save(gen(0), name); for (let v = 1; v <= 7; v++) save(gen(v), name + '__rv' + v); n += 8;
}
console.log('FlenixRoads : ' + n + ' textures dessinées');
