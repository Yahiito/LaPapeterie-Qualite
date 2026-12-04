// La Papeterie - CinemaTV : textures Réaliste dessinées de zéro (512 px).
// Matières et appareils dessinés un par un ; personnages, bouteilles et icônes repeints zone par zone (leur plan est gardé).
// Usage : node tools/scratch/cinematv.js <dossier LaPapeterie-CinemaTV>
'use strict';
const fs = require('fs');
const path = require('path');
const L = require('./lib');
const {Canvas, sd, M, text, mix, mul, col, hash, fbm, vnoise} = L;
const {D} = require('./faces');
const {repaint} = require('./regions');

const MOD = process.argv[2], S = 512;
const SRC = path.join(MOD, 'src/main/resources/assets/cinematv/textures');
const OUT = path.join(MOD, 'src/main/resources/lapapeterie_quality/realistic/assets/cinematv/textures');
const save = (cv, n) => cv.save(path.join(OUT, n + '.png'));
const full = (cv, fn, bev = 0) => cv.shape(sd.rect(0, 0, cv.w, cv.h), fn, {bevel: bev});
const glow = (cv, cx, cy, r, c, k = 0.5) => cv.fill((x, y) => { const d = Math.hypot(x - cx, y - cy); return d < r ? [...col(c), 255 * k * (1 - d / r) ** 2] : null; }, cx - r, cy - r, cx + r, cy + r);
const screws = (cv, s, m = 28) => { for (const [x, y] of [[m, m], [S - m, m], [m, S - m], [S - m, S - m]]) { cv.shape(sd.circle(x, y, 9), M.chrome([170, 174, 180], s), {bevel: 5, shadow: 2}); } };
const slots = (cv, n, x0, y0, x1, y1) => { const h = (y1 - y0) / n; for (let i = 0; i < n; i++) cv.shape(sd.rect(x0, y0 + i * h + h * 0.25, x1, y0 + i * h + h * 0.75, h * 0.25), () => [8, 8, 10], {bevel: h * 0.25, height: -1}); };
const ledGrid = (cv, n, c, s, on = 1) => { const p = S / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const cx = (i + 0.5) * p, cy = (j + 0.5) * p, cc = typeof c === 'function' ? c(i, j) : c; glow(cv, cx, cy, p * 0.7, cc, 0.35 * on); cv.shape(sd.circle(cx, cy, p * 0.26), (x, y) => mix(col(cc), [255, 255, 255], Math.max(0, 1 - Math.hypot(x - cx + p * 0.08, y - cy + p * 0.08) / (p * 0.26)) * 0.7 * on), {bevel: p * 0.1}); } };

