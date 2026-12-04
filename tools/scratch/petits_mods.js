// Textures Réaliste dessinées de zéro (512 px) : Véhicules, Casino, ArchitectureCraft.
// Usage : node tools/scratch/petits_mods.js <dossier "Minecraft Mods">
'use strict';
const path = require('path');
const L = require('./lib');
const {Canvas, sd, M, text, mix, mul, col, hash, fbm, vnoise} = L;
const {D} = require('./faces');
const {star} = require('./economie');

const ROOT = process.argv[2];
const S = 512;
const outOf = (mod, ns) => p => path.join(ROOT, mod, 'src/main/resources/lapapeterie_quality/realistic/assets', ns, 'textures', p + '.png');
const led = (c, s) => (x, y) => mul(col(c), 1 + (Math.floor(y) % 3 === 0 ? -0.15 : 0) + (hash(x, y, s) - 0.5) * 0.05);
const glow = (cv, x0, y0, x1, y1, c, r = 14, k = 0.35) => cv.fill((x, y) => { const d = Math.max(x0 - x, x - x1, y0 - y, y - y1, 0); return d > 0 && d < r ? [...col(c), 255 * k * (1 - d / r) ** 2] : null; }, x0 - r, y0 - r, x1 + r, y1 + r);
const screw = (cv, x, y, r = 7, s = 1) => { cv.shape(sd.circle(x, y, r), M.chrome([190, 194, 200], s), {bevel: r * 0.6, shadow: 2}); cv.shape(sd.seg(x - r * 0.6, y, x + r * 0.6, y, 1.2), () => [60, 62, 66], {bbox: [x - r, y - 2, x + r, y + 2]}); };
const panel = (cv, base, s, m = 10) => { cv.shape(sd.rect(0, 0, S, S), M.paint(base, s), {bevel: m}); };

