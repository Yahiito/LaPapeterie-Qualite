// Textures « Réaliste » faites à l'avance pour un mod La Papeterie, à partir de ses modèles 3D.
// Pour chaque texture de bloc, on lit les modèles qui l'utilisent : chaque face (élément nommé, rectangle UV)
// reçoit une matière (métal, bois, plastique, écran, verre, tissu…) dessinée à 512 px (x8) avec relief (biseau),
// ombre de contact et micro-détails ; les petits motifs du dessin d'origine (boutons, écrans, textes) sont gardés.
// Les icônes d'objets (item/) gardent leur silhouette nette, avec relief et matière.
// Usage : node tools/real_models.js <dossier du mod> [--force]
// Sortie : src/main/resources/lapapeterie_quality/realistic/assets/<ns>/textures/... (jamais au-dessus d'un fichier fait à la main sauf --force)
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const K = 8;

// ---------------------------------------------------------------- PNG
function readPng(file) {
    const b = fs.readFileSync(file);
    let p = 8, w = 0, h = 0, depth = 0, type = 0, plte = null, trns = null;
    const idat = [];
    while (p < b.length) {
        const len = b.readUInt32BE(p), t = b.toString('ascii', p + 4, p + 8), d = b.subarray(p + 8, p + 8 + len);
        if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); depth = d[8]; type = d[9]; if (d[12]) return null; }
        else if (t === 'PLTE') plte = d;
        else if (t === 'tRNS') trns = d;
        else if (t === 'IDAT') idat.push(d);
        p += 12 + len;
    }
    const ch = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}[type];
    const bpp = Math.max(1, ch * depth / 8), stride = Math.ceil(w * ch * depth / 8);
    const raw = zlib.inflateSync(Buffer.concat(idat));
    const out = new Uint8Array(w * h * stride), prev = new Uint8Array(stride);
    let o = 0;
    for (let y = 0; y < h; y++) {
        const f = raw[y * (stride + 1)], line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
        const cur = out.subarray(y * stride, (y + 1) * stride);
        for (let i = 0; i < stride; i++) {
            const a = i >= bpp ? cur[i - Math.floor(bpp)] : 0, up = y ? out[(y - 1) * stride + i] : 0, c = i >= bpp && y ? out[(y - 1) * stride + i - Math.floor(bpp)] : 0;
            let v = line[i];
            if (f === 1) v += a; else if (f === 2) v += up; else if (f === 3) v += (a + up) >> 1;
            else if (f === 4) { const pa = Math.abs(up - c), pb = Math.abs(a - c), pc = Math.abs(a + up - 2 * c); v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c; }
            cur[i] = v & 255;
        }
        o += stride;
    }
    const px = new Float32Array(w * h * 4);
    const sample = (row, i) => {
        if (depth === 8) return out[row * stride + i];
        if (depth === 16) return out[row * stride + i * 2];
        const per = 8 / depth, byte = out[row * stride + Math.floor(i / per)], sh = 8 - depth * (i % per + 1);
        return (byte >> sh) & ((1 << depth) - 1);
    };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let r, g, bl, a = 255;
        if (type === 6) { r = sample(y, x * 4); g = sample(y, x * 4 + 1); bl = sample(y, x * 4 + 2); a = sample(y, x * 4 + 3); }
        else if (type === 2) { r = sample(y, x * 3); g = sample(y, x * 3 + 1); bl = sample(y, x * 3 + 2); }
        else if (type === 3) { const i = sample(y, x); r = plte[i * 3]; g = plte[i * 3 + 1]; bl = plte[i * 3 + 2]; if (trns && i < trns.length) a = trns[i]; }
        else if (type === 4) { r = g = bl = sample(y, x * 2); a = sample(y, x * 2 + 1); }
        else { r = g = bl = depth < 8 ? sample(y, x) * 255 / ((1 << depth) - 1) : sample(y, x); }
        const q = (y * w + x) * 4;
        px[q] = r; px[q + 1] = g; px[q + 2] = bl; px[q + 3] = a;
    }
    return {w, h, px};
}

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