const R = {
    bottle_blue: s => glassBottle('#1a3a9a', s), bottle_brown: s => glassBottle('#6a3a12', s), bottle_clear: s => glassBottle('#c8dce0', s), bottle_green: s => glassBottle('#1a6a2a', s),
    cabinet: s => { const cv = new Canvas(S, S); full(cv, M.paint('#1c1c1e', s)); cv.shape(sd.rect(24, 24, S - 24, S - 24, 8), M.paint('#232326', s + 1), {bevel: 10}); cv.shape(sd.rect(230, 60, 282, 200, 8), M.chrome([190, 190, 196], s), {bevel: 6, shadow: 4}); return cv; },
    cannon_band: s => { const cv = new Canvas(S, S); full(cv, M.brushed([150, 154, 160], s)); for (const y of [60, 400]) cv.shape(sd.rect(0, y, S, y + 60), M.paint('#2a2a2c', s), {bevel: 8}); return cv; },
    champagne_glass: s => { const cv = new Canvas(S, S); full(cv, M.glass([220, 230, 230], s, 140)); cv.shape(sd.rect(0, 300, S, S), (x, y) => { const b = hash(x >> 3, y >> 3, s) > 0.985 ? 1.3 : 1; return [...mul(mix(col('#f2d870'), col('#d8b040'), (y - 300) / 212), b), 210]; }, {}); cv.shape(sd.rect(0, 290, S, 310), () => [255, 250, 220, 180], {}); return cv; },
    chrome: s => { const cv = new Canvas(S, S); full(cv, M.chrome([200, 204, 210], s)); return cv; },
    counter_front: s => { const cv = new Canvas(S, S); full(cv, M.leather('#1a1a1c', s)); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const cx = 64 + x * 128 + (y % 2) * 0, cy = 64 + y * 128; cv.shade((X, Y) => { const d = Math.hypot(X - cx, Y - cy); return d < 64 ? 1 + 0.25 * Math.cos(d / 64 * Math.PI / 2) - 0.1 : 1; }, cx - 64, cy - 64, cx + 64, cy + 64); cv.shape(sd.circle(cx, cy, 8), M.chrome([200, 180, 120], s), {bevel: 4, shadow: 2}); } return cv; },
    derby_dome: s => { const cv = new Canvas(S, S); full(cv, M.paint('#0c0c0e', s)); const C = ['#ff2a2a', '#2aff4a', '#2a6aff', '#ffe02a', '#ff2aff', '#ffffff']; ledGrid(cv, 4, (i, j) => C[(i + j * 3) % 6], s); return cv; },
    device_body: s => { const cv = new Canvas(S, S); full(cv, M.plastic('#1e1e20', s, 1.4)); screws(cv, s); return cv; },
    device_metal: s => { const cv = new Canvas(S, S); full(cv, M.brushed([70, 72, 76], s)); return cv; },
    display: s => { const cv = new Canvas(S, S); full(cv, M.plastic('#141416', s)); cv.shape(sd.rect(40, 60, 472, 300, 8), (x, y) => M.screen(mix(col('#1a4ab0'), col('#0a1a50'), (y - 60) / 240), s)(x, y), {bevel: 6, height: -1}); cv.shape(sd.rect(70, 90, 250, 140, 6), () => [120, 190, 255], {}); for (let i = 0; i < 3; i++) cv.shape(sd.rect(70, 170 + i * 36, 420 - i * 60, 186 + i * 36, 4), () => [80, 140, 220], {}); return cv; },
    dj_top: s => { const cv = new Canvas(S, S); full(cv, M.brushed([40, 42, 46], s)); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { const x = 90 + i * 60, y = 70 + j * 60; cv.shape(sd.circle(x, y, 20), M.plastic('#2a2a2c', s), {bevel: 8, shadow: 4}); cv.shape(sd.seg(x, y, x + 10, y - 14, 3), () => [240, 240, 240], {}); } for (let i = 0; i < 4; i++) { const x = 300 + i * 50; cv.shape(sd.rect(x - 4, 60, x + 4, 300, 4), () => [10, 10, 12], {bevel: 4, height: -1}); cv.shape(sd.rect(x - 16, 140 + i * 30, x + 16, 160 + i * 30, 4), M.plastic('#d8d8d8', s), {bevel: 5, shadow: 3}); } for (let i = 0; i < 8; i++) { const c = ['#30e060', '#30e060', '#30e060', '#30e060', '#f0d030', '#f0d030', '#f04020', '#f04020'][i]; cv.shape(sd.rect(60 + i * 26, 380, 80 + i * 26, 400, 3), () => col(c), {}); glow(cv, 70 + i * 26, 390, 20, c, 0.3); } cv.shape(sd.circle(400, 420, 60), M.brushed([150, 154, 160], s), {bevel: 10, shadow: 6}); return cv; },
    duct: s => { const cv = new Canvas(S, S); full(cv, (x, y) => mul(M.brushed([200, 204, 210], s)(x, y), 0.75 + 0.35 * Math.sin((x + y) / 18))); return cv; },
    felt_black: s => { const cv = new Canvas(S, S); full(cv, M.fabric('#1a1a1c', s, 0.6)); return cv; },
    fixture_body: s => { const cv = new Canvas(S, S); full(cv, M.paint('#1c1c1e', s), 10); cv.shape(sd.rect(30, 30, S - 30, S - 30, 8), M.paint('#222226', s + 1), {bevel: 6, height: -1}); screws(cv, s, 20); return cv; },
    fixture_lens: s => { const cv = new Canvas(S, S), c = 256; full(cv, M.paint('#111', s)); cv.shape(sd.circle(c, c, 230), M.brushed([50, 52, 56], s), {bevel: 14}); cv.shape(sd.circle(c, c, 196), (x, y) => { const t = Math.max(0, 1 - Math.hypot(x - c + 60, y - c + 60) / 260); return [10 + 110 * t * t, 14 + 146 * t * t, 30 + 190 * t * t]; }, {bevel: 10, height: -1}); for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const x = c + i * 34 + (j & 1) * 17, y = c + j * 30; if (Math.hypot(x - c, y - c) < 180) cv.shape(sd.circle(x, y, 13), () => [255, 255, 255, 40], {}); } cv.shape(sd.circle(c - 70, c - 70, 26), () => [255, 255, 255, 160], {}); return cv; },
    fixture_metal: s => { const cv = new Canvas(S, S); full(cv, M.brushed([120, 124, 130], s)); return cv; },
    fixture_vent: s => { const cv = new Canvas(S, S); full(cv, M.paint('#1c1c1e', s)); slots(cv, 9, 40, 40, S - 40, S - 40); return cv; },
    fx_body: s => { const cv = new Canvas(S, S); full(cv, M.plastic('#1c1c1e', s)); cv.fill((x, y) => (Math.floor((x + y) / 36) % 2 ? [240, 190, 20] : [20, 20, 20]), 0, 430, S, S); return cv; },
    fx_nozzle: s => { const cv = new Canvas(S, S), c = 256; full(cv, M.paint('#2a2a2c', s)); const oct = []; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; oct.push([c + Math.cos(a) * 220, c + Math.sin(a) * 220]); } cv.shape(sd.poly(oct), M.brushed([150, 154, 160], s), {bevel: 16, shadow: 8}); cv.shape(sd.circle(c, c, 120), () => [14, 14, 16], {bevel: 14, height: -1}); cv.shape(sd.circle(c, c, 40), M.paint('#e06a10', s), {bevel: 10}); return cv; },
    gold_foil: s => { const cv = new Canvas(S, S); full(cv, (x, y) => { const n = fbm(x / 26, y / 26, s, 4), f = Math.abs(n - 0.5) < 0.03 ? 0.7 : 1; return mul(mix(col('#b08020'), col('#ffe080'), Math.pow(Math.abs(Math.sin(n * 18)), 0.6)), f); }); return cv; },
    ice: s => { const cv = new Canvas(S, S); full(cv, (x, y) => { const w = vnoise(x / 60, y / 60, s); return [...mix([170, 210, 230], [245, 252, 255], Math.abs(Math.sin(w * 9 + fbm(x / 30, y / 30, s, 3) * 6))), 225]; }); return cv; },
    keyboard: s => { const cv = new Canvas(S, S); full(cv, M.plastic('#1a1a1c', s)); for (let r = 0; r < 6; r++) for (let k = 0; k < 10; k++) cv.shape(sd.rect(20 + k * 48 + (r % 2) * 12, 30 + r * 78, 60 + k * 48 + (r % 2) * 12, 92 + r * 78, 6), M.plastic('#2c2c30', s + k), {bevel: 6, shadow: 3}); return cv; },
    label_vodka: s => label('VODKA', '#f4f4f0', '#1a3a9a', s), label_whisky: s => label('WHISKY', '#e8d8a8', '#5a2a10', s),
    leather_black: s => { const cv = new Canvas(S, S); full(cv, M.leather('#1e1e20', s)); return cv; },
    leather_red: s => { const cv = new Canvas(S, S); full(cv, M.leather('#8a1820', s)); return cv; },
    led_floor: s => { const cv = new Canvas(S, S); full(cv, M.paint('#0a0a0c', s)); const C = ['#ff3a8a', '#3a8aff', '#ffe03a', '#3aff8a']; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const c = C[(i * 3 + j) % 4], x = i * 128, y = j * 128; cv.shape(sd.rect(x + 6, y + 6, x + 122, y + 122, 6), (X, Y) => [...mix(col(c), [255, 255, 255], Math.max(0, 1 - Math.hypot(X - x - 64, Y - y - 64) / 80) * 0.6), 255], {bevel: 6}); } return cv; },
    lens: s => { const cv = new Canvas(S, S); full(cv, M.paint('#141416', s)); ledGrid(cv, 4, '#e8e8ff', s, 0.6); return cv; },
    liquid_amber: s => liquid('#c87a18', s), liquid_blue: s => liquid('#1a8ae0', s),
    metal_grille: s => { const cv = new Canvas(S, S); full(cv, M.paint('#141416', s)); for (let i = -S; i < S; i += 40) cv.shape(sd.seg(i, S, i + S, 0, 7), M.brushed([90, 94, 100], s), {bevel: 5, shadow: 3}); return cv; },
    mic_body: s => { const cv = new Canvas(S, S); full(cv, (x, y) => mul(M.matte('#1c1c1e', s)(x, y), 0.85 + 0.3 * Math.sin(x / S * Math.PI))); return cv; },
    mic_grille: s => { const cv = new Canvas(S, S); full(cv, (x, y) => { const m = (Math.abs(((x + y) % 14) - 7) < 1.6 || Math.abs(((x - y + 1024) % 14) - 7) < 1.6); return m ? M.chrome([200, 204, 210], s)(x, y) : [30, 30, 32]; }); cv.shade((x, y) => 0.8 + 0.35 * Math.sin(x / S * Math.PI)); return cv; },
    mirror: s => { const cv = new Canvas(S, S); full(cv, M.chrome([220, 224, 230], s)); return cv; },
    mirror_glass: s => { const cv = new Canvas(S, S); full(cv, () => [20, 20, 24]); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const x = i * 64, y = j * 64, b = 0.6 + hash(i, j, s) * 0.6; cv.shape(sd.rect(x + 3, y + 3, x + 61, y + 61, 2), (X, Y) => mul(mix([150, 160, 180], [250, 250, 255], hash(i, j, s + 1)), b), {bevel: 4}); } return cv; },
    monitor_screen: s => { const cv = new Canvas(S, S); full(cv, (x, y) => mix(mix(col('#1a3a8a'), col('#8a3ab0'), x / S), col('#f07a50'), Math.max(0, y / S - 0.55)).map(v => v * (1 + (fbm(x / 90, y / 90, s, 3) - 0.5) * 0.4))); ['#f6a020', '#30b0f0', '#50c050', '#a050e0', '#f05050', '#f0f0f0'].forEach((c, i) => cv.shape(sd.rect(60 + (i % 3) * 140, 80 + Math.floor(i / 3) * 140, 160 + (i % 3) * 140, 180 + Math.floor(i / 3) * 140, 22), M.plastic(c, s), {bevel: 8, shadow: 6})); return cv; },
    neon_tube: s => { const cv = new Canvas(S, S); full(cv, (x, y) => mix([255, 240, 250], [255, 120, 220], Math.abs(y - 256) / 256)); return cv; },
    pc_screen: s => { const cv = new Canvas(S, S); full(cv, M.screen('#101820', s)); for (let i = 0; i < 14; i++) cv.shape(sd.rect(30, 30 + i * 32, 30 + 80 + hash(i, 0, s) * 360, 44 + i * 32, 3), () => (i % 4 ? [80, 220, 120] : [230, 200, 80]), {}); return cv; },
    polished_concrete: s => { const cv = new Canvas(S, S); full(cv, (x, y) => mul(M.concrete([150, 150, 148], s)(x, y), 1 + Math.max(0, 0.2 - Math.abs((x + y) / 1024 - 0.5)) * 0.8)); return cv; },
    porcelain: s => { const cv = new Canvas(S, S); full(cv, (x, y) => mul([244, 244, 242], 1 + Math.max(0, 0.2 - Math.abs((x * 0.5 + y) / 768 - 0.4)) * 0.4 + (fbm(x / 80, y / 80, s, 2) - 0.5) * 0.03)); return cv; },
    scanner_off: s => scanner(false, s), scanner_on: s => scanner(true, s),
    smoke_body: s => { const cv = new Canvas(S, S); full(cv, M.paint('#3a3a3e', s), 10); slots(cv, 7, 60, 80, S - 60, S - 80); return cv; },
    speaker_front: s => { const cv = new Canvas(S, S), c = 256; full(cv, M.fabric('#141416', s, 0.6)); cv.shape(sd.circle(c, 300, 170), M.rubber([30, 30, 32], s), {bevel: 20}); cv.shape(sd.circle(c, 300, 140), (x, y) => mul(M.paint('#1a1a1c', s)(x, y), 0.8 + 0.4 * Math.hypot(x - c, y - 300) / 140), {bevel: 10, height: -1}); cv.shape(sd.circle(c, 300, 44), M.matte('#222', s), {bevel: 14}); cv.shape(sd.circle(c, 90, 50), M.brushed([90, 92, 96], s), {bevel: 10}); cv.shape(sd.circle(c, 90, 30), () => [20, 20, 22], {bevel: 8, height: -1}); return cv; },
    speaker_side: s => { const cv = new Canvas(S, S); full(cv, M.wood('#2a2422', s), 8); return cv; },
    strobe_face: s => { const cv = new Canvas(S, S); full(cv, M.paint('#141416', s)); for (let j = 0; j < 4; j++) cv.shape(sd.rect(30, 30 + j * 120, S - 30, 120 + j * 120, 40), (x, y) => [...mix([235, 240, 255], [255, 255, 255], Math.max(0, 1 - Math.abs(y - 75 - j * 120) / 45)), 255], {bevel: 12}); return cv; },
    strobe_tube: s => { const cv = new Canvas(S, S); full(cv, (x, y) => mix([200, 210, 230], [255, 255, 255], Math.pow(Math.sin(y / S * Math.PI), 3))); return cv; },
    ticket_body: s => { const cv = new Canvas(S, S); full(cv, M.paint('#b81a22', s), 10); return cv; },
    ticket_front: s => { const cv = new Canvas(S, S); full(cv, M.paint('#b81a22', s), 10); cv.shape(sd.rect(170, 80, 460, 260, 12), () => [20, 20, 24], {bevel: 8, height: -1}); cv.shape(sd.rect(190, 100, 440, 240, 4), M.screen('#1a3a80', s), {}); text(cv, 'TICKET', 315, 140, 30, [220, 240, 255], {weight: 0.16}); cv.shape(sd.rect(210, 180, 420, 196, 4), () => [120, 180, 240], {}); cv.shape(sd.rect(170, 330, 460, 352, 10), () => [10, 10, 10], {bevel: 8, height: -1}); cv.shape(sd.rect(380, 400, 450, 470, 8), M.brushed([200, 170, 60], s), {bevel: 6}); return cv; },
    truss_alu: s => { const cv = new Canvas(S, S); full(cv, (x, y) => mul(M.brushed([200, 204, 210], s, false)(x, y), 0.7 + 0.45 * Math.pow(Math.sin((x % 128) / 128 * Math.PI), 0.7))); return cv; },
    uv_led: s => { const cv = new Canvas(S, S); full(cv, M.paint('#141416', s)); ledGrid(cv, 6, '#a040ff', s); return cv; },
    velvet_purple: s => velvet('#5a1a7a', s), velvet_red: s => velvet('#8a101a', s),
    vent: s => { const cv = new Canvas(S, S); full(cv, M.paint('#1e1e20', s)); slots(cv, 8, 50, 50, S - 50, S - 50); return cv; },
    wine_end: s => { const cv = new Canvas(S, S), c = 256; full(cv, M.wood('#7a4a20', s)); cv.shape(sd.circle(c, c, 160), (x, y) => [...mix([20, 60, 30], [60, 130, 70], Math.max(0, 1 - Math.hypot(x - c + 50, y - c + 50) / 160)), 255], {bevel: 14, shadow: 8}); cv.shape(sd.circle(c, c, 60), () => [10, 30, 14], {bevel: 10, height: -1}); return cv; },
    wood_dark: s => { const cv = new Canvas(S, S); full(cv, M.wood('#3a2416', s)); return cv; },
    wood_slat_dark: s => slats('#4a2e1a', s), wood_slat_light: s => slats('#b8864e', s),
};
function glassBottle(c, s) { const cv = new Canvas(S, S); full(cv, (x, y) => { const t = Math.sin(x / S * Math.PI); return [...mul(col(c), 0.55 + 0.6 * t + (Math.abs(x - 150) < 18 ? 0.6 : 0)), 225]; }); return cv; }
function liquid(c, s) { const cv = new Canvas(S, S); full(cv, (x, y) => [...mul(col(c), 0.85 + 0.3 * Math.sin(x / S * Math.PI) + (hash(x >> 2, y >> 2, s) > 0.99 ? 0.4 : 0)), 215]); return cv; }
function velvet(c, s) { const cv = new Canvas(S, S); full(cv, (x, y) => mul(M.fabric(c, s, 0.5)(x, y), 0.8 + 0.4 * fbm(x / 70, y / 140, s + 3, 3))); return cv; }
function slats(c, s) { const cv = new Canvas(S, S); for (let i = 0; i < 8; i++) cv.shape(sd.rect(i * 64 + 3, 0, i * 64 + 61, S, 3), M.wood(mul(col(c), 0.9 + hash(i, 0, s) * 0.2), s + i, false), {bevel: 8}); return cv; }
function label(t, bg, fg, s) { const cv = new Canvas(S, S); full(cv, M.paper(bg, s)); cv.shape(sd.rect(30, 30, S - 30, S - 30, 10), () => [...col(fg), 0], {}); cv.shape(sd.sub(sd.rect(30, 30, S - 30, S - 30, 14), sd.rect(42, 42, S - 42, S - 42, 10)), () => col(fg), {}); text(cv, t, 256, 230, 70, fg, {weight: 0.18}); cv.shape(sd.rect(120, 320, 392, 330), () => col(fg), {}); text(cv, 'PREMIUM', 256, 380, 32, fg, {weight: 0.14}); return cv; }
function scanner(on, s) { const cv = new Canvas(S, S); full(cv, M.plastic('#1c1c1e', s), 10); cv.shape(sd.rect(90, 110, 422, 290, 14), () => [10, 10, 12], {bevel: 10, height: -1}); cv.shape(sd.rect(110, 130, 402, 270, 6), (x, y) => on ? mix([20, 120, 50], [80, 230, 120], Math.max(0, 1 - Math.abs(y - 200) / 70)) : [24, 26, 28], {}); if (on) cv.shade((x, y) => (Math.floor(y) % 6 < 2 ? 0.85 : 1), 110, 130, 402, 270); cv.shape(sd.rect(180, 360, 332, 400, 10), M.plastic(on ? '#30e060' : '#c02020', s), {bevel: 8}); if (on) glow(cv, 256, 380, 120, '#30e060', 0.25); return cv; }