// ================================================================ Véhicules
function vehicules() {
    const out = outOf('LaPapeterie-Vehicules', 'lapapeterie_vehicules');
    const RED = '#c8222a', s = 11;
    // ---- pompe à essence : face
    {
        const cv = new Canvas(S, S); panel(cv, '#e8e6e2', s);
        cv.shape(sd.rect(0, 0, S, 86), (x, y) => M.paint(mix(col(RED), col('#9a1418'), y / 86), s)(x, y), {bevel: 6});
        text(cv, 'CARBURANTS', 220, 44, 34, [255, 255, 255], {weight: 0.17, shadow: 2});
        cv.shape(sd.circle(460, 44, 26), M.paint('#f5b820', s), {bevel: 6}); cv.shape(sd.circle(460, 44, 13), M.paint('#e07a10', s), {bevel: 4, height: -1});
        // afficheur prix / litres
        cv.shape(sd.rect(30, 110, 300, 300, 10), () => [30, 32, 36], {bevel: 8, height: -1}); cv.inset(sd.rect(30, 110, 300, 300, 10), 10, 0.5);
        [['€', '52.40', '#ff3a2a'], ['L', '27.61', '#ff3a2a'], ['P', '1.899', '#ffb020']].forEach(([l, v, c], i) => {
            const y = 145 + i * 56;
            cv.shape(sd.rect(48, y - 22, 282, y + 22, 3), () => [8, 6, 6], {});
            text(cv, l, 70, y, 26, [200, 200, 200], {weight: 0.15});
            text(cv, v, 196, y, 32, led(c, s), {weight: 0.18}); glow(cv, 120, y - 18, 272, y + 18, c, 6, 0.15);
        });
        // tarifs
        cv.shape(sd.rect(30, 318, 300, 470, 8), () => [24, 26, 30], {bevel: 6, height: -1});
        [['E10', '1.89', '#3ac24a'], ['SP98', '1.96', '#3ac24a'], ['B7', '1.82', '#f2c020']].forEach(([l, v, c], i) => {
            const y = 350 + i * 44;
            cv.shape(sd.rect(42, y - 18, 288, y + 18, 3), M.paint(c, s), {bevel: 3});
            text(cv, l, 100, y, 22, [255, 255, 255], {weight: 0.17}); text(cv, v, 226, y, 24, [255, 255, 255], {weight: 0.18});
        });
        // pistolet dans son étui + tuyau
        cv.shape(sd.rect(340, 120, 470, 300, 12), M.paint('#2a2c30', s), {bevel: 8, height: -1});
        cv.shape(sd.union(sd.rect(372, 140, 432, 250, 12), sd.rect(392, 240, 414, 290, 6)), M.plastic('#25a83a', s), {bevel: 10, shadow: 6});
        cv.shape(sd.rect(384, 160, 420, 200, 5), M.plastic('#1a1c20', s), {bevel: 4, height: -1});
        const hose = (x, y) => { let d = 99; for (let t = 0; t < 1; t += 0.02) { const px = 404 + Math.sin(t * 3.4) * 50 * t - t * 20, py = 290 + t * 200; d = Math.min(d, Math.hypot(x - px, y - py)); } return d - 11; };
        cv.shape(hose, (x, y) => M.rubber([28, 28, 30], s)(x, y), {bevel: 10, shadow: 6, bbox: [320, 280, 480, 512]});
        cv.shade((x, y) => 1 - 0.18 * Math.max(0, (y - 420) / 92) * fbm(x / 30, y / 30, s, 3), 0, 420, S, S);
        cv.save(out('block/pompe_face'));
    }
    {   // côté de la pompe
        const cv = new Canvas(S, S); panel(cv, '#ece9e4', s + 1);
        cv.shape(sd.rect(0, 0, S, 70), M.paint(RED, s), {bevel: 6}); cv.shape(sd.rect(0, S - 50, S, S), M.paint(RED, s), {bevel: 6});
        const drop = (x, y) => { const cx = 256, cy = 270; const d1 = Math.hypot(x - cx, y - cy) - 82; const tip = sd.poly([[cx, cy - 190], [cx - 74, cy - 34], [cx + 74, cy - 34]])(x, y); return Math.min(d1, tip); };
        cv.shape(drop, (x, y) => mix(col('#e0202a'), col('#8a0a10'), (y - 80) / 280), {bevel: 18, shadow: 8});
        cv.shape(sd.circle(222, 270, 20), () => [255, 255, 255, 120], {});
        cv.shape(sd.rect(380, 380, 470, 440, 6), M.paint('#f5c820', s), {bevel: 4}); text(cv, '!', 425, 410, 40, [20, 20, 20], {weight: 0.22});
        cv.save(out('block/pompe_cote'));
    }
    {   // dessus de la pompe : grille d'aération
        const cv = new Canvas(S, S); panel(cv, RED, s + 2);
        cv.shape(sd.rect(60, 60, S - 60, S - 60, 14), M.brushed([200, 204, 210], s), {bevel: 8});
        for (let i = 0; i < 12; i++) cv.shape(sd.rect(96, 100 + i * 26, S - 96, 112 + i * 26, 6), () => [20, 20, 24], {bevel: 6, height: -1});
        for (const [x, y] of [[80, 80], [S - 80, 80], [80, S - 80], [S - 80, S - 80]]) screw(cv, x, y, 9, s);
        cv.save(out('block/pompe_dessus'));
    }
    {   // préfecture : borne
        const cv = new Canvas(S, S); panel(cv, '#1d3a8a', s + 3);
        cv.shape(sd.rect(0, 0, S, 80), M.paint('#0f245e', s), {bevel: 6});
        text(cv, 'PREFECTURE', 256, 40, 34, [255, 255, 255], {weight: 0.17});
        cv.shape(sd.rect(40, 100, 472, 330, 12), () => [24, 26, 30], {bevel: 10, height: -1}); cv.inset(sd.rect(40, 100, 472, 330, 12), 10, 0.5);
        cv.shape(sd.rect(62, 120, 450, 310, 4), (x, y) => M.screen(mix(col('#2a6ad0'), col('#123a8a'), (y - 120) / 190), s)(x, y), {});
        [['DEMARCHES', 0], ['CARTE GRISE', 1], ['PERMIS', 2]].forEach(([t, i]) => { const y = 160 + i * 52; cv.shape(sd.rect(80, y - 20, 432, y + 20, 5), () => i ? [230, 240, 255] : [255, 255, 255], {bevel: 3}); text(cv, t, i === 2 ? 210 : 256, y, 22, [20, 50, 120], {weight: 0.16}); });
        cv.shape(sd.rect(350, 245, 425, 280, 5), M.paint('#2ab04a', s), {bevel: 3}); text(cv, 'OK', 388, 263, 20, [255, 255, 255], {weight: 0.18});
        cv.shade((x, y) => 1 + Math.max(0, 0.14 - Math.abs((x * 0.5 + y - 120) / 300 - 0.25)) * 0.9, 62, 120, 450, 310);
        cv.shape(sd.rect(40, 360, 300, 470, 10), M.brushed([150, 156, 164], s), {bevel: 6});
        cv.shape(sd.rect(70, 396, 270, 408, 6), () => [10, 10, 12], {bevel: 6, height: -1}); cv.shape(sd.rect(70, 430, 270, 442, 6), () => [10, 10, 12], {bevel: 6, height: -1});
        cv.shape(sd.rect(330, 350, 472, 490, 10), M.brushed([150, 156, 164], s), {bevel: 6}); D.keypad(cv, {}, null, s, [340, 360, 462, 480], 3, 4);
        cv.save(out('block/prefecture_face'));
    }
    {   // préfecture : côté (drapeau + document)
        const cv = new Canvas(S, S); panel(cv, '#f2f2ee', s + 4);
        [['#1d3a8a', 0], ['#f8f8f8', 1], ['#d02030', 2]].forEach(([c, i]) => cv.shape(sd.rect(i * S / 3, 0, (i + 1) * S / 3, 64), M.paint(c, s), {bevel: 3}));
        cv.shape(sd.rect(0, S - 60, S, S), M.paint('#1d3a8a', s), {bevel: 6});
        cv.shape(sd.rect(110, 120, 400, 420, 6), M.paper([250, 250, 246], s), {bevel: 4, shadow: 10});
        cv.shape(sd.rect(110, 120, 400, 160, 6), M.paint('#1d3a8a', s), {});
        for (let i = 0; i < 9; i++) cv.shape(sd.rect(140, 190 + i * 24, 370 - (i % 3) * 40, 198 + i * 24, 3), () => [150, 156, 170], {});
        cv.shape(sd.circle(340, 380, 24), () => [190, 40, 60, 180], {}); cv.shape(sd.ring(340, 380, 16, 20), () => [255, 255, 255, 120], {});
        cv.save(out('block/prefecture_cote'));
    }
    {   // radar fixe : face
        const cv = new Canvas(S, S); panel(cv, '#5a5e64', s + 5);
        cv.shape(sd.rect(20, 20, S - 20, S - 20, 14), M.brushed([96, 100, 108], s), {bevel: 10});
        for (const cx of [150, 300]) {
            cv.shape(sd.circle(cx, 200, 92), M.paint('#1a1a1c', s), {bevel: 16, shadow: 8});
            cv.shape(sd.circle(cx, 200, 64), (x, y) => mix(col('#0a1220'), col('#3a5a90'), Math.max(0, 1 - Math.hypot(x - cx + 22, y - 178) / 70) ** 2), {bevel: 10, height: -1});
            cv.shape(sd.circle(cx - 20, 180, 14), () => [255, 255, 255, 170], {});
        }
        D.led('#ff2020')(cv, {}, null, s, [400, 120, 450, 170]);
        cv.shape(sd.rect(80, 330, 432, 470, 10), () => [30, 30, 34], {bevel: 6, height: -1});
        for (let y = 344; y < 460; y += 14) for (let x = 94; x < 420; x += 14) cv.shape(sd.rect(x, y, x + 10, y + 10, 2), M.brushed([220, 222, 226], s), {bevel: 3});
        cv.save(out('block/radar_face'));
    }
    {   // radar : côté
        const cv = new Canvas(S, S); panel(cv, '#8a8e94', s + 6);
        for (let i = 0; i < 4; i++) cv.shape(sd.rect(30 + i * 115, 30, 135 + i * 115, S - 30, 6), M.brushed([150, 154, 160], s, false), {bevel: 6});
        for (let i = 0; i < 8; i++) cv.shape(sd.rect(250, 70 + i * 22, 340, 78 + i * 22, 4), () => [20, 20, 24], {bevel: 4, height: -1});
        cv.fill((x, y) => (Math.floor((x + y) / 28) % 2 ? [240, 190, 20] : [20, 20, 20]), 40, 370, 140, 480);
        cv.shape(sd.rect(360, 380, 470, 430, 4), M.paint('#f4f4f4', s), {bevel: 3}); for (let i = 0; i < 3; i++) cv.shape(sd.rect(374, 390 + i * 12, 440 - i * 15, 395 + i * 12, 2), () => [60, 80, 140], {});
        cv.save(out('block/radar_cote'));
    }
    // ---- objets
    {   // carte grise
        const cv = new Canvas(S, S);
        const card = sd.rect(40, 70, 472, 450, 14);
        cv.shape(card, (x, y) => M.paper(mix([228, 236, 226], [210, 226, 214], (x + y) / 1000), s)(x, y), {bevel: 4, shadow: 10});
        cv.fill((x, y) => card(x, y) < 0 && Math.sin(x * 0.12 + Math.sin(y * 0.05) * 4) > 0.94 ? [120, 170, 140, 60] : null, 40, 70, 472, 450);
        [['#1d3a8a', 0], ['#f8f8f8', 1], ['#d02030', 2]].forEach(([c, i]) => cv.shape(sd.rect(70 + i * 22, 100, 92 + i * 22, 144), M.paint(c, s), {}));
        text(cv, 'CERTIFICAT', 300, 122, 30, [40, 50, 60], {weight: 0.16});
        cv.shape(sd.rect(110, 172, 400, 228, 8), () => [255, 255, 255], {bevel: 4, shadow: 3});
        cv.shape(sd.rect(110, 172, 136, 228, 8), M.paint('#1d3a8a', s), {}); text(cv, 'F', 123, 200, 18, [255, 230, 60], {weight: 0.18});
        text(cv, 'AB-123-CD', 272, 200, 28, [20, 20, 24], {weight: 0.19});
        [['A', 260], ['B', 300], ['C1', 340], ['J', 260], ['F1', 300], ['K', 340]].forEach(([t, y], i) => { const x = i < 3 ? 80 : 280; text(cv, t, x + 12, y, 22, [40, 50, 60], {weight: 0.16}); cv.shape(sd.rect(x + 40, y - 2, x + 160, y + 3, 2), () => [100, 110, 120], {}); });
        cv.shape(sd.ring(390, 395, 30, 36), () => [120, 80, 160, 210], {}); cv.shape(sd.circle(390, 395, 26), () => [120, 80, 160, 60], {});
        cv.save(out('item/carte_grise'));
    }
    {   // outil de liaison : clé à anneau
        const cv = new Canvas(S, S);
        cv.shape(sd.seg(120, 400, 330, 150, 22), (x, y) => M.plastic(mix(col('#f08a10'), col('#c05a08'), (x + y) / 700), s)(x, y), {bevel: 14, shadow: 10});
        for (let i = 0; i < 6; i++) { const t = 0.15 + i * 0.1, x = 120 + (330 - 120) * t, y = 400 + (150 - 400) * t; cv.shape(sd.seg(x - 16, y - 13, x + 16, y + 13, 3), () => [150, 70, 10], {bbox: [x - 25, y - 25, x + 25, y + 25]}); }
        cv.shape(sd.ring(380, 110, 46, 72), M.chrome([200, 204, 212], s), {bevel: 12, shadow: 8});
        cv.shape(sd.seg(312, 172, 340, 145, 18), M.chrome([200, 204, 212], s), {bevel: 8});
        cv.shape(sd.circle(106, 418, 26), M.plastic('#2a9a3a', s), {bevel: 12, shadow: 6});
        cv.save(out('item/outil_liaison'));
    }
    {   // radar mobile sur trépied
        const cv = new Canvas(S, S);
        for (const [x1, y1] of [[120, 490], [256, 500], [392, 490]]) cv.shape(sd.seg(256, 300, x1, y1, 9), M.brushed([40, 42, 46], s, false), {bevel: 6, shadow: 5});
        cv.shape(sd.rect(236, 270, 276, 320, 6), M.brushed([60, 62, 66], s), {bevel: 6});
        cv.shape(sd.rect(80, 110, 432, 280, 22), M.paint('#3a3c40', s), {bevel: 16, shadow: 10});
        cv.shape(sd.circle(170, 195, 66), M.paint('#141416', s), {bevel: 12});
        cv.shape(sd.circle(170, 195, 46), (x, y) => mix(col('#06101e'), col('#4a6aa0'), Math.max(0, 1 - Math.hypot(x - 152, y - 178) / 50) ** 2), {bevel: 8, height: -1});
        cv.shape(sd.circle(156, 180, 10), () => [255, 255, 255, 180], {});
        cv.shape(sd.rect(270, 140, 410, 200, 6), () => [12, 10, 10], {bevel: 5, height: -1}); text(cv, '87', 340, 170, 36, led('#ff3020', s), {weight: 0.2}); glow(cv, 300, 150, 380, 190, '#ff3020', 8, 0.2);
        cv.shape(sd.rect(280, 216, 400, 256, 6), M.paint('#e8e8e8', s), {bevel: 4});
        cv.save(out('item/radar_mobile'));
    }
    {   // totem des prix
        const cv = new Canvas(S, S);
        cv.shape(sd.rect(150, 40, 380, 470, 16), M.paint('#2a2c30', s), {bevel: 12, shadow: 10});
        cv.shape(sd.rect(150, 40, 196, 470, 10), M.paint('#f08a10', s), {bevel: 10});
        cv.shape(sd.rect(206, 60, 366, 110, 8), M.paint('#f4f4f4', s), {bevel: 5});
        for (let i = 0; i < 4; i++) { const y = 150 + i * 72; cv.shape(sd.rect(210, y - 22, 280, y + 22, 8), M.paint(['#d02020', '#d02020', '#d02020', '#2a9a3a'][i], s), {bevel: 5}); cv.shape(sd.rect(292, y - 22, 366, y + 22, 6), () => [10, 10, 10], {bevel: 4, height: -1}); text(cv, ['1.89', '1.96', '1.82', '0.89'][i], 329, y, 22, led('#ffffff', s), {weight: 0.17}); }
        cv.shape(sd.rect(170, 470, 360, 492, 6), M.brushed([90, 92, 96], s), {bevel: 4});
        cv.save(out('item/totem_prix'));
    }
}

