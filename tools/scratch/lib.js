// Bibliothèque de dessin « de zéro » pour les textures Réaliste (512 px) : formes vectorielles (fonctions de distance),
// relief (biseau éclairé en haut à gauche), matières procédurales, texte vectoriel. Aucune image d'origine n'est copiée :
// seuls la taille et l'emplacement des faces (lus dans les modèles 3D) viennent du mod.
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// ------------------------------------------------------------ PNG
const CRC = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
function crc32(buf) { let c = -1; for (const v of buf) c = CRC[(c ^ v) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }
function writePng(file, w, h, px) {
    const raw = Buffer.alloc((w * 4 + 1) * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w * 4; x++) raw[y * (w * 4 + 1) + 1 + x] = Math.max(0, Math.min(255, Math.round(px[y * w * 4 + x])));
    const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(td)); return Buffer.concat([l, td, c]); };
    const hd = Buffer.alloc(13); hd.writeUInt32BE(w, 0); hd.writeUInt32BE(h, 4); hd[8] = 8; hd[9] = 6;
    fs.mkdirSync(path.dirname(file), {recursive: true});
    fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('IDAT', zlib.deflateSync(raw, {level: 9})), chunk('IEND', Buffer.alloc(0))]));
}
function readPng(file) {
    const b = fs.readFileSync(file);
    let p = 8, w = 0, h = 0, depth = 0, type = 0, plte = null, trns = null; const idat = [];
    while (p < b.length) {
        const len = b.readUInt32BE(p), t = b.toString('ascii', p + 4, p + 8), d = b.subarray(p + 8, p + 8 + len);
        if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); depth = d[8]; type = d[9]; }
        else if (t === 'PLTE') plte = d; else if (t === 'tRNS') trns = d; else if (t === 'IDAT') idat.push(d);
        p += 12 + len;
    }
    const ch = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}[type], bpp = Math.max(1, Math.floor(ch * depth / 8)), stride = Math.ceil(w * ch * depth / 8);
    const raw = zlib.inflateSync(Buffer.concat(idat)), out = new Uint8Array(h * stride);
    for (let y = 0; y < h; y++) {
        const f = raw[y * (stride + 1)];
        for (let i = 0; i < stride; i++) {
            const a = i >= bpp ? out[y * stride + i - bpp] : 0, up = y ? out[(y - 1) * stride + i] : 0, c = i >= bpp && y ? out[(y - 1) * stride + i - bpp] : 0;
            let v = raw[y * (stride + 1) + 1 + i];
            if (f === 1) v += a; else if (f === 2) v += up; else if (f === 3) v += (a + up) >> 1;
            else if (f === 4) { const pa = Math.abs(up - c), pb = Math.abs(a - c), pc = Math.abs(a + up - 2 * c); v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c; }
            out[y * stride + i] = v & 255;
        }
    }
    const s = (y, i) => { if (depth === 8) return out[y * stride + i]; if (depth === 16) return out[y * stride + i * 2]; const per = 8 / depth; return (out[y * stride + Math.floor(i / per)] >> (8 - depth * (i % per + 1))) & ((1 << depth) - 1); };
    const px = new Float32Array(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let r, g, bl, a = 255;
        if (type === 6) { r = s(y, x * 4); g = s(y, x * 4 + 1); bl = s(y, x * 4 + 2); a = s(y, x * 4 + 3); }
        else if (type === 2) { r = s(y, x * 3); g = s(y, x * 3 + 1); bl = s(y, x * 3 + 2); }
        else if (type === 3) { const i = s(y, x); r = plte[i * 3]; g = plte[i * 3 + 1]; bl = plte[i * 3 + 2]; if (trns && i < trns.length) a = trns[i]; }
        else if (type === 4) { r = g = bl = s(y, x * 2); a = s(y, x * 2 + 1); }
        else r = g = bl = s(y, x);
        px.set([r, g, bl, a], (y * w + x) * 4);
    }
    return {w, h, px};
}

// ------------------------------------------------------------ bruit
function hash(x, y, s) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
}
function vnoise(x, y, s) {
    const x0 = Math.floor(x), y0 = Math.floor(y), tx = x - x0, ty = y - y0, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = hash(x0, y0, s), b = hash(x0 + 1, y0, s), c = hash(x0, y0 + 1, s), d = hash(x0 + 1, y0 + 1, s);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
function fbm(x, y, s, oct = 4) { let v = 0, a = 1, n = 0; for (let o = 0; o < oct; o++) { v += a * vnoise(x, y, s + o * 31); n += a; a *= 0.5; x *= 2; y *= 2; } return v / n; }

// ------------------------------------------------------------ couleurs
const hex = h => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; };
const col = c => typeof c === 'string' ? hex(c) : c;
const mix = (a, b, t) => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t);
const mul = (c, k) => c.map(v => v * k);

