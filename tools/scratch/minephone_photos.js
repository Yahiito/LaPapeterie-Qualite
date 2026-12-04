// La Papeterie - MinePhone : photos MineGram et enceinte Bluetooth dessinées de zéro (512 px).
// Paysages et objets peints (ciel, relief, eau, lumière) ; avatars en têtes cubiques éclairées en 3D.
// Usage : node tools/scratch/minephone_photos.js <dossier LaPapeterie-MinePhone>
'use strict';
const path = require('path');
const L = require('./lib');
const {Canvas, sd, M, text, mix, mul, col, hash, fbm, vnoise} = L;
const {paintFaces} = require('./faces');

const MOD = process.argv[2], S = 512;
const SRC = path.join(MOD, 'src/main/resources/assets/minephone/textures');
const OUT = path.join(MOD, 'src/main/resources/lapapeterie_quality/realistic/assets/minephone/textures');
const save = (cv, n) => cv.save(path.join(OUT, n + '.png'));
const sky = (cv, top, bot, s, clouds = 0.5) => cv.fill((x, y) => { let c = mix(col(top), col(bot), y / S); const cl = fbm(x / 120, y / 50, s, 5); if (clouds && y < S * 0.6) c = mix(c, [255, 255, 255], Math.max(0, cl - (1 - clouds * 0.6)) * 2.2 * (1 - y / (S * 0.6))); return c; });
const ridge = (cv, base, amp, scale, c, s, snow = 0) => cv.fill((x, y) => { const h = base - fbm(x / scale, 0.5, s, 5) * amp - Math.abs(Math.sin(x / scale * 2.1 + s)) * amp * 0.4; if (y < h) return null; const t = (y - h) / 60; let cc = mul(col(c), 0.85 + fbm(x / 20, y / 20, s + 1, 3) * 0.3); if (snow && y - h < snow * (1 - (h - (base - amp * 1.4)) / amp * 0.2)) cc = mix(cc, [245, 248, 252], Math.min(1, 1.6 - t)); return cc; });
const sun = (cv, cx, cy, r, c) => { cv.fill((x, y) => { const d = Math.hypot(x - cx, y - cy); return d < r * 5 ? [...col(c), 200 * Math.max(0, 1 - d / (r * 5)) ** 2] : null; }); cv.shape(sd.circle(cx, cy, r), () => mix(col(c), [255, 255, 240], 0.6), {}); };
const tree = (cv, x, y, h, s, c = '#2f6a2a') => { cv.shape(sd.rect(x - h * 0.05, y - h * 0.45, x + h * 0.05, y, 2), M.wood('#5a3a1e', s, false), {bevel: 3}); for (let i = 0; i < 5; i++) cv.shape(sd.circle(x + (hash(i, 0, s) - 0.5) * h * 0.5, y - h * 0.55 - hash(i, 1, s) * h * 0.35, h * (0.22 + hash(i, 2, s) * 0.1)), (X, Y) => mul(col(c), 0.75 + fbm(X / 8, Y / 8, s + i, 3) * 0.5), {bevel: h * 0.12, shadow: 3}); };
const house = (cv, x, y, w, h, s, wall = '#c8a878', roof = '#7a3a22') => { cv.shape(sd.rect(x, y - h, x + w, y, 2), M.wood(wall, s, true), {bevel: 4, shadow: 6}); cv.shape(sd.poly([[x - w * 0.1, y - h], [x + w / 2, y - h - w * 0.45], [x + w * 1.1, y - h]]), (X, Y) => mul(M.paint(roof, s)(X, Y), 1 - (Math.floor(Y / 8) % 2) * 0.08), {bevel: 5, shadow: 4}); cv.shape(sd.rect(x + w * 0.4, y - h * 0.55, x + w * 0.6, y, 2), M.wood('#4a2a14', s, false), {bevel: 3}); cv.shape(sd.rect(x + w * 0.1, y - h * 0.8, x + w * 0.3, y - h * 0.55, 2), () => [250, 220, 130], {bevel: 3}); cv.shape(sd.rect(x + w * 0.7, y - h * 0.8, x + w * 0.9, y - h * 0.55, 2), () => [250, 220, 130], {bevel: 3}); };
const grass = (cv, y0, s, c = '#4a8a2a') => cv.fill((x, y) => y < y0 + (fbm(x / 60, 0, s, 3) - 0.5) * 20 ? null : mul(col(c), 0.7 + fbm(x / 6, y / 3, s, 3) * 0.5 + (y - y0) / S * 0.2));
const water = (cv, y0, s, c = '#2a6aa0', skyC = [180, 210, 240]) => cv.fill((x, y) => { if (y < y0) return null; const w = Math.sin(y * 0.9 + fbm(x / 40, y / 8, s, 3) * 6) * 0.5 + 0.5; return mix(col(c), skyC, 0.15 + w * 0.25 * (1 - (y - y0) / (S - y0))); });