// ================================================================ Casino
function casino() {
    const out = outOf('Bready/LaPapeterie-Casino', 'lapapeterie_casino'), s = 21;
    const gold = (cv, w = 26) => { cv.shape(sd.sub(sd.rect(0, 0, S, S), sd.rect(w, w, S - w, S - w, 6)), (x, y) => M.brushed(mix(col('#e8c25a'), col('#a87a20'), Math.abs(Math.sin((x + y) / 90))), s)(x, y), {bevel: 10}); };
    {
        const cv = new Canvas(S, S); cv.shape(sd.rect(0, 0, S, S), M.fabric('#8a1820', s, 1.2), {}); gold(cv);
        cv.inset(sd.rect(26, 26, S - 26, S - 26, 6), 14, 0.45);
        cv.save(out('block/caisse_cote'));
    }
    {
        const cv = new Canvas(S, S); cv.shape(sd.rect(0, 0, S, S), M.fabric('#13703a', s + 1, 1.2), {}); gold(cv);
        cv.inset(sd.rect(26, 26, S - 26, S - 26, 6), 14, 0.45);
        cv.shape(sd.ring(256, 256, 150, 158), () => [240, 220, 150, 160], {});
        cv.save(out('block/caisse_dessus'));
    }
    {
        const cv = new Canvas(S, S); cv.shape(sd.rect(0, 0, S, S), M.fabric('#8a1820', s, 1.2), {}); gold(cv);
        cv.inset(sd.rect(26, 26, S - 26, S - 26, 6), 14, 0.45);
        cv.shape(sd.rect(176, 56, 336, 100, 12), () => [10, 30, 14], {bevel: 6, height: -1}); cv.shape(sd.rect(186, 64, 326, 92, 8), led('#40e070', s), {}); glow(cv, 186, 64, 326, 92, '#40e070', 12, 0.25);
        text(cv, 'CAISSE', 256, 158, 44, (x, y) => M.brushed('#f0d070', s)(x, y), {weight: 0.18, bevel: 3, shadow: 3});
        cv.shape(sd.rect(110, 230, 402, 330, 18), M.brushed('#c8a040', s), {bevel: 10, shadow: 6});
        cv.shape(sd.rect(140, 262, 372, 298, 12), () => [16, 12, 10], {bevel: 10, height: -1});
        cv.shape(sd.rect(170, 380, 342, 450, 10), M.brushed('#c8a040', s), {bevel: 8});
        cv.shape(sd.circle(256, 415, 16), () => [20, 16, 12], {bevel: 6, height: -1});
        cv.save(out('block/caisse_face'));
    }
    // jetons de 512 : bord à inserts, anneau intérieur, valeur
    const CH = {1: ['#f2f2f0', '#2a4ab0'], 5: ['#c8202a', '#ffffff'], 10: ['#2a4ab0', '#ffffff'], 25: ['#2a9a3a', '#ffffff'], 50: ['#e07a10', '#ffffff'], 100: ['#1a1a1c', '#ffffff'], 500: ['#7a2a9a', '#ffd040'], 1000: ['#e8c030', '#1a1a1c']};
    for (const [v, [c, ins]] of Object.entries(CH)) {
        const cv = new Canvas(S, S), cx = 256, cy = 256, R = 236, ss = s + +v;
        cv.shape(sd.circle(cx + 5, cy + 8, R), () => mul(col(c), 0.45), {shadow: 10, shadowK: 0.6});
        cv.shape(sd.circle(cx, cy, R), (x, y) => M.plastic(c, ss, 1.4)(x, y), {bevel: 14});
        for (let i = 0; i < 8; i++) {
            const a = i * Math.PI / 4 + Math.PI / 8, w = 0.17;
            const f = (x, y) => { const r = Math.hypot(x - cx, y - cy), t = Math.atan2(y - cy, x - cx), da = Math.abs(((t - a) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI); return Math.max(da * r - w * r, Math.max(R - 50 - r, r - R + 4)); };
            cv.shape(f, (x, y) => M.plastic(ins, ss + i)(x, y), {bevel: 4, bbox: [cx + Math.cos(a) * (R - 60) - 50, cy + Math.sin(a) * (R - 60) - 50, cx + Math.cos(a) * (R - 60) + 50, cy + Math.sin(a) * (R - 60) + 50]});
        }
        cv.shape(sd.ring(cx, cy, 150, 160), () => mix(col(ins), col(c), 0.2), {bevel: 3});
        for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; cv.shape(sd.circle(cx + Math.cos(a) * 172, cy + Math.sin(a) * 172, 4), () => mix(col(ins), col(c), 0.3), {}); }
        cv.shape(sd.circle(cx, cy, 140), (x, y) => M.plastic(mix(col(c), [255, 255, 255], 0.12), ss + 9, 0.6)(x, y), {bevel: 12, height: -1});
        text(cv, String(v), cx, cy, String(v).length > 3 ? 62 : String(v).length > 2 ? 78 : 104, (x, y) => M.plastic(ins, ss)(x, y), {weight: 0.2, bevel: 6, shadow: 3});
        cv.shade((x, y) => 1 + Math.max(0, 0.2 - Math.abs((x + y) / 512 - 0.7)) * 0.6, 0, 0, S, S);
        cv.save(out('item/jeton_' + v));
    }
}