// ------------------------------------------------------------ fonctions de distance (négatif = dedans)
const sd = {
    rect: (x0, y0, x1, y1, r = 0) => (x, y) => {
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hx = (x1 - x0) / 2 - r, hy = (y1 - y0) / 2 - r;
        const qx = Math.abs(x - cx) - hx, qy = Math.abs(y - cy) - hy;
        return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
    },
    circle: (cx, cy, r) => (x, y) => Math.hypot(x - cx, y - cy) - r,
    ring: (cx, cy, r0, r1) => (x, y) => { const d = Math.hypot(x - cx, y - cy); return Math.max(r0 - d, d - r1); },
    seg: (ax, ay, bx, by, r) => (x, y) => {
        const px = x - ax, py = y - ay, dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
        return Math.hypot(px - dx * t, py - dy * t) - r;
    },
    union: (...f) => (x, y) => Math.min(...f.map(g => g(x, y))),
    sub: (a, b) => (x, y) => Math.max(a(x, y), -b(x, y)),
    poly: (pts) => (x, y) => { // polygone convexe ou non
        let d = Infinity, s = 1;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
            const [ax, ay] = pts[j], [bx, by] = pts[i];
            const ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay, t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
            d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t));
            if ((ay > y) !== (by > y) && x < ax + (y - ay) * ex / ey) s = -s;
        }
        return s < 0 ? -d : d;
    },
};

// ------------------------------------------------------------ toile
class Canvas {
    constructor(w, h, bg = null) {
        this.w = w; this.h = h; this.px = new Float32Array(w * h * 4);
        if (bg) this.fill(() => col(bg));
    }
    get(x, y) { const o = (y * this.w + x) * 4; return [this.px[o], this.px[o + 1], this.px[o + 2], this.px[o + 3]]; }
    blend(x, y, c, a) {
        if (x < 0 || y < 0 || x >= this.w || y >= this.h || a <= 0) return;
        const o = (y * this.w + x) * 4, A = Math.min(1, a), da = this.px[o + 3] / 255, oa = A + da * (1 - A);
        for (let i = 0; i < 3; i++) this.px[o + i] = oa ? (c[i] * A + this.px[o + i] * da * (1 - A)) / oa : 0;
        this.px[o + 3] = oa * 255;
    }
    /** remplit tout (ou une zone) avec fn(x,y) -> couleur */
    fill(fn, x0 = 0, y0 = 0, x1 = this.w, y1 = this.h) {
        for (let y = Math.max(0, y0 | 0); y < Math.min(this.h, Math.ceil(y1)); y++) for (let x = Math.max(0, x0 | 0); x < Math.min(this.w, Math.ceil(x1)); x++) {
            const c = fn(x + 0.5, y + 0.5); if (!c) continue;
            this.blend(x, y, c, c.length > 3 ? c[3] / 255 : 1);
        }
    }
    /**
     * Forme : f = distance, paint(x,y) -> couleur, opts : bevel (px), height (+ saillie / - creux), shadow (ombre portée px), bbox.
     */
    shape(f, paint, o = {}) {
        const bb = o.bbox || [0, 0, this.w, this.h], bev = o.bevel ?? 0, hgt = o.height ?? 1, sh = o.shadow ?? 0;
        if (sh) { // ombre portée douce, vers le bas-droite
            const so = sh * 0.6;
            for (let y = Math.max(0, bb[1] | 0); y < Math.min(this.h, bb[3] + sh * 2); y++) for (let x = Math.max(0, bb[0] | 0); x < Math.min(this.w, bb[2] + sh * 2); x++) {
                const d = f(x + 0.5 - so, y + 0.5 - so);
                if (d < sh) this.blend(x, y, [0, 0, 0], 0.35 * Math.min(1, (sh - d) / (sh * 1.6)) * (o.shadowK ?? 1));
            }
        }
        for (let y = Math.max(0, bb[1] - 1 | 0); y < Math.min(this.h, bb[3] + 1); y++) for (let x = Math.max(0, bb[0] - 1 | 0); x < Math.min(this.w, bb[2] + 1); x++) {
            const X = x + 0.5, Y = y + 0.5, d = f(X, Y);
            if (d > 0.7) continue;
            const cov = Math.max(0, Math.min(1, 0.5 - d));
            let c = col(paint(X, Y, d));
            if (bev > 0 && -d < bev) {
                const e = 0.6, gx = f(X + e, Y) - f(X - e, Y), gy = f(X, Y + e) - f(X, Y - e), gl = Math.hypot(gx, gy) || 1;
                // normale sortante (gx,gy) ; lumière venant du haut-gauche
                const l = -(gx * -0.62 + gy * -0.78) / gl, t = 1 - (-d) / bev, k = t * t * (3 - 2 * t);
                c = mul(c, 1 + l * 0.38 * k * Math.sign(hgt) * Math.min(1, Math.abs(hgt)));
            }
            const a = (c.length > 3 ? c[3] / 255 : 1) * (o.alpha ?? 1);
            this.blend(x, y, c, cov * a);
        }
    }
    /** creux sombre (ombre de contact intérieure) le long du bord d'une forme */
    inset(f, depth = 6, k = 0.45, bb) {
        bb = bb || [0, 0, this.w, this.h];
        for (let y = Math.max(0, bb[1] | 0); y < Math.min(this.h, bb[3]); y++) for (let x = Math.max(0, bb[0] | 0); x < Math.min(this.w, bb[2]); x++) {
            const d = f(x + 0.5 + depth * 0.35, y + 0.5 + depth * 0.45);
            const din = f(x + 0.5, y + 0.5);
            if (din > 0) continue;
            if (d > -depth) this.blend(x, y, [0, 0, 0], k * Math.min(1, (depth + d) / depth) * Math.min(1, -din + 0.5));
        }
    }
    /** multiplie la luminosité dans une zone (vignettage, salissures) */
    shade(fn, x0 = 0, y0 = 0, x1 = this.w, y1 = this.h) {
        for (let y = Math.max(0, y0 | 0); y < Math.min(this.h, y1); y++) for (let x = Math.max(0, x0 | 0); x < Math.min(this.w, x1); x++) {
            const k = fn(x + 0.5, y + 0.5); if (k === 1 || k == null) continue;
            const o = (y * this.w + x) * 4; for (let i = 0; i < 3; i++) this.px[o + i] *= k;
        }
    }
    save(file) { writePng(file, this.w, this.h, this.px); }
}