// ---------------------------------------------------------------- bruit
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

// ---------------------------------------------------------------- matières
const WORDS = [
    ['screen', /screen|ecran|display|lcd|monitor|tv_|tele|affich/],
    ['glass', /mirror|miroir|bottle|ice|glass|vitre|verre|window|lens|lentille|porte_vitre/],
    ['wood', /wood|bois|plank|planche|shelf_board|tablette|table|desk|comptoir|counter|tiroir|drawer|caisse_bois|crate/],
    ['fabric', /fabric|tissu|seat|siege|cushion|coussin|cloth|vetement|curtain|rideau|rug|tapis|velvet|felt|tapis/],
    ['rubber', /leather|cuir|rubber|caoutchouc|tire|pneu|wheel|roue|foot|pied|grip/],
    ['metal', /chrome|gold|foil|metal|steel|acier|inox|post|pole|poteau|rail|bar|tube|pipe|rod|hinge|frame|cadre|upright|montant|bracket|hook|crochet|chrome|grille|grid|handle|poignee|leg|support|base_plate|bolt|screw/],
    ['button', /button|bouton|key|touche|pad|clavier|keypad/],
    ['light', /led|light|lampe|lamp|voyant|glow|neon/],
];
function lum(c) { return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]; }
function sat(c) { const mx = Math.max(c[0], c[1], c[2]), mn = Math.min(c[0], c[1], c[2]); return mx ? (mx - mn) / mx : 0; }
function hue(c) {
    const [r, g, b] = c.map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (!d) return 0;
    let hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return (hh * 60 + 360) % 360;
}
function material(name, mean, texName) {
    const n = (name || '').toLowerCase() + ' ' + texName.toLowerCase();
    for (const [m, re] of WORDS) if (re.test((name || '').toLowerCase())) return m;
    for (const [m, re] of WORDS) if (re.test(texName.toLowerCase().split("/").pop())) return m;
    const h = hue(mean), s = sat(mean), l = lum(mean);
    if (l < 45 && s < 0.35) return /screen|ecran|tv|phone|tpe|distributeur/.test(n) ? 'screen' : 'plastic';
    if (s > 0.25 && s < 0.75 && h > 15 && h < 38 && l < 150) return 'wood';
    if (s < 0.12 && l > 60) return /bois|wood/.test(n) ? 'wood' : 'metal';
    for (const [m, re] of WORDS) if (re.test(texName.toLowerCase())) return m;
    return 'plastic';
}

// micro-relief et brillance par matière, en coordonnées fines (px) ; renvoie {k: multiplicateur, add: ajout, spec}
function micro(mat, x, y, s, dir) {
    switch (mat) {
        case 'metal': {
            const along = dir === 'h' ? x : y, across = dir === 'h' ? y : x;
            const brush = (hash(across, 0, s) - 0.5) * 0.10 + (vnoise(along / 60, across / 1.5, s) - 0.5) * 0.08;
            const scratch = hash(Math.floor(along / 23), Math.floor(across / 3), s + 5) > 0.985 ? -0.08 : 0;
            return {k: 1 + brush + scratch + (fbm(x / 90, y / 90, s + 9, 3) - 0.5) * 0.10, spec: 0.35};
        }
        case 'wood': {
            const u = dir === 'h' ? y : x, v = dir === 'h' ? x : y;
            const ring = Math.sin((u + fbm(u / 40, v / 220, s, 3) * 60) / 4.2) * 0.5 + 0.5;
            const pore = hash(Math.floor(u), Math.floor(v / 6), s + 3) > 0.93 ? -0.10 : 0;
            return {k: 0.88 + ring * 0.16 + pore + (vnoise(u / 3, v / 40, s + 7) - 0.5) * 0.08, spec: 0.10};
        }
        case 'fabric': {
            const weave = ((x & 3) < 2) !== ((y & 3) < 2) ? 0.04 : -0.04;
            return {k: 1 + weave + (hash(x, y, s) - 0.5) * 0.10 + (fbm(x / 50, y / 50, s, 3) - 0.5) * 0.10, spec: 0};
        }
        case 'rubber': return {k: 1 + (hash(x, y, s) - 0.5) * 0.07 + (fbm(x / 20, y / 20, s, 2) - 0.5) * 0.06, spec: 0.03};
        case 'screen': {
            const pix = (x % 3 === 0 ? -0.05 : 0) + (y % 3 === 0 ? -0.04 : 0);
            return {k: 1 + pix, spec: 0.5, gloss: true};
        }
        case 'glass': return {k: 1 + (fbm(x / 140, y / 140, s, 2) - 0.5) * 0.06, spec: 0.6, gloss: true};
        case 'light': return {k: 1 + (fbm(x / 30, y / 30, s, 2) - 0.5) * 0.05, spec: 0.2, emissive: true};
        case 'button': return {k: 1 + (hash(x, y, s) - 0.5) * 0.04, spec: 0.25};
        default: { // plastique / peinture : peau d'orange fine, grain
            return {k: 1 + (fbm(x / 9, y / 9, s, 2) - 0.5) * 0.05 + (hash(x, y, s) - 0.5) * 0.035, spec: 0.18};
        }
    }
}