// étiquette des bouteilles : zone claire repérée dans le plan, texte redessiné net
const LABELS = {biere: ['BIERE'], champagne: ['CHAMP'], cola: ['COLA'], grenadine: ['SIROP', 'GRENADINE'], jus_orange: ['JUS', 'ORANGE'], jus_pomme: ['JUS', 'POMME'], limonade: ['LIMONADE'], pastis: ['PASTIS'], rhum: ['RHUM'], soda_orange: ['ORANGE'], vodka: ['VODKA'], whisky: ['WHISKY', 'N.7']};
function bottleLabel(cv, img, name) {
    const t = LABELS[name]; if (!t) return;
    // rectangle des pixels clairs de la moitié gauche
    let x0 = 99, y0 = 99, x1 = -1, y1 = -1, ink = [0, 0, 0], n = 0;
    for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w / 2; x++) { const o = (y * img.w + x) * 4, l = 0.3 * img.px[o] + 0.59 * img.px[o + 1] + 0.11 * img.px[o + 2]; if (img.px[o + 3] > 128 && l > 175) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } }
    if (x1 < 0 || x1 - x0 < 6) return;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const o = (y * img.w + x) * 4, l = 0.3 * img.px[o] + 0.59 * img.px[o + 1] + 0.11 * img.px[o + 2]; if (l < 150 && img.px[o + 3] > 128) { ink[0] += img.px[o]; ink[1] += img.px[o + 1]; ink[2] += img.px[o + 2]; n++; } }
    ink = n ? ink.map(v => v / n) : [40, 40, 40];
    let bg = [0, 0, 0]; { const o = (y0 * img.w + x0) * 4; bg = [img.px[o], img.px[o + 1], img.px[o + 2]]; }
    const X0 = x0 * 8, Y0 = y0 * 8, X1 = (x1 + 1) * 8, Y1 = (y1 + 1) * 8, w = X1 - X0, h = Y1 - Y0;
    cv.shape(sd.rect(X0 + 4, Y0 + h * 0.12, X1 - 4, Y1 - h * 0.12, 6), M.paper(bg, 3), {bevel: 3});
    const size = Math.min(h * 0.6 / t.length, (w * 0.86) / (Math.max(...t.map(s => s.length)) * 0.97));
    t.forEach((s, i) => text(cv, s, X0 + w / 2, Y0 + h / 2 + (i - (t.length - 1) / 2) * size * 1.35, size, ink, {weight: 0.17}));
}

const only = process.argv[3];
for (const [n, f] of Object.entries(R)) if (!only || n === only) save(f(n.length * 37 + n.charCodeAt(0)), 'block/' + n);
if (!only) {
    // personnages, bouteilles, verres et icônes : plan gardé, repeints zone par zone
    const walk = (d, fn) => { for (const e of fs.readdirSync(d, {withFileTypes: true})) { const p = path.join(d, e.name); e.isDirectory() ? walk(p, fn) : fn(p); } };
    for (const dir of ['entity', 'item']) walk(path.join(SRC, dir), f => {
        if (!f.endsWith('.png')) return;
        const rel = path.relative(SRC, f).split(path.sep).join('/').replace('.png', '');
        const img = L.readPng(f), cv = repaint(img, 8, rel, rel.length * 7, {tol: 12, minArea: 1, bevel: 4, sharp: true});
        const m = rel.match(/drink[/]bottle_(.+?)(_empty)?$/);
        if (m) bottleLabel(cv, img, m[1]);
        save(cv, rel);
    });
}
console.log('CinemaTV : textures dessinées');