// ------------------------------------------------------------ matières : fn(x,y) -> couleur, à base de couleur et graine
const M = {
    plastic: (base, s, grain = 1) => (x, y) => mul(col(base), 1 + (fbm(x / 7, y / 7, s, 2) - 0.5) * 0.05 * grain + (hash(x, y, s) - 0.5) * 0.03 * grain),
    matte: (base, s) => (x, y) => mul(col(base), 1 + (hash(x, y, s) - 0.5) * 0.06 + (fbm(x / 40, y / 40, s, 3) - 0.5) * 0.06),
    paint: (base, s) => (x, y) => mul(col(base), 1 + (fbm(x / 5, y / 5, s, 2) - 0.5) * 0.06 + (fbm(x / 80, y / 80, s + 3, 3) - 0.5) * 0.06),
    brushed: (base, s, horiz = true) => (x, y) => {
        const a = horiz ? x : y, b = horiz ? y : x;
        return mul(col(base), 1 + (hash(Math.floor(b), 7, s) - 0.5) * 0.10 + (vnoise(a / 80, b / 1.3, s) - 0.5) * 0.10 + (fbm(x / 120, y / 120, s + 2, 2) - 0.5) * 0.08);
    },
    chrome: (base, s) => (x, y) => { const g = Math.sin((y * 0.9 + x * 0.25) / 40) * 0.5 + 0.5; return mul(col(base), 0.65 + g * 0.6 + (hash(x, y, s) - 0.5) * 0.04); },
    wood: (base, s, horiz = true, scale = 1) => (x, y) => {
        const u = (horiz ? y : x) / scale, v = (horiz ? x : y) / scale;
        const ring = Math.sin((u + fbm(u / 50, v / 260, s, 3) * 70) / 3.6) * 0.5 + 0.5;
        const fig = fbm(u / 12, v / 140, s + 4, 3);
        const pore = hash(Math.floor(u * 1.3), Math.floor(v / 5), s + 3) > 0.95 ? -0.12 : 0;
        return mul(col(base), 0.80 + ring * 0.16 + (fig - 0.5) * 0.22 + pore);
    },
    fabric: (base, s, scale = 1) => (x, y) => {
        const X = Math.floor(x / (2 * scale)), Y = Math.floor(y / (2 * scale)), w = ((X + Y) & 1) ? 0.05 : -0.05;
        return mul(col(base), 1 + w + (hash(X, Y, s) - 0.5) * 0.08 + (fbm(x / 60, y / 60, s, 3) - 0.5) * 0.12);
    },
    leather: (base, s) => (x, y) => {
        const c = fbm(x / 3, y / 3, s, 2), cr = Math.abs(fbm(x / 22, y / 22, s + 8, 3) - 0.5) < 0.012 ? -0.12 : 0;
        return mul(col(base), 0.9 + c * 0.18 + cr + (fbm(x / 90, y / 90, s + 1, 2) - 0.5) * 0.14);
    },
    rubber: (base, s) => (x, y) => mul(col(base), 1 + (hash(x, y, s) - 0.5) * 0.08 + (fbm(x / 15, y / 15, s, 2) - 0.5) * 0.08),
    paper: (base, s) => (x, y) => {
        const fib = (vnoise(x / 1.5, y / 9, s) - 0.5) * 0.05 + (vnoise(x / 9, y / 1.5, s + 1) - 0.5) * 0.05;
        return mul(col(base), 1 + fib + (fbm(x / 60, y / 60, s + 2, 3) - 0.5) * 0.06);
    },
    concrete: (base, s) => (x, y) => mul(col(base), 0.9 + fbm(x / 30, y / 30, s, 5) * 0.2 + (hash(x, y, s) - 0.5) * 0.10 - (hash(x >> 2, y >> 2, s + 9) > 0.985 ? 0.25 : 0)),
    glass: (base, s, a = 120) => (x, y) => { const g = Math.max(0, 0.25 - Math.abs((x * 0.6 + y) / 512 - 0.55)) * 2.2; const c = mul(col(base), 1 + g * 0.8 + (fbm(x / 160, y / 160, s, 2) - 0.5) * 0.08); return [...c, a + g * 120]; },
    screen: (base, s) => (x, y) => { const g = Math.max(0, 0.18 - Math.abs((x * 0.5 + y) / 520 - 0.35)) * 1.6; return mul(col(base), 1 + g + ((x | 0) % 3 === 0 ? -0.04 : 0)); },
    perforated: (base, s, pitch = 16, hole = 3.2) => (x, y) => {
        const cx = (Math.floor(x / pitch) + 0.5) * pitch, cy = (Math.floor(y / pitch) + 0.5) * pitch, d = Math.hypot(x - cx, y - cy);
        const c = mul(col(base), 1 + (fbm(x / 60, y / 60, s, 2) - 0.5) * 0.06);
        if (d < hole) return mul(c, 0.18);
        if (d < hole + 1.5) return mul(c, d - hole < 0.75 ? 0.75 : 1.12);
        return c;
    },
};

