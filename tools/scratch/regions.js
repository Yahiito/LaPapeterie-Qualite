// Repeinture « de zéro » d'une texture dont on ne connaît pas le plan (atlas d'OBJ, motifs) : on ne garde que le découpage
// en zones de couleur unie (le plan voulu par l'auteur) et leur teinte moyenne ; chaque zone est redessinée avec sa matière,
// des contours lisses (pas de marches de pixels), un biseau éclairé et une ombre de contact.
'use strict';
const L = require('./lib');
const {Canvas, mix, mul} = L;
const {guess, matFn} = require('./faces');

function repaint(img, K, name, seed, opts = {}) {
    const {w, h, px} = img, N = w * h, tol = opts.tol ?? 26;
    const lab = new Int32Array(N).fill(-1), regions = [];
    const c = i => [px[i * 4], px[i * 4 + 1], px[i * 4 + 2], px[i * 4 + 3]];
    const near = (a, b) => Math.abs(a[3] - b[3]) < 60 && Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < tol;
    for (let i = 0; i < N; i++) {
        if (lab[i] >= 0) continue;
        const id = regions.length, seedC = c(i), st = [i], sum = [0, 0, 0, 0]; let n = 0;
        lab[i] = id;
        while (st.length) {
            const j = st.pop(), cj = c(j); for (let k = 0; k < 4; k++) sum[k] += cj[k]; n++;
            const x = j % w, y = (j / w) | 0;
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
                const q = Y * w + X; if (lab[q] >= 0) continue;
                if (near(c(q), seedC) || near(c(q), cj)) { lab[q] = id; st.push(q); }
            }
        }
        regions.push({mean: sum.map(v => v / n), n});
    }
    // petites zones (bruit de l'ancien dessin) fondues dans la voisine la plus fréquente
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) {
        const r = regions[lab[i]]; if (r.n > (opts.minArea ?? 3)) continue;
        const x = i % w, y = (i / w) | 0, votes = {};
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const l = lab[Y * w + X]; if (regions[l].n > r.n) votes[l] = (votes[l] || 0) + 1; }
        const best = Object.entries(votes).sort((a, b) => b[1] - a[1])[0]; if (best) { r.n--; lab[i] = +best[0]; regions[+best[0]].n++; }
    }
    const W = w * K, H = h * K, fl = new Int32Array(W * H);
    // étiquettes agrandies avec contours lisses : vote pondéré (bilinéaire étendu) des 4x4 texels voisins
    for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
        const fx = (X + 0.5) / K - 0.5, fy = (Y + 0.5) / K - 0.5, x0 = Math.floor(fx), y0 = Math.floor(fy), votes = new Map();
        for (let j = -1; j <= 2; j++) for (let i = -1; i <= 2; i++) {
            const sx = Math.min(w - 1, Math.max(0, x0 + i)), sy = Math.min(h - 1, Math.max(0, y0 + j));
            const dx = Math.abs(fx - (x0 + i)), dy = Math.abs(fy - (y0 + j));
            const ext = opts.sharp ? 1 : 1.5, wt = Math.max(0, ext - dx) * Math.max(0, ext - dy); if (wt <= 0) continue;
            const l = lab[sy * w + sx]; votes.set(l, (votes.get(l) || 0) + wt * wt);
        }
        let bl = 0, bv = -1; for (const [l, v] of votes) if (v > bv) { bv = v; bl = l; }
        fl[Y * W + X] = bl;
    }
    // distance au bord de zone (chanfrein)
    const D = new Float32Array(W * H).fill(1e6);
    for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) { const i = Y * W + X, l = fl[i]; if ((X && fl[i - 1] !== l) || (Y && fl[i - W] !== l) || (X < W - 1 && fl[i + 1] !== l) || (Y < H - 1 && fl[i + W] !== l)) D[i] = 0.5; }
    for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) { const i = Y * W + X; if (X) D[i] = Math.min(D[i], D[i - 1] + 1); if (Y) D[i] = Math.min(D[i], D[i - W] + 1); }
    for (let Y = H - 1; Y >= 0; Y--) for (let X = W - 1; X >= 0; X--) { const i = Y * W + X; if (X < W - 1) D[i] = Math.min(D[i], D[i + 1] + 1); if (Y < H - 1) D[i] = Math.min(D[i], D[i + W] + 1); }
    const cv = new Canvas(W, H), fns = regions.map((r, id) => r.mean[3] < 16 ? null : matFn(opts.mat?.(r.mean, id) || guess(r.mean, name), r.mean.slice(0, 3), seed + id * 13, true));
    const bev = opts.bevel ?? K * 1.4;
    for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
        const i = Y * W + X, id = fl[i], fn = fns[id];
        if (!fn) continue;
        const r = regions[id];
        let colr = fn(X + 0.5, Y + 0.5);
        if (opts.tint) colr = mul(colr, opts.tint(id, r));
        const d = D[i];
        if (d < bev) {
            const gx = (D[Math.min(i + 1, W * H - 1)] - D[Math.max(i - 1, 0)]), gy = (D[Math.min(i + W, W * H - 1)] - D[Math.max(i - W, 0)]);
            // le relief suit la luminosité : les zones claires ressortent, les sombres sont en creux
            const height = (0.299 * r.mean[0] + 0.587 * r.mean[1] + 0.114 * r.mean[2]) > 90 ? 1 : -0.7;
            const t = 1 - d / bev, l = (gx * 0.62 + gy * 0.78) * height;
            colr = mul(colr, 1 + l * 0.22 * t * t - 0.10 * t * t * t);
        }
        cv.blend(X, Y, colr, (colr.length > 3 ? colr[3] / 255 : 1) * r.mean[3] / 255);
    }
    return cv;
}

module.exports = {repaint};
