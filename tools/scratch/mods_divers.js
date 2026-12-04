// Textures Réaliste dessinées de zéro (512 px) : MTR, MinePhone, Electricity.
// Usage : node tools/scratch/mods_divers.js <dossier "Minecraft Mods">
'use strict';
const fs = require('fs');
const path = require('path');
const L = require('./lib');
const {Canvas, sd, M, text, mix, mul, col, hash, fbm, vnoise} = L;
const {D} = require('./faces');
const {repaint} = require('./regions');

const ROOT = process.argv[2];
const S = 512;
const outOf = (mod, ns) => p => path.join(ROOT, mod, 'src/main/resources/lapapeterie_quality/realistic/assets', ns, 'textures', p + '.png');
const srcOf = (mod, ns) => p => path.join(ROOT, mod, 'src/main/resources/assets', ns, 'textures', p + '.png');
const led = (c, s) => (x, y) => mul(col(c), 1 + (Math.floor(y) % 3 === 0 ? -0.15 : 0) + (hash(x, y, s) - 0.5) * 0.05);
const glow = (cv, x0, y0, x1, y1, c, r = 14, k = 0.35) => cv.fill((x, y) => { const d = Math.max(x0 - x, x - x1, y0 - y, y - y1, 0); return d > 0 && d < r ? [...col(c), 255 * k * (1 - d / r) ** 2] : null; }, x0 - r, y0 - r, x1 + r, y1 + r);
const screw = (cv, x, y, r = 7, s = 1) => { cv.shape(sd.circle(x, y, r), M.chrome([190, 194, 200], s), {bevel: r * 0.6, shadow: 2}); cv.shape(sd.seg(x - r * 0.6, y, x + r * 0.6, y, 1.2), () => [60, 62, 66], {bbox: [x - r, y - 2, x + r, y + 2]}); };
const full = (cv, fn, bev = 8) => cv.shape(sd.rect(0, 0, cv.w, cv.h), fn, {bevel: bev});
const grime = (cv, s, k = 0.12) => cv.shade((x, y) => 1 - k * Math.max(0, fbm(x / 50, y / 50, s, 4) - 0.5) * 2 - k * 0.6 * Math.max(0, y / cv.h - 0.75) * 4 * fbm(x / 15, y / 15, s + 1, 2));