// ------------------------------------------------------------ texte vectoriel (traits dans une grille 4 x 6)
const GLYPHS = {
    '0': [[[0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 1], [3, 0], [1, 0], [0, 1]]],
    '1': [[[1, 1.5], [2.5, 0], [2.5, 6]], [[1, 6], [4, 6]]],
    '2': [[[0, 1.2], [1, 0], [3, 0], [4, 1], [4, 2.2], [0, 6], [4, 6]]],
    '3': [[[0, 0.8], [1, 0], [3, 0], [4, 1], [4, 2], [3, 3], [1.6, 3]], [[3, 3], [4, 4], [4, 5], [3, 6], [1, 6], [0, 5.2]]],
    '4': [[[3, 6], [3, 0], [0, 4], [4.2, 4]]],
    '5': [[[4, 0], [0.3, 0], [0, 2.8], [3, 2.6], [4, 3.6], [4, 5], [3, 6], [1, 6], [0, 5.2]]],
    '6': [[[3.8, 0.5], [3, 0], [1, 0], [0, 1.5], [0, 5], [1, 6], [3, 6], [4, 5], [4, 3.6], [3, 2.8], [1, 2.8], [0, 3.6]]],
    '7': [[[0, 0], [4, 0], [1.5, 6]]],
    '8': [[[1, 3], [0, 2], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2], [3, 3], [1, 3], [0, 4], [0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [3, 3]]],
    '9': [[[0.2, 5.5], [1, 6], [3, 6], [4, 4.5], [4, 1], [3, 0], [1, 0], [0, 1], [0, 2.4], [1, 3.2], [3, 3.2], [4, 2.4]]],
    'A': [[[0, 6], [2, 0], [4, 6]], [[0.8, 3.8], [3.2, 3.8]]],
    'B': [[[0, 0], [0, 6], [3, 6], [4, 5], [4, 4], [3, 3], [0, 3]], [[0, 0], [3, 0], [3.8, 0.8], [3.8, 2.2], [3, 3]]],
    'C': [[[4, 1], [3, 0], [1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5]]],
    'D': [[[0, 0], [0, 6], [2.5, 6], [4, 4.5], [4, 1.5], [2.5, 0], [0, 0]]],
    'E': [[[4, 0], [0, 0], [0, 6], [4, 6]], [[0, 3], [3, 3]]],
    'F': [[[4, 0], [0, 0], [0, 6]], [[0, 3], [3, 3]]],
    'G': [[[4, 1], [3, 0], [1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 3.2], [2.2, 3.2]]],
    'H': [[[0, 0], [0, 6]], [[4, 0], [4, 6]], [[0, 3], [4, 3]]],
    'I': [[[2, 0], [2, 6]], [[0.8, 0], [3.2, 0]], [[0.8, 6], [3.2, 6]]],
    'J': [[[4, 0], [4, 5], [3, 6], [1, 6], [0, 5]]],
    'K': [[[0, 0], [0, 6]], [[4, 0], [0, 3.6]], [[1.4, 2.6], [4, 6]]],
    'L': [[[0, 0], [0, 6], [4, 6]]],
    'M': [[[0, 6], [0, 0], [2, 3.5], [4, 0], [4, 6]]],
    'N': [[[0, 6], [0, 0], [4, 6], [4, 0]]],
    'O': [[[1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0]]],
    'P': [[[0, 6], [0, 0], [3, 0], [4, 1], [4, 2.2], [3, 3.2], [0, 3.2]]],
    'Q': [[[1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0]], [[2.6, 4.6], [4.2, 6.4]]],
    'R': [[[0, 6], [0, 0], [3, 0], [4, 1], [4, 2.2], [3, 3.2], [0, 3.2]], [[2, 3.2], [4, 6]]],
    'S': [[[4, 0.8], [3, 0], [1, 0], [0, 1], [0, 2], [1, 3], [3, 3], [4, 4], [4, 5], [3, 6], [1, 6], [0, 5.2]]],
    'T': [[[0, 0], [4, 0]], [[2, 0], [2, 6]]],
    'U': [[[0, 0], [0, 5], [1, 6], [3, 6], [4, 5], [4, 0]]],
    'V': [[[0, 0], [2, 6], [4, 0]]],
    'W': [[[0, 0], [1, 6], [2, 2.5], [3, 6], [4, 0]]],
    'X': [[[0, 0], [4, 6]], [[4, 0], [0, 6]]],
    'Y': [[[0, 0], [2, 3], [4, 0]], [[2, 3], [2, 6]]],
    'Z': [[[0, 0], [4, 0], [0, 6], [4, 6]]],
    '€': [[[4, 0.8], [3, 0], [1.6, 0], [0.6, 1], [0.6, 5], [1.6, 6], [3, 6], [4, 5.2]], [[-0.4, 2.4], [2.8, 2.4]], [[-0.4, 3.6], [2.8, 3.6]]],
    '.': [[[2, 5.8], [2, 6]]], ',': [[[2, 5.6], [1.6, 6.8]]], ':': [[[2, 1.8], [2, 2]], [[2, 5], [2, 5.2]]],
    '?': [[[0, 1], [1, 0], [3, 0], [4, 1], [4, 2.2], [2, 3.6], [2, 4.4]], [[2, 5.8], [2, 6]]], '-': [[[0.8, 3], [3.2, 3]]], '!': [[[2, 0], [2, 4]], [[2, 5.8], [2, 6]]], '+': [[[0.5, 3], [3.5, 3]], [[2, 1.5], [2, 4.5]]], '/': [[[0, 6], [4, 0]]], '%': [[[0, 6], [4, 0]], [[0.6, 0.6], [0.7, 0.7]], [[3.3, 5.3], [3.4, 5.4]]],
    '*': [[[2, 1], [2, 5]], [[0.3, 2], [3.7, 4]], [[0.3, 4], [3.7, 2]]],
    ' ': [],
};
/** distance au texte : x,y = coin haut-gauche, size = hauteur des capitales, weight = épaisseur relative */
function textSdf(str, x, y, size, weight = 0.13, spacing = 1.45) {
    const u = size / 6, segs = [];
    let cx = x;
    for (const ch of str.toUpperCase()) {
        for (const line of GLYPHS[ch] || []) for (let i = 1; i < line.length; i++)
            segs.push(sd.seg(cx + line[i - 1][0] * u, y + line[i - 1][1] * u, cx + line[i][0] * u, y + line[i][1] * u, size * weight / 2));
        if (line1(GLYPHS[ch]) && line1(GLYPHS[ch]).length === 2 && false) {}
        cx += (ch === '1' || ch === 'I' || ch === '.' || ch === ':' || ch === ',' ? 3.4 : 4) * u * spacing;
    }
    const bb = [x - size * 0.2, y - size * 0.2, cx + size * 0.2, y + size * 1.35];
    const f = segs.length ? (X, Y) => { if (X < bb[0] || X > bb[2] || Y < bb[1] || Y > bb[3]) return 99; let d = 99; for (const s of segs) { const v = s(X, Y); if (v < d) d = v; } return d; } : () => 99;
    f.bbox = bb; f.width = cx - x;
    return f;
}
function line1(g) { return g && g[0]; }
function textWidth(str, size, spacing = 1.45) { let w = 0; for (const ch of str.toUpperCase()) w += (ch === '1' || ch === 'I' || ch === '.' || ch === ':' || ch === ',' ? 3.4 : 4) * size / 6 * spacing; return w - size / 6 * spacing * 0.45 * 2; }
/** texte centré sur (cx, cy) */
function text(cv, str, cx, cy, size, color, o = {}) {
    const w = textWidth(str, size, o.spacing), f = textSdf(str, cx - w / 2, cy - size / 2, size, o.weight, o.spacing);
    cv.shape(f, typeof color === 'function' ? color : () => col(color), {bevel: o.bevel ?? 0, height: o.height ?? 1, shadow: o.shadow ?? 0, bbox: f.bbox, alpha: o.alpha});
    return f;
}