// ---------------------------------------------------------------- dessin
/** Agrandissement à contours lisses : interpolation douce puis rappel vers la couleur voisine la plus proche
 *  (les marches d'escalier des pixels deviennent des courbes / diagonales nettes). */
function smoothSample(src, w, h, fx, fy) {
    const bl = [0, 1, 2, 3].map(c => bilinear(src, w, h, fx, fy, c));
    const cx = Math.floor(fx), cy = Math.floor(fy);
    let best = null, bd = 1e18;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const x = cx + i, y = cy + j;
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        const q = (y * w + x) * 4, d = (src[q] - bl[0]) ** 2 + (src[q + 1] - bl[1]) ** 2 + (src[q + 2] - bl[2]) ** 2 + ((src[q + 3] - bl[3]) * 1.5) ** 2
            + ((x + 0.5 - fx) ** 2 + (y + 0.5 - fy) ** 2) * 12;
        if (d < bd) { bd = d; best = q; }
    }
    return [0, 1, 2, 3].map(c => src[best + c] * 0.72 + bl[c] * 0.28);
}

function bilinear(src, w, h, fx, fy, c) {
    const x = Math.max(0, Math.min(w - 1, fx - 0.5)), y = Math.max(0, Math.min(h - 1, fy - 0.5));
    const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1), tx = x - x0, ty = y - y0;
    const g = (xx, yy) => src[(yy * w + xx) * 4 + c];
    return g(x0, y0) * (1 - tx) * (1 - ty) + g(x1, y0) * tx * (1 - ty) + g(x0, y1) * (1 - tx) * ty + g(x1, y1) * tx * ty;
}

