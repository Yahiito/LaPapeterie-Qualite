// Peinture « de zéro » des faces d'un modèle 3D : chaque face (rectangle UV) est dessinée selon le nom de son élément
// (écran, clavier, tiroir, vitre, montant perforé, tablette, étiquette…). Seule la teinte moyenne voulue par l'auteur
// est reprise du dessin d'origine ; tout le reste est dessiné.
'use strict';
const L = require('./lib');
const {Canvas, sd, M, text, mix, mul, col, hash, fbm} = L;

const lum = c => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
const sat = c => { const mx = Math.max(...c), mn = Math.min(...c); return mx ? (mx - mn) / mx : 0; };
function hue(c) { const [r, g, b] = c.map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return 0; let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return (h * 60 + 360) % 360; }

/** matière par défaut d'après la couleur */
function guess(c, name) {
    if (/glass|vitre|verre/.test(name)) return 'glass';
    if (/screen|ecran|display/.test(name)) return 'screen';
    if (/wood|bois|plank|crate/.test(name)) return 'wood';
    if (/rubber|foot|pied|shoe|tire|pneu/.test(name)) return 'rubber';
    if (/post|pole|rail|upright|montant|bar|tube|cap|hinge|handle|poignee|hook/.test(name)) return 'metal';
    if (/fabric|tissu|cushion|seat/.test(name)) return 'fabric';
    const h = hue(c), s = sat(c), l = lum(c);
    if (s > 0.28 && s < 0.75 && h > 15 && h < 40 && l < 150) return 'wood';
    if (s < 0.1 && l > 150) return 'paint';
    if (s < 0.12) return 'metal';
    return 'paint';
}

function matFn(mat, c, s, horiz) {
    switch (mat) {
        case 'wood': return M.wood(c, s, horiz);
        case 'metal': return M.brushed(c, s, horiz);
        case 'glass': return M.glass(c, s, 110);
        case 'screen': return M.screen(c, s);
        case 'rubber': return M.rubber(c, s);
        case 'fabric': return M.fabric(c, s);
        case 'paper': return M.paper(c, s);
        case 'concrete': return M.concrete(c, s);
        case 'clay': return (x, y) => mul(col(c), 0.86 + fbm(x / 6, y / 6, s, 3) * 0.22 + (hash(x, y, s) - 0.5) * 0.08);
        default: return M.paint(c, s);
    }
}

/**
 * cv : toile, faces : [{name, dir, r}], base(r) -> couleur moyenne d'origine, deco : [[regex nom, fn(cv, face, c, s, box)]]
 */
function paintFaces(cv, faces, base, deco = [], seed = 1) {
    // grandes faces d'abord
    faces = faces.slice().sort((a, b) => (b.r[2] - b.r[0]) * (b.r[3] - b.r[1]) - (a.r[2] - a.r[0]) * (a.r[3] - a.r[1]));
    for (const f of faces) {
        const [x0, y0, x1, y1] = f.r, w = x1 - x0, h = y1 - y0;
        if (w < 1 || h < 1) continue;
        const c = base(f.r) || [128, 128, 128], s = seed + Math.round(x0 * 7 + y0 * 13);
        const mat = f.mat || guess(c, f.name), horiz = w >= h;
        const box = sd.rect(x0, y0, x1, y1, 0), bb = [x0, y0, x1, y1];
        const bev = Math.max(1.5, Math.min(10, Math.min(w, h) * 0.12));
        cv.shape(box, matFn(mat, c, s, horiz), {bevel: bev, bbox: bb});
        // ombre de contact dans les coins (occlusion douce)
        cv.shade((x, y) => { const d = Math.min(x - x0, x1 - x, y - y0, y1 - y); return 1 - 0.10 * Math.max(0, 1 - d / Math.max(4, Math.min(w, h) * 0.35)); }, x0, y0, x1, y1);
        // usure légère : salissure en bas de face pour les faces verticales
        if (f.dir !== 'up' && f.dir !== 'down' && h > 20) cv.shade((x, y) => 1 - 0.07 * Math.max(0, (y - y0) / h - 0.6) * 2.5 * fbm(x / 20, y / 20, s, 3), x0, y0, x1, y1);
        for (const [re, fn] of deco) if (re.test(f.name) && (!fn.dirs || fn.dirs.includes(f.dir))) fn(cv, f, c, s, bb);
    }
}