// tête cubique éclairée (avatar) : la face d'origine 8x8 lue en couleurs moyennes, redessinée en volume lisse
function cubeHead(img, s, bg) {
    const cv = new Canvas(S, S); cv.fill((x, y) => mix(col(bg), mul(col(bg), 0.7), y / S));
    // grille 8x8 de la face (couleurs moyennes par case)
    const g = []; const cw = img.w / 8, ch = img.h / 8;
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { let n = 0, m = [0, 0, 0]; for (let y = Math.floor(j * ch); y < (j + 1) * ch; y++) for (let x = Math.floor(i * cw); x < (i + 1) * cw; x++) { const o = (y * img.w + x) * 4; m[0] += img.px[o]; m[1] += img.px[o + 1]; m[2] += img.px[o + 2]; n++; } g.push(m.map(v => v / n)); }
    const x0 = 66, y0 = 70, sz = 380, c = sz / 8;
    // côté et dessus du cube (perspective légère)
    cv.shape(sd.poly([[x0 + sz, y0], [x0 + sz + 50, y0 - 36], [x0 + sz + 50, y0 + sz - 36], [x0 + sz, y0 + sz]]), (x, y) => mul(g[Math.max(0, Math.min(7, Math.floor((y - y0) / c))) * 8 + 7], 0.62), {});
    cv.shape(sd.poly([[x0, y0], [x0 + 50, y0 - 36], [x0 + sz + 50, y0 - 36], [x0 + sz, y0]]), (x, y) => mul(g[Math.min(7, Math.max(0, Math.floor((x - x0) / c)))], 1.12), {});
    // face : cases fondues entre elles (bilinéaire), relief doux, peau / matière
    const at = (fx, fy) => { const i = Math.max(0, Math.min(7, Math.floor(fx))), j = Math.max(0, Math.min(7, Math.floor(fy))); return g[j * 8 + i]; };
    cv.shape(sd.rect(x0, y0, x0 + sz, y0 + sz, 6), (x, y) => {
        const fx = (x - x0) / c, fy = (y - y0) / c, i = Math.floor(fx), j = Math.floor(fy), tx = fx - i, ty = fy - j;
        const e = 0.18, sm = t => t < e ? 0.5 * (t / e) : t > 1 - e ? 0.5 + 0.5 * ((t - 1 + e) / e) : 0.5;
        const a = at(fx, fy), r = at(fx + (tx > 0.5 ? 1 : -1), fy), d = at(fx, fy + (ty > 0.5 ? 1 : -1));
        const kx = tx > 0.5 ? Math.max(0, (tx - 1 + e) / e) * 0.5 : Math.max(0, (e - tx) / e) * 0.5, ky = ty > 0.5 ? Math.max(0, (ty - 1 + e) / e) * 0.5 : Math.max(0, (e - ty) / e) * 0.5;
        let cc = mix(mix(a, r, kx), d, ky);
        const lum = 0.3 * cc[0] + 0.59 * cc[1] + 0.11 * cc[2];
        cc = mul(cc, 0.9 + fbm(x / 6, y / 6, s, 2) * 0.12 + (lum < 60 ? 0 : 0.06) - (y - y0) / sz * 0.12 + (1 - (x - x0) / sz) * 0.06);
        return cc;
    }, {bevel: 16, shadow: 14});
    // reflets dans les yeux (cases sombres entourées de clair au milieu de la face)
    for (let j = 3; j < 6; j++) for (let i = 1; i < 7; i++) { const v = g[j * 8 + i], l = 0.3 * v[0] + 0.59 * v[1] + 0.11 * v[2]; const lt = g[j * 8 + i - 1], ll = 0.3 * lt[0] + 0.59 * lt[1] + 0.11 * lt[2]; if (l < 90 && ll > 150) cv.shape(sd.circle(x0 + (i + 0.35) * c, y0 + (j + 0.3) * c, c * 0.12), () => [255, 255, 255, 200], {}); }
    return cv;
}