// ================================================================ ArchitectureCraft
function archi() {
    const out = outOf('Bready/LaPapeterie-ArchitectureCraft', 'architecturecraft'), s = 31;
    {   // établi à scie : métal
        const cv = new Canvas(S, S); cv.shape(sd.rect(0, 0, S, S), M.brushed([214, 216, 220], s), {bevel: 12});
        cv.shape(sd.rect(30, 30, S - 30, S - 30, 8), M.brushed([226, 228, 232], s + 1, false), {bevel: 6});
        for (const [x, y] of [[50, 50], [S - 50, 50], [50, S - 50], [S - 50, S - 50]]) screw(cv, x, y, 10, s);
        cv.shade((x, y) => 1 - 0.08 * Math.max(0, fbm(x / 40, y / 40, s, 4) - 0.55) * 3, 0, 0, S, S);
        cv.save(out('block/sawbench-metal'));
    }
    {   // établi à scie : bois
        const cv = new Canvas(S, S);
        for (let i = 0; i < 4; i++) {
            const y0 = i * 128, c = mix(col('#b8945a'), col('#9a7440'), hash(i, 0, s));
            cv.shape(sd.rect(0, y0, S, y0 + 128, 3), M.wood(c, s + i, true), {bevel: 10});
            for (const x of [40, S - 40]) { cv.shape(sd.circle(x, y0 + 64, 8), () => [60, 50, 40], {bevel: 4, height: -1}); }
        }
        cv.save(out('block/sawbench-wood'));
    }
    {   // ciseau à bois
        const cv = new Canvas(S, S);
        cv.shape(sd.poly([[60, 60], [120, 40], [280, 200], [230, 250]]), (x, y) => M.brushed([200, 204, 210], s)(x, y), {bevel: 10, shadow: 8});
        cv.shape(sd.seg(255, 225, 300, 270, 16), M.brushed([150, 154, 160], s), {bevel: 8});
        cv.shape(sd.seg(310, 280, 440, 410, 36), (x, y) => M.wood('#c06a20', s, false)(x, y), {bevel: 18, shadow: 10});
        cv.save(out('item/chisel'));
    }
    {   // marteau
        const cv = new Canvas(S, S);
        cv.shape(sd.seg(290, 160, 290, 480, 22), (x, y) => M.wood('#c06a20', s + 1, false)(x, y), {bevel: 14, shadow: 10});
        cv.shape(sd.union(sd.rect(120, 60, 400, 150, 18), sd.rect(380, 70, 470, 120, 10)), (x, y) => M.brushed([150, 156, 164], s)(x, y), {bevel: 14, shadow: 10});
        cv.shape(sd.rect(100, 56, 150, 154, 10), M.brushed([170, 176, 184], s), {bevel: 10});
        cv.save(out('item/hammer'));
    }
    {   // grande poulie
        const cv = new Canvas(S, S), cx = 256, cy = 256;
        cv.shape(sd.circle(cx, cy, 220), (x, y) => M.paint('#d0701a', s)(x, y), {bevel: 18, shadow: 12});
        cv.shape(sd.ring(cx, cy, 186, 200), () => [120, 60, 14], {bevel: 6, height: -1});
        for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; cv.shape(sd.circle(cx + Math.cos(a) * 110, cy + Math.sin(a) * 110, 46), () => [30, 18, 8, 0], {}); cv.shape(sd.circle(cx + Math.cos(a) * 110, cy + Math.sin(a) * 110, 46), () => [90, 40, 10], {bevel: 12, height: -1}); }
        cv.shape(sd.circle(cx, cy, 52), M.brushed([170, 174, 180], s), {bevel: 12});
        cv.shape(sd.circle(cx, cy, 20), () => [24, 24, 26], {bevel: 8, height: -1});
        cv.save(out('item/large_pulley'));
    }
    {   // lame de scie circulaire
        const cv = new Canvas(S, S), cx = 256, cy = 256;
        const teeth = (x, y) => { const r = Math.hypot(x - cx, y - cy), t = Math.atan2(y - cy, x - cx), k = ((t / (2 * Math.PI) * 32) % 1 + 1) % 1; return r - (200 + 30 * k); };
        cv.shape(teeth, (x, y) => M.chrome([210, 214, 220], s)(x, y), {bevel: 8, shadow: 10});
        cv.shape(sd.ring(cx, cy, 120, 200), (x, y) => { const a = Math.atan2(y - cy, x - cx); return mul(col([200, 204, 210]), 0.8 + 0.35 * Math.abs(Math.cos(a * 2 + 0.6)) + (vnoise(a * 80, Math.hypot(x - cx, y - cy) / 2, s) - 0.5) * 0.1); }, {});
        for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; cv.shape(sd.seg(cx + Math.cos(a) * 140, cy + Math.sin(a) * 140, cx + Math.cos(a + 0.25) * 180, cy + Math.sin(a + 0.25) * 180, 4), () => [60, 62, 66], {}); }
        cv.shape(sd.circle(cx, cy, 60), M.brushed([150, 156, 164], s), {bevel: 10});
        cv.shape(sd.circle(cx, cy, 24), () => [0, 0, 0, 0], {}); cv.shape(sd.circle(cx, cy, 24), () => [30, 30, 32], {bevel: 8, height: -1});
        cv.save(out('item/sawblade'));
    }
}

vehicules(); casino(); archi();
console.log('Véhicules, Casino, ArchitectureCraft : textures dessinées');