// ------------------------------------------------------------ décors réutilisables
const D = {
    screen(cv, f, c, s, [x0, y0, x1, y1], lines = ['TOTAL', '12,90 €']) {
        const w = x1 - x0, h = y1 - y0, m = Math.max(2, Math.min(w, h) * 0.1);
        cv.shape(sd.rect(x0 + m, y0 + m, x1 - m, y1 - m, m * 0.6), (x, y) => mul(M.screen(mix(col('#0e2a3a'), col('#1f6a8a'), (y - y0) / h), s)(x, y), 1), {bevel: m * 0.8, height: -1, bbox: [x0, y0, x1, y1]});
        if (h > 18 && w > 30) lines.forEach((t, i) => text(cv, t, (x0 + x1) / 2, y0 + m + (i + 1) * (h - 2 * m) / (lines.length + 1), Math.min((h - 2 * m) / (lines.length + 1) * 0.7, (w - 2 * m) / (t.length * 0.98)), [150, 230, 255], {weight: 0.14}));
    },
    keypad(cv, f, c, s, [x0, y0, x1, y1], cols = 3, rows = 4) {
        const w = x1 - x0, h = y1 - y0, gx = w / cols, gy = h / rows;
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
            const kx = x0 + i * gx + gx * 0.14, ky = y0 + j * gy + gy * 0.14, kw = gx * 0.72, kh = gy * 0.72;
            const key = j === rows - 1 && cols > 3 ? [[200, 60, 50], [230, 200, 60], [70, 170, 80]][i % 3] : [220, 222, 226];
            cv.shape(sd.rect(kx, ky, kx + kw, ky + kh, Math.min(kw, kh) * 0.25), M.plastic(key, s + i + j * 5), {bevel: Math.min(kw, kh) * 0.25, shadow: Math.min(kw, kh) * 0.12, bbox: [kx - 3, ky - 3, kx + kw + 3, ky + kh + 3]});
            if (kh > 9) text(cv, '123456789*0#'[j * 3 + i] || '', kx + kw / 2, ky + kh / 2, kh * 0.45, [60, 62, 66], {weight: 0.16});
        }
    },
    slot(cv, f, c, s, [x0, y0, x1, y1]) {
        const w = x1 - x0, h = y1 - y0, sw = w * 0.7, sh = Math.max(2, Math.min(h * 0.18, 10));
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
        cv.shape(sd.rect(cx - sw / 2, cy - sh / 2, cx + sw / 2, cy + sh / 2, sh / 2), () => [12, 12, 14], {bevel: sh, height: -1, bbox: [x0, y0, x1, y1]});
    },
    handle(cv, f, c, s, [x0, y0, x1, y1]) {
        const w = x1 - x0, h = y1 - y0, horiz = w >= h, t = Math.max(2, Math.min(w, h) * (horiz ? 0.18 : 0.3));
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, L2 = (horiz ? w : h) * 0.3;
        const seg = horiz ? sd.seg(cx - L2, cy, cx + L2, cy, t) : sd.seg(cx, cy - L2, cx, cy + L2, t);
        cv.shape(seg, M.chrome([200, 204, 210], s), {bevel: t, shadow: t * 0.8, bbox: [x0, y0, x1, y1]});
    },
    priceStrip(cv, f, c, s, [x0, y0, x1, y1]) {
        const w = x1 - x0, h = y1 - y0;
        if (h < 3) return;
        cv.shape(sd.rect(x0, y0, x1, y1, 0), M.plastic([238, 238, 232], s), {bevel: 1.5, bbox: [x0, y0, x1, y1]});
        const n = Math.max(1, Math.round(w / (h * 3.2)));
        for (let i = 0; i < n; i++) {
            const lx = x0 + (i + 0.15) * w / n, lw = w / n * 0.7;
            cv.shape(sd.rect(lx, y0 + h * 0.15, lx + lw, y1 - h * 0.15, 1), () => (i % 3 === 1 ? [250, 220, 60] : [255, 255, 255]), {bevel: 1, bbox: [lx - 1, y0, lx + lw + 1, y1]});
            if (h > 8) text(cv, ['1,99', '2,49', '0,89', '4,20', '3,15'][(i + Math.round(x0)) % 5], lx + lw / 2, (y0 + y1) / 2, h * 0.42, [40, 40, 50], {weight: 0.16});
        }
    },
    perforated(cv, f, c, s, [x0, y0, x1, y1]) {
        const w = x1 - x0, h = y1 - y0, p = Math.max(5, Math.min(w, h) * 0.32), hole = p * 0.18;
        cv.fill((x, y) => {
            const cx = x0 + (Math.floor((x - x0) / p) + 0.5) * p, cy = y0 + (Math.floor((y - y0) / p) + 0.5) * p;
            if (cx + p / 2 > x1 || cy + p / 2 > y1) return null;
            const d = Math.hypot(x - cx, (y - cy) * 0.5);
            return d < hole ? [10, 10, 12, 230] : d < hole + 1 ? [255, 255, 255, 50] : null;
        }, x0, y0, x1, y1);
    },
    glassDoor(cv, f, c, s, [x0, y0, x1, y1]) {
        const w = x1 - x0, h = y1 - y0, m = Math.max(2, Math.min(w, h) * 0.07);
        cv.shape(sd.rect(x0, y0, x1, y1, 0), M.brushed([170, 175, 182], s, false), {bevel: m * 0.7, bbox: [x0, y0, x1, y1]});
        cv.shape(sd.rect(x0 + m, y0 + m, x1 - m, y1 - m, m * 0.3), (x, y) => {
            const g = Math.max(0, 0.22 - Math.abs(((x - x0) / w) * 0.6 + (y - y0) / h - 0.6)) * 3;
            const inner = mix(col('#1b2a30'), col('#34505a'), (y - y0) / h);
            // bouteilles floues derrière la vitre
            const shelf = ((y - y0) / h * 4) % 1, bot = Math.sin((x - x0) / w * Math.PI * 9) > 0.2 && shelf > 0.35 && shelf < 0.92;
            const cc = bot ? mix(inner, [[200, 60, 50], [60, 140, 210], [240, 180, 40], [80, 170, 90]][Math.floor((x - x0) / w * 4.5) % 4], 0.55) : inner;
            return [...mix(cc, [235, 245, 250], g * 0.8), 235];
        }, {bevel: m * 0.5, height: -1, bbox: [x0, y0, x1, y1]});
    },
    paperRoll(cv, f, c, s, [x0, y0, x1, y1]) {
        const w = x1 - x0, h = y1 - y0;
        cv.shape(sd.rect(x0, y0, x1, y1, 0), M.paper([246, 244, 238], s), {bevel: 1, bbox: [x0, y0, x1, y1]});
        for (let y = y0 + h * 0.15; y < y1 - 2; y += Math.max(3, h / 7)) cv.shape(sd.seg(x0 + w * 0.15, y, x1 - w * (0.15 + hash(y | 0, 1, s) * 0.3), y, Math.max(0.6, h / 40)), () => [120, 120, 130], {bbox: [x0, y - 2, x1, y + 2]});
    },
    led(color) {
        return (cv, f, c, s, [x0, y0, x1, y1]) => {
            const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, r = Math.min(x1 - x0, y1 - y0) * 0.35;
            cv.fill((x, y) => { const d = Math.hypot(x - cx, y - cy); return d < r * 2.2 ? [...col(color), 110 * Math.max(0, 1 - d / (r * 2.2))] : null; }, x0, y0, x1, y1);
            cv.shape(sd.circle(cx, cy, r), (x, y) => mix(col(color), [255, 255, 255], Math.max(0, 1 - Math.hypot(x - cx + r * 0.3, y - cy + r * 0.3) / r) * 0.7), {bevel: r * 0.5, bbox: [x0, y0, x1, y1]});
        };
    },
    label(str, bg = [250, 250, 245], fg = [30, 30, 40]) {
        return (cv, f, c, s, [x0, y0, x1, y1]) => {
            const w = x1 - x0, h = y1 - y0, m = Math.min(w, h) * 0.12;
            cv.shape(sd.rect(x0 + m, y0 + m, x1 - m, y1 - m, m), M.plastic(bg, s), {bevel: m, shadow: m * 0.4, bbox: [x0, y0, x1, y1]});
            text(cv, str, (x0 + x1) / 2, (y0 + y1) / 2, Math.min(h * 0.5, (w - 3 * m) / (str.length * 0.95)), fg, {weight: 0.17});
        };
    },
};

module.exports = {paintFaces, D, guess, matFn};