/** Une face : rectangle [x0,y0,x1,y1] en pixels de la texture d'origine. */
function paintFace(img, out, W, rect, mat, seed, uvStretch) {
    const {w, h, px} = img;
    const [x0, y0, x1, y1] = rect.map(v => v);
    const X0 = Math.max(0, Math.floor(x0 * K)), Y0 = Math.max(0, Math.floor(y0 * K)), X1 = Math.min(w * K, Math.ceil(x1 * K)), Y1 = Math.min(h * K, Math.ceil(y1 * K));
    if (X1 - X0 < 2 || Y1 - Y0 < 2) return;
    // couleur moyenne et écart des pixels d'origine de la face
    let n = 0; const mean = [0, 0, 0];
    for (let y = Math.floor(y0); y < Math.ceil(y1); y++) for (let x = Math.floor(x0); x < Math.ceil(x1); x++) {
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        const q = (y * w + x) * 4; if (px[q + 3] < 16) continue;
        mean[0] += px[q]; mean[1] += px[q + 1]; mean[2] += px[q + 2]; n++;
    }
    if (!n) return;
    for (let i = 0; i < 3; i++) mean[i] /= n;
    const dir = (X1 - X0) >= (Y1 - Y0) ? 'h' : 'v';
    const bevel = Math.max(2, Math.min(K * 1.6, Math.min(X1 - X0, Y1 - Y0) * 0.18));
    const keep = mat === 'screen' || mat === 'button' || mat === 'light' ? 0.9 : mat === 'wood' || mat === 'fabric' ? 0.45 : 0.6;
    for (let Y = Y0; Y < Y1; Y++) for (let X = X0; X < X1; X++) {
        const fx = (X + 0.5) / K, fy = (Y + 0.5) / K;
        const sm = smoothSample(px, w, h, Math.min(Math.max(fx, x0 + 0.01), x1 - 0.01), Math.min(Math.max(fy, y0 + 0.01), y1 - 0.01));
        const a = sm[3];
        const o = (Y * W + X) * 4;
        if (a < 16) { out[o + 3] = 0; continue; }
        const det = sm.slice(0, 3);
        const base = det.map((v, i) => mean[i] + (v - mean[i]) * keep);
        const m = micro(mat, X, Y, seed, dir);
        // biseau : lumière en haut à gauche, ombre en bas à droite, ombre de contact au bord
        const dl = X - X0, dr = X1 - 1 - X, dt = Y - Y0, db = Y1 - 1 - Y, d = Math.min(dl, dr, dt, db);
        let shade = 0;
        if (d < bevel) {
            const t = 1 - d / bevel, tt = t * t;
            if (d === dt || d === dl) shade += 0.16 * tt * (mat === 'fabric' ? 0.5 : 1);
            else shade -= 0.20 * tt;
        }
        const ao = Math.min(1, d / (bevel * 3));
        shade -= (1 - ao) * 0.05;
        // reflet doux (gradient vertical) pour verre, écran, métal
        let spec = 0;
        if (m.spec) {
            const gy = (Y - Y0) / Math.max(1, Y1 - Y0), gx = (X - X0) / Math.max(1, X1 - X0);
            spec = m.spec * Math.max(0, 0.22 - Math.abs(gy + gx * 0.6 - 0.45)) * (m.gloss ? 1.6 : 0.6);
        }
        for (let c = 0; c < 3; c++) {
            let v = base[c] * m.k * (1 + shade) + spec * 255;
            if (m.emissive) v = base[c] * m.k + 12;
            out[o + c] = v;
        }
        out[o + 3] = mat === 'glass' ? Math.min(a, 255) : 255 * (a >= 128 ? 1 : a / 128);
    }
}

