// Blocs de La Papeterie - Économie dessinés de zéro (512 px), d'après les faces de leurs modèles 3D.
'use strict';
const fs = require('fs');
const path = require('path');
const L = require('./lib');
const {Canvas, sd, M, text, mix, mul, col, hash, fbm} = L;
const {paintFaces, D} = require('./faces');

const S = 512;
const on = (dirs, fn) => { const g = (...a) => fn(...a); g.dirs = dirs; return g; };

module.exports = function (OUT) {
    const MOD = path.resolve(process.argv[2]);
    const assets = path.join(MOD, 'src/main/resources/assets/lapapeterie_economie');
    const models = path.join(assets, 'models/block');

    /** une texture d'atlas : faces de tous les modèles qui l'utilisent */
    function atlas(tex, deco, mats = {}) {
        const img = L.readPng(path.join(assets, 'textures/block', tex + '.png'));
        const scale = S / img.w;
        const faces = [];
        for (const f of fs.readdirSync(models)) {
            const m = JSON.parse(fs.readFileSync(path.join(models, f), 'utf8'));
            if (!m.elements) continue;
            const keys = Object.entries(m.textures || {}).filter(([, v]) => v === 'lapapeterie_economie:block/' + tex).map(([k]) => k);
            if (!keys.length) continue;
            for (const fc of L.modelFaces(path.join(models, f), k => keys.includes(k), S)) {
                for (const [re, mat] of Object.entries(mats)) if (new RegExp(re).test(fc.name)) fc.mat = mat;
                faces.push(fc);
            }
        }
        // dédoublonnage (caisse et caisse_tpe partagent les mêmes faces)
        const seen = new Set(), uniq = faces.filter(f => { const k = f.r.map(Math.round).join(',') + f.name; if (seen.has(k)) return false; seen.add(k); return true; });
        const cv = new Canvas(S, S);
        paintFaces(cv, uniq, r => L.meanColor(img, r, scale), deco, tex.length * 101);
        cv.save(path.join(OUT, 'block', tex + '.png'));
    }

    atlas('caisse', [
        [/screen_panel/, on(['north', 'south'], (cv, f, c, s, b) => D.screen(cv, f, c, s, b, ['TOTAL', '12,90 €']))],
        [/keypad/, on(['up'], (cv, f, c, s, b) => D.keypad(cv, f, c, s, b, 4, 4))],
        [/printer/, on(['up'], D.slot)],
        [/receipt/, D.paperRoll],
        [/^drawer$/, on(['north', 'south'], (cv, f, c, s, [x0, y0, x1, y1]) => cv.shape(sd.seg(x0 + 3, y0 + 2, x1 - 3, y0 + 2, 1), () => [20, 20, 24], {bbox: [x0, y0, x1, y0 + 4]}))],
        [/drawer_handle/, D.handle],
    ], {receipt: 'paper', drawer_handle: 'metal', screen_panel: 'paint', keypad: 'paint'});

    const tpeTop = (cv, f, c, s, [x0, y0, x1, y1]) => {
        const h = y1 - y0, w = x1 - x0, ym = y0 + h * 0.42;
        D.screen(cv, f, c, s, [x0, y0, x1, ym], ['PAYER']);
        D.keypad(cv, f, c, s, [x0 + w * 0.05, ym, x1 - w * 0.05, y1 - h * 0.03], 3, 4);
    };
    atlas('tpe', [
        [/tpe_body/, on(['up'], tpeTop)],
        [/tpe_slot/, on(['north', 'south'], D.slot)],
        [/tpe_printer/, on(['up'], D.slot)],
    ], {tpe_body: 'paint', tpe_slot: 'rubber'});

    atlas('etagere', [[/price_strip/, on(['north'], D.priceStrip)]], {price_strip: 'paint'});
    atlas('gondole', [
        [/price_strip/, on(['north'], D.priceStrip)],
        [/back_panel|upright/, on(['north', 'south', 'east', 'west'], D.perforated)],
    ], {price_strip: 'paint', back_panel: 'paint', upright: 'paint'});
    atlas('rayonnage_mural', [
        [/price_strip/, on(['north'], D.priceStrip)],
        [/upright/, on(['north', 'south', 'east', 'west'], D.perforated)],
    ], {price_strip: 'paint', upright: 'metal', wall_rail: 'metal'});
    atlas('frigo', [
        [/glass_door/, on(['north'], D.glassDoor)],
        [/^handle/, D.handle],
        [/sign/, on(['north'], D.label('BOISSONS', [30, 120, 200], [255, 255, 255]))],
    ], {glass_door: 'metal', handle: 'metal', back: 'paint', side: 'paint', top: 'paint', bottom: 'paint', shelf: 'metal', sign: 'paint'});
    atlas('portant', [], {post: 'metal', rail: 'metal', top_bar: 'metal', foot: 'metal'});
    atlas('etal', [], {ardoise: 'paint', poteau: 'wood', pied: 'wood', support: 'wood'});
    atlas('caisse_auto', [
        [/^ecran$/, on(['north', 'south'], (cv, f, c, s, b) => D.screen(cv, f, c, s, b, ['SCANNEZ', 'VOS ARTICLES']))],
        [/tpe_corps/, on(['up'], tpeTop)],
        [/tpe_fente|tpe_imprimante/, on(['north', 'south', 'up'], D.slot)],
        [/voyant/, on(['north', 'south', 'east', 'west', 'up'], D.led('#30ff60'))],
    ], {ecran: 'paint', dos_ecran: 'paint', tpe_corps: 'paint', colonne: 'metal', cou: 'metal', table: 'paint', socle: 'paint', pied: 'metal'});
    atlas('portique_antivol', [
        [/post/, on(['north', 'south'], (cv, f, c, s, [x0, y0, x1, y1]) => {
            const w = x1 - x0;
            for (let i = 1; i < 4; i++) cv.shape(sd.seg(x0 + w * i / 4, y0 + 4, x0 + w * i / 4, y1 - 4, Math.max(0.8, w * 0.04)), () => [150, 156, 164], {bbox: [x0, y0, x1, y1]});
        })],
        [/cap/, on(['north', 'south'], D.led('#ff3030'))],
    ], {post: 'paint', cap: 'paint', foot: 'rubber'});

    // monnayeur : fente à pièces, afficheur, bac de rendu
    atlas('monnayeur', [[/mon_body/, on(['north'], (cv, f, c, s, [x0, y0, x1, y1]) => {
        const w = x1 - x0, h = y1 - y0;
        D.screen(cv, f, c, s, [x0 + w * 0.15, y0 + h * 0.08, x1 - w * 0.15, y0 + h * 0.3], ['0,00 €']);
        D.slot(cv, f, c, s, [x0 + w * 0.3, y0 + h * 0.34, x1 - w * 0.3, y0 + h * 0.44]);
        D.slot(cv, f, c, s, [x0 + w * 0.1, y0 + h * 0.48, x1 - w * 0.1, y0 + h * 0.6]);
        cv.shape(sd.rect(x0 + w * 0.25, y0 + h * 0.7, x1 - w * 0.25, y0 + h * 0.9, 4), () => [18, 18, 20], {bevel: 6, height: -1, bbox: [x0, y0, x1, y1]});
    })]], {mon_body: 'paint', mon_cap: 'metal', mon_plinth: 'rubber'});

    // ------------------------------------------------------------ distributeur (cube : face, côtés, dessus)
    const s = 7;
    {
        const cv = new Canvas(S, S);
        cv.shape(sd.rect(0, 0, S, S), M.brushed([168, 172, 178], s), {bevel: 10});
        // bandeau bleu « RETRAIT »
        cv.shape(sd.rect(14, 14, S - 14, 104, 6), (x, y) => M.paint(mix(col('#2a5db0'), col('#1a3c80'), (y - 14) / 90), s)(x, y), {bevel: 5});
        text(cv, 'RETRAIT', 190, 59, 46, [250, 250, 255], {weight: 0.18, shadow: 2});
        cv.shape(sd.circle(440, 59, 30), (x, y) => M.paint([250, 205, 40], s)(x, y), {bevel: 6});
        text(cv, '€', 440, 59, 34, [40, 60, 140], {weight: 0.2});
        // écran encastré
        cv.shape(sd.rect(62, 122, 450, 292, 10), () => [40, 42, 46], {bevel: 8, height: -1});
        cv.inset(sd.rect(62, 122, 450, 292, 10), 10, 0.5);
        cv.shape(sd.rect(86, 140, 426, 274, 4), (x, y) => M.screen(mix(col('#3a8ad0'), col('#1a4a8a'), (y - 140) / 134), s)(x, y), {});
        text(cv, 'BONJOUR', 256, 168, 30, [240, 250, 255], {weight: 0.16});
        for (const [yy, l, r] of [[214, 'RETRAIT', 'SOLDE'], [250, 'DEPOT', 'FIN']]) {
            cv.shape(sd.rect(96, yy - 14, 220, yy + 14, 4), () => [220, 236, 250], {bevel: 3}); text(cv, l, 158, yy, 14, [30, 70, 130], {weight: 0.16});
            cv.shape(sd.rect(292, yy - 14, 416, yy + 14, 4), () => [220, 236, 250], {bevel: 3}); text(cv, r, 354, yy, 14, [30, 70, 130], {weight: 0.16});
        }
        cv.shade((x, y) => 1 + Math.max(0, 0.14 - Math.abs((x * 0.5 + y - 140) / 300 - 0.25)) * 0.9, 86, 140, 426, 274);
        // boutons latéraux de l'écran
        for (let i = 0; i < 4; i++) { cv.shape(sd.rect(32, 150 + i * 32, 54, 166 + i * 32, 3), M.brushed([200, 204, 210], s), {bevel: 3, shadow: 2}); cv.shape(sd.rect(458, 150 + i * 32, 480, 166 + i * 32, 3), M.brushed([200, 204, 210], s), {bevel: 3, shadow: 2}); }
        // clavier en métal
        cv.shape(sd.rect(48, 312, 238, 484, 8), M.brushed([90, 94, 100], s), {bevel: 6, height: -1});
        D.keypad(cv, {}, null, s, [58, 322, 178, 474], 3, 4);
        [[200, 60, 50], [230, 200, 60], [70, 170, 80]].forEach((k, i) => cv.shape(sd.rect(186, 328 + i * 48, 228, 364 + i * 48, 5), M.plastic(k, s), {bevel: 5, shadow: 3}));
        // lecteur de carte + fente à billets + ticket
        cv.shape(sd.rect(272, 312, 468, 372, 8), M.brushed([120, 124, 130], s), {bevel: 6});
        cv.shape(sd.rect(292, 334, 432, 346, 6), () => [10, 10, 12], {bevel: 6, height: -1});
        D.led('#30e070')(cv, {}, null, s, [438, 328, 462, 352]);
        cv.shape(sd.rect(292, 384, 432, 400, 6), () => [10, 10, 12], {bevel: 6, height: -1});
        cv.shape(sd.rect(268, 414, 470, 484, 8), M.brushed([96, 100, 106], s), {bevel: 6, height: -1});
        cv.shape(sd.rect(290, 440, 448, 458, 4), () => [8, 8, 10], {bevel: 5, height: -1});
        cv.shape(sd.rect(318, 446, 420, 452, 1), () => [120, 200, 130], {});
        cv.save(path.join(OUT, 'block/distributeur_face.png'));
    }
    {
        const cv = new Canvas(S, S);
        cv.shape(sd.rect(0, 0, S, S), M.paint([150, 156, 164], s + 1), {bevel: 10});
        cv.shape(sd.rect(24, 24, S - 24, S - 24, 6), M.brushed([170, 175, 182], s + 1, false), {bevel: 6});
        for (let i = 0; i < 10; i++) cv.shape(sd.rect(80, 300 + i * 16, S - 80, 306 + i * 16, 3), () => [30, 32, 36], {bevel: 3, height: -1});
        cv.shape(sd.rect(24, 24, S - 24, 110, 6), (x, y) => M.paint(mix(col('#2a5db0'), col('#1a3c80'), (y - 24) / 86), s)(x, y), {bevel: 5});
        text(cv, 'BANQUE', 256, 67, 40, [250, 250, 255], {weight: 0.18});
        cv.save(path.join(OUT, 'block/distributeur_cote.png'));
    }
    {
        const cv = new Canvas(S, S);
        cv.shape(sd.rect(0, 0, S, S), M.brushed([150, 154, 160], s + 2), {bevel: 10});
        cv.shape(sd.rect(40, 40, S - 40, S - 40, 8), M.paint([132, 136, 142], s + 2), {bevel: 6, height: -1});
        for (const [x, y] of [[24, 24], [S - 24, 24], [24, S - 24], [S - 24, S - 24]]) cv.shape(sd.circle(x, y, 8), M.chrome([190, 194, 200], s), {bevel: 4, shadow: 2});
        cv.save(path.join(OUT, 'block/distributeur_dessus.png'));
    }
};