// ================================================================ MTR
function mtr() {
    const out = outOf('LaPapeterie-MTR', 'lapapeterie_mtr'), s = 41;
    const save = (cv, n) => cv.save(out('block/' + n));
    {   // béton du quai
        const cv = new Canvas(S, S); full(cv, M.concrete([176, 174, 168], s), 0);
        cv.shade((x, y) => (Math.abs(x % 256 - 0.5) < 2 || Math.abs(y % 256 - 0.5) < 2) ? 0.75 : 1);
        grime(cv, s, 0.1); save(cv, 'quai_beton');
    }
    {   // bordure : dessus avec ligne blanche, côté
        const cv = new Canvas(S, S); full(cv, M.concrete([178, 176, 170], s + 1), 0);
        cv.shape(sd.rect(0, 0, S, 120), M.concrete([236, 236, 232], s + 2), {bevel: 4});
        cv.shape(sd.rect(0, 120, S, 140), M.concrete([210, 186, 60], s + 3), {});
        for (let x = 16; x < S; x += 32) for (let y = 156; y < 260; y += 32) cv.shape(sd.circle(x + ((y / 32) % 2) * 16, y, 7), M.concrete([214, 190, 70], s), {bevel: 4, shadow: 2});
        grime(cv, s + 1, 0.1); save(cv, 'quai_bordure_top');
        const c2 = new Canvas(S, S); full(c2, M.concrete([170, 168, 162], s + 4), 0);
        c2.shape(sd.rect(0, 0, S, 60), M.concrete([236, 236, 232], s + 5), {bevel: 4});
        c2.shade((x, y) => 1 - Math.max(0, (y - 380) / 132) * 0.3 * fbm(x / 20, y / 40, s, 3)); save(c2, 'quai_bordure_side');
    }
    {   // bande d'éveil de vigilance (plots)
        const cv = new Canvas(S, S); full(cv, M.concrete([214, 212, 206], s + 6), 0);
        for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const cx = 64 + x * 128, cy = 64 + y * 128; cv.shape(sd.circle(cx, cy, 40), (X, Y) => M.plastic([246, 246, 240], s)(X, Y), {bevel: 16, shadow: 6}); }
        grime(cv, s + 6, 0.12); save(cv, 'bande_eveil');
    }
    {   // bois du banc
        const cv = new Canvas(S, S);
        for (let i = 0; i < 4; i++) cv.shape(sd.rect(0, i * 128 + 4, S, i * 128 + 124, 6), M.wood(mix(col('#a0703c'), col('#7c5028'), hash(i, 1, s)), s + i, true), {bevel: 12, shadow: 4});
        save(cv, 'bois_banc');
    }
    for (const [n, c] of [['metal_fonce', [58, 60, 64]], ['metal_gris', [150, 154, 160]]]) { const cv = new Canvas(S, S); full(cv, M.brushed(c, s + n.length), 6); grime(cv, s, 0.06); save(cv, n); }
    {   // composteur : face jaune avec fente, voyants
        const cv = new Canvas(S, S); full(cv, M.paint('#f2c418', s), 10);
        cv.shape(sd.rect(120, 70, 392, 130, 12), M.paint('#1a1a1c', s), {bevel: 8, height: -1});
        cv.shape(sd.rect(150, 92, 362, 108, 8), () => [4, 4, 6], {bevel: 8, height: -1});
        text(cv, 'COMPOSTEZ', 256, 180, 30, [30, 30, 34], {weight: 0.17});
        D.led('#30e060')(cv, {}, null, s, [206, 230, 306, 330]);
        cv.shape(sd.rect(120, 380, 392, 440, 12), M.paint('#1a1a1c', s), {bevel: 8, height: -1});
        cv.shape(sd.rect(140, 396, 372, 424, 6), led('#ff9a20', s), {}); text(cv, 'BON VOYAGE', 256, 410, 16, [30, 10, 0], {weight: 0.16});
        grime(cv, s, 0.08); save(cv, 'composteur_face');
        const c2 = new Canvas(S, S); full(c2, M.paint('#eebc14', s + 1), 10); c2.shape(sd.rect(40, 40, S - 40, S - 40, 20), M.paint('#f4c820', s + 2), {bevel: 10}); grime(c2, s + 1, 0.08); save(c2, 'composteur_side');
    }
    {   // détecteur de train
        const cv = new Canvas(S, S); full(cv, M.brushed([130, 134, 140], s), 8);
        cv.shape(sd.rect(180, 180, 332, 332, 14), M.paint('#2a2a2c', s), {bevel: 10, height: -1});
        cv.shape(sd.rect(206, 206, 306, 306, 10), M.plastic('#d81818', s), {bevel: 14, shadow: 4});
        for (const [x, y] of [[40, 40], [S - 40, 40], [40, S - 40], [S - 40, S - 40]]) screw(cv, x, y, 10, s);
        save(cv, 'detecteur_side');
        const c2 = new Canvas(S, S); full(c2, M.paint('#3a3c40', s + 1), 8);
        for (let i = 0; i < 3; i++) c2.shape(sd.rect(40, 90 + i * 130, S - 40, 150 + i * 130, 8), M.paint('#f0c020', s + i), {bevel: 6});
        grime(c2, s, 0.1); save(c2, 'detecteur_top');
    }
    {   // écran des départs
        const cv = new Canvas(S, S); full(cv, M.paint('#1c1e22', s), 8);
        cv.shape(sd.rect(24, 24, S - 24, S - 24, 6), () => [6, 8, 14], {bevel: 6, height: -1});
        cv.shape(sd.rect(24, 24, S - 24, 84, 6), () => [20, 40, 110], {}); text(cv, 'DEPARTS', 150, 54, 28, [255, 255, 255], {weight: 0.17}); text(cv, '12:42', 420, 54, 26, led('#ffcc30', s), {weight: 0.17});
        [['12:45', 'LYON', '2'], ['12:52', 'MARSEILLE', '5'], ['13:05', 'LILLE', '1'], ['13:18', 'NANTES', '3'], ['13:30', 'BORDEAUX', '4']].forEach(([h, d, v], i) => {
            const y = 120 + i * 76;
            if (i % 2) cv.shape(sd.rect(30, y - 34, S - 30, y + 34), () => [14, 18, 28], {});
            text(cv, h, 90, y, 26, led('#ffcc30', s), {weight: 0.16}); text(cv, d, 180 + L.textWidth(d, 26) / 2, y, 26, led('#ffffff', s), {weight: 0.16});
            cv.shape(sd.rect(424, y - 24, 476, y + 24, 6), () => [255, 255, 255], {}); text(cv, v, 450, y, 28, [20, 40, 110], {weight: 0.2});
        });
        cv.shade((x, y) => 1 + Math.max(0, 0.12 - Math.abs((x * 0.6 + y) / 600 - 0.3)) * 1.2, 24, 24, S - 24, S - 24);
        save(cv, 'ecran_face');
        const c2 = new Canvas(S, S); full(c2, M.brushed([70, 72, 76], s + 1), 8);
        for (let i = 0; i < 10; i++) c2.shape(sd.rect(120, 140 + i * 24, 392, 148 + i * 24, 4), () => [20, 20, 22], {bevel: 4, height: -1});
        for (const [x, y] of [[40, 40], [S - 40, 40], [40, S - 40], [S - 40, S - 40]]) screw(c2, x, y, 10, s);
        save(c2, 'ecran_dos');
    }
    {   // haut-parleur
        const cv = new Canvas(S, S); full(cv, M.paint('#e8e8e4', s), 10);
        cv.shape(sd.rect(40, 40, S - 40, S - 40, 30), M.paint('#dcdcd6', s + 1), {bevel: 12, height: -1});
        for (let y = 0; y < 11; y++) for (let x = 0; x < 11; x++) { const cx = 76 + x * 36, cy = 76 + y * 36; cv.shape(sd.circle(cx, cy, 8), () => [24, 24, 26], {bevel: 6, height: -1}); }
        save(cv, 'haut_parleur');
    }
    {   // horloge de quai
        const cv = new Canvas(S, S), cx = 256, cy = 256; full(cv, M.paint('#2a2c30', s), 0);
        cv.shape(sd.circle(cx, cy, 240), M.brushed([60, 62, 66], s), {bevel: 18});
        cv.shape(sd.circle(cx, cy, 214), M.paint('#f6f6f2', s), {bevel: 10, height: -1});
        for (let i = 0; i < 60; i++) { const a = i * Math.PI / 30, big = i % 5 === 0, r0 = big ? 160 : 186, r1 = 200; cv.shape(sd.seg(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1, big ? 8 : 3), () => [20, 20, 22], {bbox: [cx + Math.cos(a) * 200 - 30, cy + Math.sin(a) * 200 - 30, cx + Math.cos(a) * 160 + 30, cy + Math.sin(a) * 160 + 30].map((v, k) => v) .length ? undefined : undefined}); }
        const hand = (a, len, wd) => cv.shape(sd.seg(cx - Math.cos(a) * 30, cy - Math.sin(a) * 30, cx + Math.cos(a) * len, cy + Math.sin(a) * len, wd), () => [16, 16, 18], {shadow: 6});
        hand(-Math.PI / 2 + Math.PI * 2 * (12.7 / 12), 110, 11); hand(-Math.PI / 2 + Math.PI * 2 * (42 / 60), 170, 8);
        cv.shape(sd.seg(cx, cy, cx + Math.cos(0.9) * 180, cy + Math.sin(0.9) * 180, 3), () => [210, 30, 30], {shadow: 4});
        cv.shape(sd.circle(cx + Math.cos(0.9) * 140, cy + Math.sin(0.9) * 140, 14), () => [210, 30, 30], {});
        cv.shape(sd.circle(cx, cy, 12), M.chrome([200, 200, 205], s), {bevel: 5});
        cv.shade((x, y) => 1 + Math.max(0, 0.2 - Math.abs((x + y) / 512 - 0.6)) * 0.6);
        save(cv, 'horloge');
    }
    {   // panneaux
        const cv = new Canvas(S, S); full(cv, M.paint('#f4f4f0', s), 8);
        cv.shape(sd.rect(30, 30, S - 30, S - 30, 24), M.paint('#16357a', s), {bevel: 10});
        cv.shape(sd.sub(sd.rect(120, 110, 392, 402, 30), sd.rect(170, 160, 342, 352, 10)), () => [255, 255, 255], {bevel: 6});
        cv.shape(sd.rect(280, 300, 400, 340, 6), () => [255, 255, 255], {});
        save(cv, 'panneau_quai');
        const c2 = new Canvas(S, S); full(c2, M.paint('#f4f4f0', s + 1), 8);
        c2.shape(sd.rect(30, 30, S - 30, S - 30, 24), M.paint('#11804a', s + 1), {bevel: 10});
        c2.shape(sd.union(sd.seg(100, 256, 380, 256, 24), sd.seg(300, 160, 400, 256, 24), sd.seg(300, 352, 400, 256, 24)), () => [255, 255, 255], {bevel: 6});
        text(c2, 'SORTIE', 256, 440, 34, [255, 255, 255], {weight: 0.18});
        save(c2, 'panneau_sortie');
    }
    {   // poubelle (côté perforé vert + dessus)
        const cv = new Canvas(S, S); full(cv, M.paint('#1f7a3e', s), 8);
        for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) cv.shape(sd.circle(48 + x * 46, 48 + y * 46, 10), () => [10, 16, 12], {bevel: 6, height: -1});
        grime(cv, s, 0.12); save(cv, 'poubelle');
        const c2 = new Canvas(S, S); full(c2, M.paint('#1f7a3e', s + 1), 8);
        c2.shape(sd.rect(110, 110, 402, 402, 20), () => [10, 10, 10], {bevel: 12, height: -1});
        c2.shape(sd.ring(256, 256, 180, 200), M.brushed([150, 154, 160], s), {bevel: 6});
        save(c2, 'poubelle_top');
    }
    // connecteurs de rail (objets) : tronçon de voie, couleur de la vitesse, flèche si sens unique
    const RC = {350: '#e8e8e8', 400: '#d84040', 500: '#d050a0', 600: '#50b040', 800: '#c8a030', 1000: '#2a2a2a'};
    for (const [v, c] of Object.entries(RC)) for (const one of [false, true]) {
        const cv = new Canvas(S, S), ss = s + +v;
        for (let i = 0; i < 5; i++) cv.shape(sd.rect(60 + i * 88, 90, 100 + i * 88, 422, 6), M.wood(mix(col(c), [110, 80, 50], 0.45), ss + i, false), {bevel: 8, shadow: 6});
        for (const y of [150, 362]) cv.shape(sd.rect(30, y - 18, 482, y + 18, 4), M.brushed([170, 174, 180], ss), {bevel: 8, shadow: 6});
        cv.shape(sd.rect(120, 212, 392, 300, 14), M.plastic(c, ss), {bevel: 10, shadow: 6});
        text(cv, String(v), 256, 256, 54, +v === 1000 || +v === 800 ? [255, 255, 255] : [20, 20, 24], {weight: 0.2});
        if (one) cv.shape(sd.poly([[400, 230], [460, 256], [400, 282]]), () => [255, 220, 40], {bevel: 6, shadow: 4});
        cv.save(out('item/rail_connector_' + v + (one ? '_one_way' : '')));
    }
}