const P = {
    sunset: s => { const cv = new Canvas(S, S); sky(cv, '#3a2a6a', '#f8a050', s, 0.3); sun(cv, 256, 330, 50, '#ffd070'); water(cv, 330, s, '#2a2a5a', [250, 170, 90]); cv.fill((x, y) => y > 330 && Math.abs(x - 256) < 70 * (1 - (y - 330) / 300) && Math.sin(y * 1.3 + x * 0.05) > 0.2 ? [255, 210, 120, 200] : null); return cv; },
    snow: s => { const cv = new Canvas(S, S); sky(cv, '#5a8ad0', '#d8e8f8', s, 0.6); ridge(cv, 300, 220, 140, '#6a7480', s, 60); ridge(cv, 380, 120, 90, '#8a949e', s + 1, 40); cv.fill((x, y) => y > 400 ? mix([235, 240, 248], [255, 255, 255], fbm(x / 30, y / 10, s, 3)) : null); tree(cv, 420, 440, 120, s, '#2a4a2a'); return cv; },
    night: s => { const cv = new Canvas(S, S); cv.fill((x, y) => { let c = mix([8, 12, 30], [30, 40, 80], y / S); if (hash(x, y, s) > 0.996) c = [255, 255, 240]; return c; }); sun(cv, 400, 90, 26, '#f0f0d8'); ridge(cv, 400, 60, 100, '#141c18', s); tree(cv, 120, 440, 110, s, '#16301a'); house(cv, 260, 460, 110, 80, s, '#5a4632', '#3a1c12'); return cv; },
    flowers: s => { const cv = new Canvas(S, S); sky(cv, '#4a8ae0', '#c8e4ff', s, 0.6); grass(cv, 230, s); const C = ['#f04040', '#f0e040', '#ffffff', '#c060f0', '#f08ad0']; for (let i = 0; i < 260; i++) { const x = hash(i, 0, s) * S, y = 250 + hash(i, 1, s) ** 0.7 * 262, r = 3 + (y - 230) / 40; cv.shape(sd.circle(x, y, r), () => col(C[i % 5]), {bevel: r * 0.5, bbox: [x - r - 1, y - r - 1, x + r + 1, y + r + 1]}); } return cv; },
    nether: s => { const cv = new Canvas(S, S); cv.fill((x, y) => mix([60, 10, 10], [150, 40, 20], y / S + (fbm(x / 80, y / 80, s, 4) - 0.5) * 0.5)); ridge(cv, 330, 120, 80, '#6a1a1a', s); cv.fill((x, y) => y > 420 ? mix([255, 120, 20], [255, 220, 80], Math.abs(Math.sin(x / 30 + fbm(x / 40, y / 20, s, 3) * 6))) : null); cv.shape(sd.sub(sd.rect(180, 150, 300, 330), sd.rect(205, 175, 275, 330)), M.matte('#1a0a24', s), {bevel: 6}); cv.fill((x, y) => x > 205 && x < 275 && y > 175 && y < 330 ? [150 + 60 * Math.sin(y / 9 + x / 20), 40, 220, 220] : null); return cv; },
    end: s => { const cv = new Canvas(S, S); cv.fill((x, y) => { let c = mix([6, 4, 14], [30, 14, 40], y / S); if (hash(x, y, s) > 0.997) c = [220, 200, 255]; return c; }); cv.fill((x, y) => y > 380 + (fbm(x / 60, 0, s, 3) - 0.5) * 30 ? mul([226, 222, 160], 0.8 + fbm(x / 10, y / 10, s, 3) * 0.3) : null); for (const [x, h] of [[90, 250], [230, 320], [380, 280]]) cv.shape(sd.rect(x - 22, 380 - h, x + 22, 390), M.matte('#1a1024', s), {bevel: 6, shadow: 8}); return cv; },
    deepdark: s => { const cv = new Canvas(S, S); cv.fill((x, y) => mul([10, 24, 34], 0.7 + fbm(x / 30, y / 30, s, 4) * 0.6)); for (let i = 0; i < 70; i++) { const x = hash(i, 3, s) * S, y = hash(i, 4, s) * S; cv.fill((X, Y) => { const d = Math.hypot(X - x, Y - y); return d < 18 ? [60, 230, 240, 220 * (1 - d / 18) ** 2] : null; }, x - 18, y - 18, x + 18, y + 18); } return cv; },
    diamonds: s => { const cv = new Canvas(S, S); cv.fill((x, y) => mul([120, 120, 124], 0.75 + fbm(x / 18, y / 18, s, 4) * 0.5)); for (let i = 0; i < 9; i++) { const cx = 90 + (i % 3) * 165 + (hash(i, 0, s) - 0.5) * 40, cy = 90 + Math.floor(i / 3) * 165, r = 34; cv.shape(sd.poly([[cx, cy - r], [cx + r, cy - r * 0.2], [cx, cy + r], [cx - r, cy - r * 0.2]]), (x, y) => mix([60, 220, 230], [230, 255, 255], Math.max(0, 1 - Math.hypot(x - cx + 10, y - cy + 14) / r)), {bevel: 10, shadow: 6}); } return cv; },
    gold: s => { const cv = new Canvas(S, S); cv.fill((x, y) => mix([40, 26, 14], [70, 46, 22], y / S)); for (let r = 0; r < 4; r++) for (let i = 0; i < 4 - r; i++) { const x = 70 + r * 50 + i * 100, y = 420 - r * 60; cv.shape(sd.poly([[x, y], [x + 90, y], [x + 78, y - 52], [x + 12, y - 52]]), (X, Y) => M.brushed(mix([200, 150, 30], [255, 230, 120], Math.max(0, 1 - (Y - y + 52) / 60)), s)(X, Y), {bevel: 8, shadow: 8}); } return cv; },
    cake: s => { const cv = new Canvas(S, S); cv.fill((x, y) => mix([250, 220, 230], [230, 190, 210], y / S)); cv.shape(sd.rect(90, 280, 422, 440, 20), M.paper([248, 240, 228], s), {bevel: 14, shadow: 10}); cv.shape(sd.rect(90, 280, 422, 320, 20), M.plastic([255, 255, 255], s), {bevel: 10}); for (let i = 0; i < 6; i++) cv.shape(sd.circle(120 + i * 54, 300, 12), () => [220, 40, 50], {bevel: 6}); for (const x of [180, 256, 332]) { cv.shape(sd.rect(x - 7, 210, x + 7, 290, 4), () => [250, 250, 255], {bevel: 4}); cv.fill((X, Y) => { const d = Math.hypot((X - x) * 1.6, Y - 195); return d < 30 ? [255, 200, 80, 255 * Math.max(0, 1 - d / 30)] : null; }, x - 30, 160, x + 30, 230); } cv.shape(sd.rect(60, 440, 452, 460, 10), M.plastic([240, 240, 240], s), {bevel: 6}); return cv; },
    boat: s => { const cv = new Canvas(S, S); sky(cv, '#4a8ae0', '#d0e8ff', s, 0.7); water(cv, 260, s); cv.shape(sd.poly([[130, 330], [390, 330], [350, 390], [170, 390]]), M.wood('#8a5a2a', s), {bevel: 10, shadow: 8}); cv.shape(sd.rect(240, 280, 280, 334, 10), M.plastic('#3a8ac0', s), {bevel: 8}); cv.shape(sd.circle(260, 262, 22), () => [240, 200, 160], {bevel: 8}); return cv; },
    house: s => { const cv = new Canvas(S, S); sky(cv, '#5a9ae8', '#d8ecff', s, 0.6); grass(cv, 360, s); house(cv, 170, 400, 180, 140, s); tree(cv, 90, 400, 160, s); tree(cv, 440, 410, 150, s + 3); return cv; },
    village: s => { const cv = new Canvas(S, S); sky(cv, '#5a9ae8', '#e8f0ff', s, 0.5); cv.fill((x, y) => y > 330 ? mul([200, 180, 130], 0.8 + fbm(x / 20, y / 20, s, 3) * 0.3) : null); house(cv, 40, 360, 140, 100, s); house(cv, 310, 350, 150, 110, s + 1, '#b8987a', '#5a2a1a'); cv.shape(sd.rect(200, 300, 300, 420, 8), M.concrete([150, 150, 150], s), {bevel: 8, shadow: 6}); cv.shape(sd.circle(250, 320, 36), () => [40, 90, 160], {bevel: 6, height: -1}); return cv; },
    music: s => { const cv = new Canvas(S, S); cv.fill((x, y) => mix([170, 90, 220], [240, 140, 200], (x + y) / 1024)); cv.shape(sd.rect(150, 260, 362, 450, 14), M.wood('#6a3a1e', s), {bevel: 12, shadow: 12}); cv.shape(sd.circle(256, 330, 50), () => [20, 20, 22], {bevel: 10, height: -1}); for (const [x, y] of [[110, 140], [380, 110], [420, 230]]) { cv.shape(sd.circle(x, y + 50, 22), () => [255, 255, 255], {bevel: 6, shadow: 4}); cv.shape(sd.rect(x + 16, y - 30, x + 24, y + 50, 3), () => [255, 255, 255], {}); cv.shape(sd.poly([[x + 20, y - 30], [x + 54, y - 10], [x + 54, y + 4], [x + 20, y - 14]]), () => [255, 255, 255], {}); } return cv; },
    mystery: s => { const cv = new Canvas(S, S); cv.fill((x, y) => mix([20, 14, 40], [60, 40, 90], fbm(x / 80, y / 80, s, 4))); text(cv, '?', 256, 256, 260, (x, y) => mix([200, 160, 255], [255, 255, 255], (y - 120) / 300), {weight: 0.2, shadow: 10, bevel: 12}); return cv; },
    gym: s => { const cv = new Canvas(S, S); cv.fill((x, y) => mix([70, 70, 76], [40, 40, 44], y / S)); cv.fill((x, y) => y > 380 ? M.rubber([30, 30, 32], s)(x, y) : null); cv.shape(sd.rect(90, 240, 422, 262, 8), M.chrome([200, 204, 210], s), {bevel: 6, shadow: 6}); for (const x of [100, 140, 372, 412]) cv.shape(sd.rect(x - 16, 170, x + 16, 332, 10), M.rubber([24, 24, 26], s), {bevel: 10, shadow: 6}); return cv; },
    fashion: s => { const cv = new Canvas(S, S); cv.fill((x, y) => mix([240, 228, 230], [210, 196, 200], y / S)); cv.shape(sd.rect(60, 90, 452, 104, 6), M.chrome([200, 200, 205], s), {bevel: 5, shadow: 4}); ['#d04060', '#3a6ad0', '#f0c040', '#2a9a6a'].forEach((c, i) => { const x = 110 + i * 98; cv.shape(sd.seg(x, 104, x, 130, 3), () => [120, 120, 120], {}); cv.shape(sd.poly([[x - 40, 140], [x + 40, 140], [x + 48, 380], [x - 48, 380]]), M.fabric(c, s + i), {bevel: 10, shadow: 8}); }); return cv; },
    creeper: s => { const cv = new Canvas(S, S); sky(cv, '#5a9ae8', '#d8ecff', s, 0.5); grass(cv, 400, s); cv.shape(sd.rect(170, 120, 342, 300, 8), (x, y) => mul([90, 170, 70], 0.7 + fbm(x / 14, y / 14, s, 3) * 0.6), {bevel: 10, shadow: 10}); cv.shape(sd.rect(205, 170, 240, 205), () => [20, 30, 20], {bevel: 4, height: -1}); cv.shape(sd.rect(272, 170, 307, 205), () => [20, 30, 20], {bevel: 4, height: -1}); cv.shape(sd.union(sd.rect(236, 205, 276, 260), sd.rect(220, 230, 292, 285)), () => [20, 30, 20], {bevel: 4, height: -1}); cv.shape(sd.rect(195, 300, 317, 420, 6), (x, y) => mul([90, 170, 70], 0.7 + fbm(x / 14, y / 14, s, 3) * 0.6), {bevel: 8, shadow: 6}); return cv; },
    ad_bread: s => { const cv = new Canvas(S, S); cv.fill((x, y) => mix([252, 240, 220], [240, 220, 190], y / S)); cv.shape(sd.rect(0, 430, S, S), M.paint('#c83030', s), {}); cv.shape((x, y) => Math.hypot((x - 256) / 1.9, (y - 300) * 1.1) - 90, (x, y) => mix([230, 160, 70], [150, 80, 30], Math.max(0, (y - 230) / 150)), {bevel: 30, shadow: 12}); for (let i = 0; i < 4; i++) cv.shape(sd.seg(150 + i * 70, 250, 190 + i * 70, 300, 6), () => [250, 220, 160], {}); return cv; },
    ad_elytra: s => { const cv = new Canvas(S, S); cv.fill((x, y) => mix([120, 140, 200], [220, 220, 240], y / S)); for (const sg of [-1, 1]) cv.shape(sd.poly([[256, 120], [256 + sg * 200, 160], [256 + sg * 170, 420], [256 + sg * 30, 300]]), (x, y) => mix([120, 120, 150], [200, 200, 230], Math.abs(Math.sin((x * sg + y) / 30))), {bevel: 12, shadow: 10}); return cv; },
    ad_pickaxe: s => { const cv = new Canvas(S, S); cv.fill((x, y) => mix([20, 40, 90], [40, 80, 150], y / S)); cv.shape(sd.rect(0, 440, S, S), M.paint('#f0c020', s), {}); cv.shape(sd.seg(170, 400, 340, 170, 14), M.wood('#7a4a20', s), {bevel: 10, shadow: 8}); cv.fill((x, y) => { const d = Math.abs(Math.hypot(x - 230, y - 300) - 190); return d < 24 && x > 230 && y < 230 && y > 60 ? mix([80, 230, 230], [220, 255, 255], 1 - d / 24) : null; }); return cv; },
    ad_potion: s => { const cv = new Canvas(S, S); cv.fill((x, y) => mix([250, 200, 240], [200, 150, 230], y / S)); cv.shape(sd.union(sd.circle(256, 330, 120), sd.rect(226, 130, 286, 240, 10)), (x, y) => [...mix([240, 80, 160], [255, 200, 230], Math.max(0, 1 - Math.hypot(x - 220, y - 290) / 140)), 235], {bevel: 20, shadow: 12}); cv.shape(sd.rect(222, 110, 290, 140, 8), M.wood('#9a6a3a', s), {bevel: 8}); cv.shape((x, y) => Math.hypot(x - 210, y - 290) - 30, () => [255, 255, 255, 120], {}); return cv; },
};