// ------------------------------------------------------------ faces d'un modèle (rectangles UV en px de la texture finale)
function modelFaces(modelFile, texKeyMatch, size) {
    const m = JSON.parse(fs.readFileSync(modelFile, 'utf8')), out = [];
    for (const el of m.elements || []) for (const [dir, f] of Object.entries(el.faces || {})) {
        if (!f.texture || !texKeyMatch(f.texture.replace('#', ''), m.textures)) continue;
        let uv = f.uv;
        if (!uv) { const [a, b, c] = el.from, [d, e, g] = el.to; uv = {north: [16 - d, 16 - e, 16 - a, 16 - b], south: [a, 16 - e, d, 16 - b], east: [16 - g, 16 - e, 16 - c, 16 - b], west: [c, 16 - e, g, 16 - b], up: [a, c, d, g], down: [a, 16 - g, d, 16 - c]}[dir]; }
        const k = size / 16;
        out.push({name: (el.name || '').toLowerCase(), dir, rot: f.rotation || 0, from: el.from, to: el.to,
            r: [Math.min(uv[0], uv[2]) * k, Math.min(uv[1], uv[3]) * k, Math.max(uv[0], uv[2]) * k, Math.max(uv[1], uv[3]) * k]});
    }
    return out;
}

/** couleur moyenne d'une zone de la texture d'origine (seule information reprise : la teinte voulue par l'auteur) */
function meanColor(img, r, scale) {
    let n = 0; const m = [0, 0, 0];
    for (let y = Math.floor(r[1] / scale); y < Math.ceil(r[3] / scale); y++) for (let x = Math.floor(r[0] / scale); x < Math.ceil(r[2] / scale); x++) {
        if (x < 0 || y < 0 || x >= img.w || y >= img.h) continue;
        const o = (y * img.w + x) * 4; if (img.px[o + 3] < 16) continue;
        m[0] += img.px[o]; m[1] += img.px[o + 1]; m[2] += img.px[o + 2]; n++;
    }
    return n ? m.map(v => v / n) : null;
}

module.exports = {Canvas, sd, M, text, textSdf, textWidth, hex, col, mix, mul, hash, vnoise, fbm, modelFaces, meanColor, readPng, writePng};