// ================================================================ MinePhone
function minephone() {
    const out = outOf('Bready/LaPapeterie-MinePhone', 'minephone'), src = srcOf('Bready/LaPapeterie-MinePhone', 'minephone'), s = 51;
    const PH = {argent: '#d8d8da', bleu: '#3a5a8a', bordeaux: '#6a1a26', noir: '#2a2a2c', rose: '#eab8c0'};
    for (const [n, c] of Object.entries(PH)) {
        // dos (64x128 -> 512x1024) : verre dépoli, bloc photo
        const cv = new Canvas(512, 1024);
        cv.shape(sd.rect(0, 0, 512, 1024, 0), (x, y) => mul(M.matte(c, s)(x, y), 1 + Math.max(0, 0.16 - Math.abs((x * 0.4 + y) / 1024 - 0.35)) * 0.8), {bevel: 10});
        cv.shape(sd.rect(30, 30, 250, 250, 56), (x, y) => mul(M.plastic(mix(col(c), [255, 255, 255], 0.06), s + 1, 0.5)(x, y), 1.04), {bevel: 16, shadow: 10});
        for (const [x, y] of [[96, 96], [96, 186], [186, 141]]) {
            cv.shape(sd.circle(x, y, 40), M.brushed(mix(col(c), [40, 40, 44], 0.5), s), {bevel: 8, shadow: 4});
            cv.shape(sd.circle(x, y, 28), (X, Y) => mix([6, 8, 16], [70, 90, 140], Math.max(0, 1 - Math.hypot(X - x + 10, Y - y + 10) / 30) ** 2), {bevel: 6, height: -1});
            cv.shape(sd.circle(x - 9, y - 9, 6), () => [255, 255, 255, 170], {});
        }
        cv.shape(sd.circle(196, 70, 14), M.plastic('#f4e6b0', s), {bevel: 6});
        cv.shape(sd.circle(256, 512, 46), () => [...mix(col(c), [255, 255, 255], 0.25), 170], {bevel: 6});
        cv.save(out('item/iphone_' + n + '_back'));
        const sd2 = new Canvas(S, S); full(sd2, M.brushed(mix(col(c), [200, 200, 205], 0.3), s + 2, false), 8);
        sd2.shade((x, y) => 1 + 0.25 * Math.sin(x / S * Math.PI) - 0.1); sd2.save(out('item/iphone_' + n + '_side'));
    }
    {   // écran verrouillé (512x1024)
        const cv = new Canvas(512, 1024);
        cv.shape(sd.rect(0, 0, 512, 1024), (x, y) => { const t = y / 1024; return mix(mix(col('#2a1a5a'), col('#d05a7a'), t), col('#f0a060'), Math.max(0, t - 0.6) * 2) .map((v, i) => v * (1 + (fbm(x / 120, y / 120, s, 3) - 0.5) * 0.3)); }, {});
        cv.shape(sd.rect(176, 26, 336, 70, 22), () => [0, 0, 0], {});
        text(cv, '12:30', 256, 230, 110, [255, 255, 255, 235], {weight: 0.11});
        text(cv, 'LUNDI 4 DECEMBRE', 256, 120, 22, [255, 255, 255, 220], {weight: 0.13});
        for (const x of [90, 422]) { cv.shape(sd.circle(x, 900, 42), () => [255, 255, 255, 60], {}); }
        cv.shape(sd.rect(170, 990, 342, 1000, 5), () => [255, 255, 255, 220], {});
        cv.save(out('item/iphone_screen'));
    }
    {   // objectif
        const cv = new Canvas(S, S), c = 256; full(cv, M.brushed([60, 62, 66], s), 0);
        cv.shape(sd.circle(c, c, 220), M.brushed([90, 92, 96], s), {bevel: 16});
        cv.shape(sd.circle(c, c, 170), (x, y) => mix([4, 6, 12], [80, 110, 170], Math.max(0, 1 - Math.hypot(x - c + 50, y - c + 50) / 170) ** 2), {bevel: 12, height: -1});
        cv.shape(sd.ring(c, c, 80, 92), () => [40, 60, 90, 160], {}); cv.shape(sd.circle(c - 60, c - 60, 26), () => [255, 255, 255, 180], {});
        cv.save(out('item/iphone_lens'));
    }
    {   // écouteurs (boîtier + 2 écouteurs)
        const cv = new Canvas(S, S);
        cv.shape(sd.rect(96, 200, 416, 460, 90), M.plastic('#f6f6f4', s), {bevel: 30, shadow: 12});
        cv.shape(sd.seg(110, 262, 402, 262, 1.5), () => [180, 180, 178], {});
        cv.shape(sd.circle(256, 360, 8), () => [120, 220, 120], {});
        for (const x of [180, 332]) { cv.shape(sd.union(sd.circle(x, 130, 46), sd.seg(x, 140, x + (x < 256 ? 14 : -14), 240, 18)), M.plastic('#fafafa', s + 1), {bevel: 18, shadow: 8}); cv.shape(sd.circle(x + (x < 256 ? -10 : 10), 122, 16), () => [40, 40, 44], {bevel: 6, height: -1}); }
        cv.save(out('item/airpods'));
    }
    const idCard = (n, bg, title) => {
        const cv = new Canvas(S, S);
        const card = sd.rect(30, 120, 482, 400, 22);
        cv.shape(card, (x, y) => M.paper(mix(col(bg), [255, 255, 255], 0.3 + 0.2 * Math.sin(x / 40)), s)(x, y), {bevel: 4, shadow: 10});
        cv.fill((x, y) => card(x, y) < 0 && Math.sin(x * 0.11 + Math.sin(y * 0.06) * 5) > 0.92 ? [...mul(col(bg), 0.8), 70] : null, 30, 120, 482, 400);
        [['#1d3a8a', 0], ['#f8f8f8', 1], ['#d02030', 2]].forEach(([c, i]) => cv.shape(sd.rect(56 + i * 18, 144, 74 + i * 18, 180), M.paint(c, s), {}));
        text(cv, title, 300, 162, 24, [40, 40, 60], {weight: 0.16});
        cv.shape(sd.rect(56, 210, 186, 370, 10), (x, y) => mix([120, 90, 70], [200, 170, 150], (y - 210) / 160), {bevel: 4});
        cv.shape(sd.circle(121, 270, 34), () => [230, 200, 170], {}); cv.shape(sd.rect(76, 314, 166, 370, 30), () => [60, 70, 110], {});
        for (let i = 0; i < 5; i++) cv.shape(sd.rect(214, 222 + i * 32, 440 - (i % 2) * 70, 232 + i * 32, 4), () => [90, 100, 120], {});
        cv.save(out('item/' + n));
    };
    idCard('carte_identite', '#a8c8e8', 'IDENTITE'); idCard('permis_conduire', '#f0b8c8', 'PERMIS');
    {   // carte SIM
        const cv = new Canvas(S, S);
        cv.shape(sd.poly([[90, 110], [362, 110], [422, 170], [422, 402], [90, 402]]), M.plastic('#f4f4f2', s), {bevel: 10, shadow: 10});
        cv.shape(sd.rect(170, 180, 342, 332, 26), (x, y) => M.brushed(mix(col('#e0b850'), col('#f6e0a0'), Math.max(0, 0.5 - Math.abs((x - 170) / 172 - 0.3))), s)(x, y), {bevel: 6});
        for (const y of [230, 282]) cv.shape(sd.seg(176, y, 336, y, 2), () => [140, 104, 30], {});
        for (const x of [230, 282]) cv.shape(sd.seg(x, 186, x, 326, 2), () => [140, 104, 30], {});
        cv.save(out('item/sim_card'));
    }
    {   // baguette météo
        const cv = new Canvas(S, S);
        cv.shape(sd.seg(80, 450, 300, 210, 16), M.wood('#7a4a20', s, false), {bevel: 10, shadow: 8});
        cv.fill((x, y) => { const d = Math.hypot(x - 340, y - 160); return d < 140 ? [255, 220, 90, 140 * (1 - d / 140) ** 2] : null; });
        cv.shape(sd.circle(340, 150, 56), (x, y) => mix([255, 240, 140], [250, 180, 30], Math.hypot(x - 330, y - 140) / 60), {bevel: 10});
        for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; cv.shape(sd.seg(340 + Math.cos(a) * 72, 150 + Math.sin(a) * 72, 340 + Math.cos(a) * 100, 150 + Math.sin(a) * 100, 6), () => [250, 200, 40], {}); }
        cv.shape(sd.union(sd.circle(380, 230, 44), sd.circle(330, 248, 34), sd.circle(430, 250, 32), sd.rect(320, 240, 450, 282, 20)), M.plastic('#f4f6fa', s), {bevel: 14, shadow: 8});
        cv.save(out('item/zone_meteo'));
    }
    // ---- blocs
    {
        const cv = new Canvas(S, S); full(cv, M.plastic('#f2f2f0', s, 0.5), 8);
        cv.shade((x, y) => 1 + Math.max(0, 0.14 - Math.abs((x * 0.5 + y) / 600 - 0.3)) * 0.8); cv.save(out('block/box_white'));
        const c2 = new Canvas(S, S); full(c2, M.plastic('#f2f2f0', s, 0.5), 8);
        ['#30c050', '#30c050', '#3080f0', '#f0a020'].forEach((c, i) => D.led(c)(c2, {}, null, s, [100 + i * 50, 200, 130 + i * 50, 230]));
        text(c2, 'INTERNET', 256, 330, 26, [170, 170, 176], {weight: 0.14});
        c2.shape(sd.rect(380, 196, 440, 234, 8), () => [30, 30, 34], {bevel: 6, height: -1}); c2.save(out('block/box_front'));
    }
    {   // ordinateur portable
        const al = (n, extra) => { const cv = new Canvas(S, S); full(cv, M.brushed([196, 198, 202], s + n.length), 10); if (extra) extra(cv); cv.save(out('block/' + n)); };
        al('pc_aluminium');
        al('pc_lid', cv => cv.shape(sd.circle(256, 256, 50), () => [230, 232, 236, 200], {bevel: 6}));
        al('pc_keys', cv => {
            cv.shape(sd.rect(30, 30, S - 30, 300, 10), () => [40, 40, 44], {bevel: 6, height: -1});
            for (let r = 0; r < 5; r++) for (let k = 0; k < 12; k++) { const x = 40 + k * 36.5, y = 40 + r * 51; if (r === 4 && k > 2 && k < 9) { if (k === 3) cv.shape(sd.rect(x, y, x + 36.5 * 6 - 4, y + 44, 5), M.plastic('#1a1a1c', s), {bevel: 4}); continue; } cv.shape(sd.rect(x, y, x + 32, y + 44, 5), M.plastic('#1a1a1c', s + k + r), {bevel: 4}); }
            cv.shape(sd.rect(160, 330, 352, 480, 14), M.brushed([206, 208, 212], s), {bevel: 6, height: -1});
        });
        const sc = new Canvas(S, S); full(sc, M.plastic('#141416', s), 6);
        sc.shape(sd.rect(24, 24, S - 24, S - 40, 4), (x, y) => mix(mix(col('#1a5ab0'), col('#7a3ab0'), x / S), col('#f07050'), Math.max(0, y / S - 0.5)).map(v => v * (1 + (fbm(x / 90, y / 90, s, 3) - 0.5) * 0.4)), {});
        sc.shape(sd.rect(24, 24, S - 24, 52), () => [240, 240, 245, 200], {});
        sc.shape(sd.rect(140, S - 110, 372, S - 64, 14), () => [255, 255, 255, 90], {bevel: 4});
        for (let i = 0; i < 5; i++) sc.shape(sd.rect(156 + i * 44, S - 102, 188 + i * 44, S - 72, 7), M.plastic(['#f05040', '#40a0f0', '#50c050', '#f0c030', '#a060e0'][i], s), {bevel: 4});
        sc.save(out('block/pc_screen'));
    }
    {   // imprimante
        const cv = new Canvas(S, S); full(cv, M.plastic('#e4e4e2', s), 10);
        cv.shape(sd.rect(60, 300, 452, 340, 8), () => [30, 30, 34], {bevel: 8, height: -1});
        cv.shape(sd.rect(340, 120, 460, 200, 8), () => [20, 30, 40], {bevel: 6, height: -1}); cv.shape(sd.rect(350, 130, 450, 190, 4), led('#60c0f0', s), {});
        for (let i = 0; i < 3; i++) cv.shape(sd.circle(80 + i * 50, 160, 16), M.plastic('#c8c8c6', s), {bevel: 8, shadow: 3});
        D.led('#30d060')(cv, {}, null, s, [74, 220, 96, 242]);
        cv.save(out('block/printer_body'));
        const t = new Canvas(S, S); full(t, M.plastic('#d8d8d6', s + 1), 10); t.shape(sd.rect(50, 60, 462, 300, 16), M.plastic('#cacac8', s + 2), {bevel: 10, height: -1}); t.save(out('block/printer_top'));
        const p = new Canvas(S, S); full(p, M.paper([250, 250, 246], s), 2);
        for (let y = 60; y < 480; y += 30) p.shape(sd.rect(60, y, 452 - hash(y, 0, s) * 160, y + 8, 2), () => [140, 140, 150], {}); p.save(out('block/printer_paper'));
    }
    // ---- photos MineGram et enceinte : repeintes par zones (contours lisses, matières)
    const gdir = path.join(ROOT, 'Bready/LaPapeterie-MinePhone/src/main/resources/assets/minephone/textures/gram');
    for (const f of fs.readdirSync(gdir)) if (f.endsWith('.png')) repaint(L.readPng(path.join(gdir, f)), 8, 'photo', s, {tol: 14, minArea: 2, bevel: 4, mat: () => 'paint'}).save(out('gram/' + f.replace('.png', '')));
    repaint(L.readPng(src('block/enceinte_bluetooth')), 8, 'speaker', s, {tol: 30}).save(out('block/enceinte_bluetooth'));
}