/** Icône d'objet : silhouette nette (seuil sur alpha agrandi), relief selon la distance au bord, matière par couleur. */
function paintIcon(img, out, W, H, texName, seed) {
    const {w, h, px} = img;
    const alpha = new Float32Array(W * H);
    for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) { const fx = (X + 0.5) / K, fy = (Y + 0.5) / K; alpha[Y * W + X] = bilinear(px, w, h, fx, fy, 3) * 0.6 + smoothSample(px, w, h, fx, fy)[3] * 0.4; }
    // silhouette arrondie : flou de l'alpha (rayon ~ un demi texel) avant le seuil, les marches disparaissent
    const rad = Math.round(K * 0.6), tmp = new Float32Array(W * H);
    for (let pass = 0; pass < 2; pass++) {
        for (let Y = 0; Y < H; Y++) { let acc = 0, cnt = 0; for (let X = -rad; X < W + rad; X++) { if (X + rad < W) { acc += alpha[Y * W + X + rad]; cnt++; } if (X - rad - 1 >= 0) { acc -= alpha[Y * W + X - rad - 1]; cnt--; } if (X >= 0 && X < W) tmp[Y * W + X] = acc / cnt; } }
        for (let X = 0; X < W; X++) { let acc = 0, cnt = 0; for (let Y = -rad; Y < H + rad; Y++) { if (Y + rad < H) { acc += tmp[(Y + rad) * W + X]; cnt++; } if (Y - rad - 1 >= 0) { acc -= tmp[(Y - rad - 1) * W + X]; cnt--; } if (Y >= 0 && Y < H) alpha[Y * W + X] = acc / cnt; } }
    }
    // distance au bord (chanfrein 2 passes)
    const D = new Float32Array(W * H).fill(1e9);
    for (let i = 0; i < W * H; i++) if (alpha[i] < 128) D[i] = 0;
    for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) { const i = Y * W + X; if (X) D[i] = Math.min(D[i], D[i - 1] + 1); if (Y) D[i] = Math.min(D[i], D[i - W] + 1); if (X && Y) D[i] = Math.min(D[i], D[i - W - 1] + 1.414); if (Y && X < W - 1) D[i] = Math.min(D[i], D[i - W + 1] + 1.414); }
    for (let Y = H - 1; Y >= 0; Y--) for (let X = W - 1; X >= 0; X--) { const i = Y * W + X; if (X < W - 1) D[i] = Math.min(D[i], D[i + 1] + 1); if (Y < H - 1) D[i] = Math.min(D[i], D[i + W] + 1); if (X < W - 1 && Y < H - 1) D[i] = Math.min(D[i], D[i + W + 1] + 1.414); if (Y < H - 1 && X) D[i] = Math.min(D[i], D[i + W - 1] + 1.414); }
    const bev = K * 1.2;
    for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
        const i = Y * W + X, o = i * 4;
        if (alpha[i] < 128) { out[o + 3] = 0; continue; }
        const fx = (X + 0.5) / K, fy = (Y + 0.5) / K;
        let c = smoothSample(px, w, h, fx, fy).slice(0, 3);
        const mat = /piece|coin|jeton|medal|cle|key|chisel|hammer|blade|multimeter/.test(texName) && sat(c) > 0.2 ? 'metal' : material('', c, texName);
        const m = micro(mat, X, Y, seed, 'h');
        // relief : normale approchée par le gradient de la distance (lumière en haut à gauche)
        const d = Math.min(D[i], bev);
        const gx = (Math.min(D[i + 1] ?? 0, bev) - Math.min(D[i - 1] ?? 0, bev)), gy = (Math.min(D[i + W] ?? 0, bev) - Math.min(D[i - W] ?? 0, bev));
        let shade = d < bev ? (-gx - gy) * 0.09 * (1 - d / bev) : 0;
        if (D[i] < 1.5) shade -= 0.22; // liseré sombre au bord
        const gl = m.spec ? m.spec * Math.max(0, 0.2 - Math.abs((Y / H) + (X / W) * 0.5 - 0.4)) : 0;
        for (let k = 0; k < 3; k++) out[o + k] = c[k] * m.k * (1 + shade) + gl * 255;
        out[o + 3] = 255;
    }
}

// ---------------------------------------------------------------- modèles
function faceRects(model, texKey, ts) {
    const rects = [];
    const sx = 16 / ts[0], sy = 16 / ts[1];
    for (const el of model.elements || []) for (const [dir, f] of Object.entries(el.faces || {})) {
        if (!f.texture || f.texture.replace('#', '') !== texKey) continue;
        let uv = f.uv;
        if (!uv) {
            const [a, b, c] = el.from, [d, e, g] = el.to;
            uv = {north: [16 - d, 16 - e, 16 - a, 16 - b], south: [a, 16 - e, d, 16 - b], east: [16 - g, 16 - e, 16 - c, 16 - b], west: [c, 16 - e, g, 16 - b], up: [a, c, d, g], down: [a, 16 - g, d, 16 - c]}[dir];
        }
        rects.push({name: el.name || '', dir, uv: [Math.min(uv[0], uv[2]), Math.min(uv[1], uv[3]), Math.max(uv[0], uv[2]), Math.max(uv[1], uv[3])], unit: [1 / sx, 1 / sy]});
    }
    return rects;
}