function enceinte() {
    const file = path.join(MOD, 'src/main/resources/assets/minephone/models/block/enceinte_bluetooth.json');
    const img = L.readPng(path.join(SRC, 'block/enceinte_bluetooth.png'));
    const W = 512, H = 2048, cv = new Canvas(W, H);
    const faces = L.modelFaces(file, () => true, 512).map(f => ({...f, r: [f.r[0], f.r[1] * 4, f.r[2], f.r[3] * 4]})).filter(f => f.r[2] <= W + 1);
    const deco = [
        [/grille/, (c, f, cc, s, [x0, y0, x1, y1]) => c.fill((x, y) => ((Math.floor(x / 5) + Math.floor(y / 5)) % 2 ? [20, 22, 26] : [34, 36, 42]), x0, y0, x1, y1)],
        [/woofer|tweeter/, (c, f, cc, s, [x0, y0, x1, y1]) => { const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, r = Math.min(x1 - x0, y1 - y0) / 2; c.shape(sd.circle(cx, cy, r * 0.95), (x, y) => mul([40, 40, 44], 0.7 + 0.5 * Math.hypot(x - cx, y - cy) / r), {bevel: r * 0.2, bbox: [x0, y0, x1, y1]}); c.shape(sd.circle(cx, cy, r * 0.3), M.chrome([160, 164, 170], s), {bevel: r * 0.1, bbox: [x0, y0, x1, y1]}); }],
        [/led_glow|btn_bt/, (c, f, cc, s, [x0, y0, x1, y1]) => c.fill((x, y) => [...mix([60, 160, 255], [220, 240, 255], 0.5 - Math.abs((y - y0) / (y1 - y0) - 0.5)), 255], x0, y0, x1, y1)],
    ];
    const mats = {body: 'paint', grille: 'fabric', foot: 'rubber', handle: 'rubber', strap: 'rubber', top_panel: 'paint', btn: 'paint', woofer: 'paint', tweeter: 'paint', led: 'paint'};
    faces.forEach(f => { for (const [k, m] of Object.entries(mats)) if (f.name.startsWith(k)) f.mat = m; });
    paintFaces(cv, faces, r => L.meanColor(img, [r[0], r[1] / 4, r[2], r[3] / 4], 8), deco, 77);
    save(cv, 'block/enceinte_bluetooth');
}

const fs = require('fs');
const AV_BG = {alex: '#6ab04a', allay: '#5ab0e8', creeper: '#7a9a7a', enderman: '#2a1a3a', golem: '#9a9a8a', herobrine: '#1a1a2a', piglin: '#a05a3a', steve: '#5a8ad0', villageois: '#8a6a4a', warden: '#0a2a34'};
for (const f of fs.readdirSync(path.join(SRC, 'gram'))) {
    const n = f.replace('.png', ''), s = n.length * 53 + n.charCodeAt(0);
    if (P[n]) save(P[n](s), 'gram/' + n);
    else if (n.startsWith('av_')) save(cubeHead(L.readPng(path.join(SRC, 'gram', f)), s, AV_BG[n.slice(3)] || '#5a8ad0'), 'gram/' + n);
    else if (n.endsWith('_selfie')) save(cubeHead(L.readPng(path.join(SRC, 'gram', f)), s, '#7ab0e0'), 'gram/' + n);
    else console.log('photo non dessinée : ' + n);
}
enceinte();
console.log('MinePhone : photos et enceinte dessinées');