// ================================================================ Electricity
function electricity() {
    const out = outOf('Bready/LaPapeterie-Electricity', 'electricity'), src = srcOf('Bready/LaPapeterie-Electricity', 'electricity'), s = 61;
    const cable = (n, c, thin, end) => {
        const cv = new Canvas(S, S); full(cv, M.rubber([28, 28, 30], s), 0);
        cv.shade((x, y) => 1 + 0.3 * Math.sin(y / S * Math.PI) - 0.15);
        cv.shape(sd.rect(0, thin ? 236 : 220, S, thin ? 276 : 292), M.rubber(c, s + 1), {bevel: 6});
        if (end) { cv.shape(sd.circle(256, 256, 150), M.brushed([190, 120, 70], s), {bevel: 14}); for (let i = 0; i < 7; i++) { const a = i * Math.PI / 3.5; cv.shape(sd.circle(256 + (i ? Math.cos(a) * 80 : 0), 256 + (i ? Math.sin(a) * 80 : 0), 36), M.brushed([220, 140, 80], s + i), {bevel: 10}); } }
        cv.save(out('block/' + n));
    };
    cable('low_voltage_cable', [40, 110, 210], false, false); cable('low_voltage_cable_end', [40, 110, 210], false, true);
    cable('medium_voltage_cable', [230, 150, 30], false, false); cable('medium_voltage_cable_end', [230, 150, 30], false, true);
    cable('thin_low_voltage_cable', [40, 110, 210], true, false); cable('thin_medium_voltage_cable', [230, 150, 30], true, false);
    {   // multimètre
        const cv = new Canvas(S, S);
        cv.shape(sd.rect(110, 30, 402, 482, 46), M.rubber('#f2c418', s), {bevel: 24, shadow: 12});
        cv.shape(sd.rect(140, 60, 372, 452, 26), M.plastic('#2a2a2e', s), {bevel: 10});
        cv.shape(sd.rect(164, 84, 348, 180, 10), () => [150, 170, 140], {bevel: 6, height: -1}); text(cv, '230.4', 256, 132, 38, [30, 36, 30], {weight: 0.17});
        cv.shape(sd.circle(256, 290, 64), M.plastic('#3a3a3e', s), {bevel: 14, shadow: 6}); cv.shape(sd.seg(256, 290, 256, 236, 10), () => [240, 240, 240], {});
        for (let i = 0; i < 8; i++) { const a = -Math.PI * 0.9 + i * Math.PI * 0.26; cv.shape(sd.circle(256 + Math.cos(a) * 86, 290 + Math.sin(a) * 86, 4), () => [220, 220, 220], {}); }
        [['#e02020', 190], ['#1a1a1a', 256], ['#e02020', 322]].forEach(([c, x]) => { cv.shape(sd.circle(x, 400, 22), M.plastic(c, s), {bevel: 8}); cv.shape(sd.circle(x, 400, 10), () => [10, 10, 10], {bevel: 4, height: -1}); });
        cv.save(out('item/multimeter'));
    }
    // modèles OBJ d'ELN (atlas) : repeints par zones
    const eln = path.join(ROOT, 'Bready/LaPapeterie-Electricity/src/main/resources/assets/electricity/textures/block/eln');
    for (const f of fs.readdirSync(eln)) if (f.endsWith('.png')) repaint(L.readPng(path.join(eln, f)), 8, f, s, {tol: 34, minArea: 5}).save(out('block/eln/' + f.replace('.png', '')));
}

const only = process.argv[3];
if (!only || only === 'mtr') mtr();
if (!only || only === 'minephone') minephone();
if (!only || only === 'electricity') electricity();
console.log('MTR, MinePhone, Electricity : textures dessinées');