function main() {
    const mod = process.argv[2], force = process.argv.includes('--force');
    const res = path.join(mod, 'src/main/resources');
    const assets = path.join(res, 'assets');
    let made = 0, kept = 0;
    for (const ns of fs.readdirSync(assets)) {
        const texRoot = path.join(assets, ns, 'textures');
        if (!fs.existsSync(texRoot)) continue;
        // index : texture -> [{rects, ts}]
        const uses = {};
        const walk = (d, f) => { if (!fs.existsSync(d)) return; for (const e of fs.readdirSync(d, {withFileTypes: true})) { const p = path.join(d, e.name); e.isDirectory() ? walk(p, f) : f(p); } };
        walk(path.join(assets, ns, 'models'), p => {
            if (!p.endsWith('.json')) return;
            let m; try { m = JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return; }
            if (!m.textures || !m.elements) return;
            for (const [key, ref] of Object.entries(m.textures)) {
                if (typeof ref !== 'string' || ref.startsWith('#')) continue;
                const [rns, rp] = ref.includes(':') ? ref.split(':') : ['minecraft', ref];
                if (rns !== ns) continue;
                const rects = faceRects(m, key, m.texture_size || [16, 16]);
                if (rects.length) (uses[rp] = uses[rp] || []).push({rects, ts: m.texture_size || [16, 16]});
            }
        });
        walk(texRoot, file => {
            if (!file.endsWith('.png') || fs.existsSync(file + '.mcmeta')) return;
            const rel = path.relative(texRoot, file).split(path.sep).join('/');
            const folder = rel.split('/')[0];
            if (!['block', 'blocks', 'item', 'items', 'entity'].includes(folder)) return;
            const outFile = path.join(res, 'lapapeterie_quality/realistic/assets', ns, 'textures', rel);
            if (fs.existsSync(outFile) && !force) { kept++; return; }
            const img = readPng(file);
            if (!img || img.w > 128) return;
            const W = img.w * K, H = img.h * K, out = new Float32Array(W * H * 4);
            const key = rel.replace(/\.png$/, '');
            const seed = crc32(Buffer.from(ns + '/' + key)) | 0;
            const u = uses[key];
            if (u && !folder.startsWith('item')) {
                // fond : agrandissement doux (zones non utilisées)
                for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) for (let c = 0; c < 4; c++) out[(Y * W + X) * 4 + c] = bilinear(img.px, img.w, img.h, (X + 0.5) / K, (Y + 0.5) / K, c);
                // grandes faces d'abord, petites par-dessus (les détails gagnent)
                const all = [];
                for (const {rects, ts} of u) for (const r of rects) {
                    const fxs = img.w / 16, fys = img.h / 16;
                    all.push({...r, px: [r.uv[0] * fxs, r.uv[1] * fys, r.uv[2] * fxs, r.uv[3] * fys]});
                }
                all.sort((a, b) => (b.px[2] - b.px[0]) * (b.px[3] - b.px[1]) - (a.px[2] - a.px[0]) * (a.px[3] - a.px[1]));
                for (const r of all) {
                    const [x0, y0, x1, y1] = r.px;
                    let n = 0; const mean = [0, 0, 0];
                    for (let y = Math.floor(y0); y < Math.ceil(y1); y++) for (let x = Math.floor(x0); x < Math.ceil(x1); x++) { if (x < 0 || y < 0 || x >= img.w || y >= img.h) continue; const q = (y * img.w + x) * 4; mean[0] += img.px[q]; mean[1] += img.px[q + 1]; mean[2] += img.px[q + 2]; n++; }
                    if (!n) continue;
                    paintFace(img, out, W, r.px, material(r.name, mean.map(v => v / n), key), seed, false);
                }
            } else if (folder.startsWith('item')) {
                paintIcon(img, out, W, H, key, seed);
            } else {
                // bloc plein (cube) : une seule face qui couvre toute la texture
                const opaque = (() => { for (let i = 3; i < img.px.length; i += 4) if (img.px[i] < 16) return false; return true; })();
                if (!opaque) { paintIcon(img, out, W, H, key, seed); }
                else {
                    let mean = [0, 0, 0]; for (let i = 0; i < img.px.length; i += 4) for (let c = 0; c < 3; c++) mean[c] += img.px[i + c] / (img.w * img.h);
                    paintFace(img, out, W, [0, 0, img.w, img.h], material('', mean, key), seed, false);
                }
            }
            writePng(outFile, W, H, out);
            made++;
        });
    }
    console.log(mod + ' : ' + made + ' textures réalistes faites, ' + kept + ' déjà là');
}
main();
