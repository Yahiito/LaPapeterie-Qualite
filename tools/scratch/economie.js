// La Papeterie - Économie : textures Réaliste dessinées de zéro (512 px).
// Usage : node tools/scratch/economie.js <dossier LaPapeterie-Economie>
'use strict';
const path = require('path');
const L = require('./lib');
const {Canvas, sd, M, text, mix, mul, col, hash, fbm, vnoise} = L;

const MOD = process.argv[2];
const OUT = path.join(MOD, 'src/main/resources/lapapeterie_quality/realistic/assets/lapapeterie_economie/textures');
const S = 512;

function star(cx, cy, r, rot = -Math.PI / 2) {
    const p = [];
    for (let i = 0; i < 10; i++) { const a = rot + i * Math.PI / 5, rr = i % 2 ? r * 0.42 : r; p.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
    return sd.poly(p);
}
function rainbow(t) { const a = t * Math.PI * 2; return [150 + 90 * Math.sin(a), 150 + 90 * Math.sin(a + 2.1), 150 + 90 * Math.sin(a + 4.2)]; }

// ------------------------------------------------------------ billets
const NOTES = {5: ['#9aa38f', '#5c6b58'], 10: ['#d06a5a', '#8c3328'], 20: ['#6f8fd0', '#2f4b8f'], 50: ['#e09a4a', '#9a5418'],
    100: ['#6fb06a', '#2f6e2c'], 200: ['#d2b25a', '#8a6a1c'], 500: ['#9a6cb0', '#5a2e72']};
function billet(v) {
    const [base, dark] = NOTES[v].map(col), s = v * 17;
    const cv = new Canvas(S, S);
    const x0 = 14, y0 = 128, x1 = 498, y1 = 384, R = 10;
    const note = sd.rect(x0, y0, x1, y1, R);
    // papier : dégradé, fibres, légère ondulation
    cv.shape(note, (x, y) => {
        const t = (x - x0) / (x1 - x0), u = (y - y0) / (y1 - y0);
        let c = mix(mix(base, [244, 240, 228], 0.45), base, 0.4 + 0.5 * Math.sin(t * 3.1 + 0.4) * 0.5);
        c = mix(c, dark, Math.max(0, 0.18 - u * 0.25));
        const guil = Math.sin(x * 0.16 + Math.sin(y * 0.05) * 6) * Math.sin(y * 0.13 + Math.sin(x * 0.04) * 5);
        c = mul(c, 1 + guil * 0.035);
        return M.paper(c, s)(x, y);
    }, {shadow: 8, shadowK: 0.7, bbox: [x0, y0, x1, y1]});
    // filigrane clair (zone blanche à droite) avec portrait estompé
    cv.shape(sd.rect(x1 - 120, y0 + 14, x1 - 14, y1 - 14, 8), (x, y) => [...mix(base, [250, 248, 240], 0.75), 200], {bbox: [x1 - 120, y0, x1, y1]});
    cv.shape(sd.circle(x1 - 67, y0 + 108, 34), () => [...mix(base, [255, 255, 255], 0.55), 110], {bbox: [x1 - 110, y0 + 60, x1 - 20, y0 + 160]});
    // architecture : portail à arcades
    const ax = 195, ay = y1 - 34;
    const arch = (cx, w, h) => sd.union(sd.rect(cx - w / 2, ay - h + w / 2, cx + w / 2, ay), sd.circle(cx, ay - h + w / 2, w / 2));
    const out = arch(ax + 70, 112, 196), in1 = arch(ax + 70, 64, 150);
    cv.shape(sd.sub(out, in1), (x, y) => [...mix(dark, base, 0.25 + 0.4 * fbm(x / 30, y / 30, s, 3)), 190], {bevel: 3, bbox: [ax, y0, ax + 140, y1]});
    cv.shape(in1, (x, y) => [...mix(base, [255, 255, 255], 0.2), 120], {bbox: [ax, y0, ax + 140, y1]});
    for (let i = 0; i < 0; i++) cv.shape(arch(ax + 175 + i * 34, 22, 80 - i * 8), () => [...dark, 140], {bbox: [ax + 150, y0, ax + 300, y1]});
    // drapeau européen
    const fx = x0 + 22, fy = y0 + 20;
    cv.shape(sd.rect(fx, fy, fx + 78, fy + 52, 2), M.matte('#1f3f9a', s), {bevel: 2, bbox: [fx, fy, fx + 80, fy + 54]});
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; const f = star(fx + 39 + Math.cos(a) * 17, fy + 26 + Math.sin(a) * 17, 4.2); cv.shape(f, () => [250, 214, 40], {bbox: [fx, fy, fx + 80, fy + 54]}); }
    // textes
    text(cv, 'EURO', fx + 140, fy + 28, 30, mix(dark, [0, 0, 0], 0.2), {weight: 0.16});
    text(cv, String(v), x1 - 67, y1 - 48, String(v).length > 2 ? 30 : 38, dark, {weight: 0.17});
    const bs = String(v).length > 2 ? 72 : 92;
    text(cv, String(v), x0 + 26 + L.textWidth(String(v), bs) / 2, y1 - 64, bs, mul(dark, 0.85), {weight: 0.2, bevel: 3});
    text(cv, 'BCE ECB EZB EKT EKP', x0 + 26 + L.textWidth('BCE ECB EZB EKT EKP', 11) / 2, y0 + 96, 11, [...dark, 160], {weight: 0.14});
    // bande holographique
    const hx = x1 - 160;
    cv.shape(sd.rect(hx, y0, hx + 30, y1, 0), (x, y) => {
        const t = (y - y0) / (y1 - y0) * 1.6 + Math.sin(x * 0.3) * 0.05;
        const c = mix(rainbow(t), [235, 235, 240], 0.45);
        return mul(c, 1 + (hash(x >> 1, y >> 1, 3) - 0.5) * 0.12 + 0.12 * Math.sin(y * 0.2));
    }, {bevel: 2, bbox: [hx, y0, hx + 31, y1]});
    cv.shape(sd.circle(hx + 15, y0 + 80, 10), (x, y) => mix(rainbow((x + y) / 40), [255, 255, 255], 0.3), {bevel: 3, bbox: [hx, y0 + 60, hx + 31, y0 + 100]});
    // pli au milieu et bords un peu usés
    cv.shade((x, y) => note(x, y) > 0 ? 1 : 1 - 0.07 * Math.exp(-((x - 256) ** 2) / 40) + 0.04 * Math.exp(-((x - 262) ** 2) / 30) - (note(x, y) > -6 ? 0.08 * (1 + note(x, y) / 6) : 0), x0, y0, x1, y1);
    cv.save(path.join(OUT, `item/billet_${v}_euros.png`));
}

// ------------------------------------------------------------ pièces
const COPPER = '#c0713f', NORDIC = '#d8ae4e', SILVER = '#c9ccd2';
function coinMetal(base, s, cx, cy) {
    return (x, y) => {
        const a = Math.atan2(y - cy, x - cx), r = Math.hypot(x - cx, y - cy);
        // brossage circulaire + reflet anisotrope
        const ani = Math.pow(Math.abs(Math.cos(a * 2 + 0.9)), 6) * 0.22;
        return mul(col(base), 0.82 + ani + (vnoise(a * 60, r / 2, s) - 0.5) * 0.10 + (fbm(x / 70, y / 70, s + 4, 3) - 0.5) * 0.10);
    };
}
function piece(name, value, label, kind) {
    const cv = new Canvas(S, S), s = name.length * 31 + value * 7, cx = 256, cy = 256, R = 232;
    let ring = COPPER, center = COPPER;
    if (kind === 'nordic') ring = center = NORDIC;
    if (kind === '1e') { ring = NORDIC; center = SILVER; }
    if (kind === '2e') { ring = SILVER; center = NORDIC; }
    const bi = kind === '1e' || kind === '2e', rIn = bi ? 150 : 190;
    // tranche (épaisseur visible en bas à droite) + ombre
    cv.shape(sd.circle(cx + 6, cy + 9, R), (x, y) => mul(col(ring), 0.45 + 0.1 * Math.sin(Math.atan2(y - cy, x - cx) * 90)), {shadow: 10, shadowK: 0.6});
    // couronne extérieure (bord relevé)
    cv.shape(sd.circle(cx, cy, R), coinMetal(ring, s, cx, cy), {bevel: 16, height: 1});
    // champ un peu creusé
    cv.shape(sd.circle(cx, cy, R - 18), coinMetal(mul(col(ring), 0.93), s + 1, cx, cy), {bevel: 10, height: -0.8});
    // 12 étoiles sur la couronne
    for (let i = 0; i < 12; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 6, rr = bi ? (R + rIn) / 2 : R - 34;
        cv.shape(star(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 13, a), coinMetal(mul(col(ring), 1.12), s + 2, cx, cy), {bevel: 5, height: 1});
    }
    if (bi) {
        cv.shape(sd.circle(cx, cy, rIn + 4), () => mul(col(ring), 0.5), {});
        cv.shape(sd.circle(cx, cy, rIn), coinMetal(center, s + 3, cx, cy), {bevel: 12, height: 1});
    }
    // carte de l'Europe stylisée en relief (à droite)
    const mapC = bi ? [cx + 50, cy - 10] : [cx + 70, cy - 20], mR = bi ? 70 : 90;
    const land = (x, y) => { const d = Math.hypot(x - mapC[0], y - mapC[1]) / mR; return (d - 0.7) * mR * 0.3 + (fbm(x / 34, y / 34, s + 7, 4) - 0.5) * mR * 0.55; };
    cv.shape(land, coinMetal(mul(col(center), 1.1), s + 5, cx, cy), {bevel: 5, height: 1, bbox: [mapC[0] - mR, mapC[1] - mR, mapC[0] + mR, mapC[1] + mR]});
    // valeur
    const big = bi ? 110 : 120;
    text(cv, String(value), bi ? cx - 60 : cx - 70, cy + (bi ? -6 : -10), big, coinMetal(mul(col(center), 1.15), s + 6, cx, cy), {weight: 0.22, bevel: 9, height: 1, shadow: 3});
    text(cv, label, cx, cy + (bi ? 92 : 112), bi ? 30 : 36, coinMetal(mul(col(center), 1.12), s + 8, cx, cy), {weight: 0.16, bevel: 3, height: 1});
    // lignes du dessin commun (droites fines vers la droite)
    for (let i = 0; i < 6; i++) { const yy = cy - 60 + i * 24; cv.shape(sd.seg(cx + (bi ? 10 : 20), yy, cx + (bi ? 140 : 180), yy - 30, 1.4), () => mul(col(center), 0.7), {bbox: [cx, yy - 40, cx + 190, yy + 5]}); }
    // patine et salissures dans les creux
    cv.shade((x, y) => { const d = Math.hypot(x - cx, y - cy); if (d > R) return 1; return 1 - 0.10 * Math.max(0, fbm(x / 25, y / 25, s + 9, 3) - 0.55) * 4 * (kind === 'copper' ? 1.5 : 1); });
    cv.save(path.join(OUT, `item/${name}.png`));
}

// ------------------------------------------------------------ carte bancaire
function carte() {
    const cv = new Canvas(S, S), s = 99;
    const x0 = 24, y0 = 106, x1 = 488, y1 = 406, card = sd.rect(x0, y0, x1, y1, 26);
    cv.shape(card, (x, y) => {
        const t = (x - x0) / (x1 - x0), u = (y - y0) / (y1 - y0);
        let c = mix(col('#163a6e'), col('#0b1f3f'), t * 0.7 + u * 0.3);
        const wave = Math.sin(x * 0.02 + y * 0.012 + Math.sin(y * 0.02) * 1.5);
        c = mix(c, col('#2a5fa8'), Math.max(0, wave) * 0.35);
        const gl = Math.max(0, 0.16 - Math.abs((x * 0.7 + y) / 640 - 0.55)) * 2.6;
        return mul(M.plastic(c, s, 0.6)(x, y), 1 + gl);
    }, {bevel: 6, shadow: 9, shadowK: 0.7});
    // puce
    const cx0 = x0 + 52, cy0 = y0 + 102;
    cv.shape(sd.rect(cx0, cy0, cx0 + 70, cy0 + 54, 9), (x, y) => M.brushed(mix(col('#d8b35a'), col('#f2dc96'), Math.max(0, 0.5 - Math.abs((x - cx0) / 70 - 0.3))), s)(x, y), {bevel: 4, shadow: 2});
    for (const yy of [cy0 + 18, cy0 + 36]) cv.shape(sd.seg(cx0 + 4, yy, cx0 + 66, yy, 1.4), () => col('#8a6a24'), {bbox: [cx0, yy - 3, cx0 + 70, yy + 3]});
    cv.shape(sd.seg(cx0 + 35, cy0 + 4, cx0 + 35, cy0 + 50, 1.4), () => col('#8a6a24'), {bbox: [cx0 + 30, cy0, cx0 + 40, cy0 + 54]});
    cv.shape(sd.rect(cx0 + 24, cy0 + 14, cx0 + 46, cy0 + 40, 4), () => col('#b8913c'), {bevel: 2, height: -1});
    // sans contact
    for (let i = 0; i < 4; i++) cv.shape(sd.ring(cx0 + 96, cy0 + 27, 8 + i * 9, 11 + i * 9), (x, y) => (x > cx0 + 96 + 2 ? [235, 240, 250] : [0, 0, 0, 0]), {bbox: [cx0 + 96, cy0 - 20, cx0 + 140, cy0 + 75]});
    // numéro en relief, date, nom
    text(cv, '4970 1520 2639 0815', 256, y0 + 205, 25, (x, y) => mix([228, 232, 240], [180, 186, 198], (y - y0 - 190) / 30), {weight: 0.14, bevel: 2, height: 1, shadow: 2, spacing: 1.32});
    text(cv, '12/29', x0 + 230, y0 + 246, 17, [210, 216, 228], {weight: 0.14, bevel: 1});
    text(cv, 'LA PAPETERIE', x0 + 130, y0 + 272, 18, [210, 216, 228], {weight: 0.14, bevel: 1});
    text(cv, 'BANQUE', x0 + 82, y0 + 44, 24, [240, 244, 250], {weight: 0.17});
    // logo du réseau : deux disques
    cv.shape(sd.circle(x1 - 92, y1 - 48, 27), () => [230, 40, 40, 235], {});
    cv.shape(sd.circle(x1 - 58, y1 - 48, 27), () => [250, 170, 20, 215], {});
    cv.save(path.join(OUT, 'item/carte_bancaire.png'));
}


// ------------------------------------------------------------ bâton de gérant (relie les caisses)
function cleGerant() {
    const cv = new Canvas(S, S), s = 77;
    const ax = 70, ay = 442, bx = 400, by = 112; // diagonale comme les outils Minecraft
    const at = t => [ax + (bx - ax) * t, ay + (by - ay) * t];
    // manche caoutchouc
    const [g0x, g0y] = at(0), [g1x, g1y] = at(0.42);
    cv.shape(sd.seg(g0x, g0y, g1x, g1y, 30), (x, y) => mul(M.rubber('#26272b', s)(x, y), 1 + 0.12 * Math.sin((x + y) * 0.22)), {bevel: 10, shadow: 8, shadowK: 0.6});
    for (let i = 1; i < 6; i++) { const [x, y] = at(0.04 + i * 0.065); cv.shape(sd.seg(x - 21, y - 21, x + 21, y + 21, 3), () => [14, 14, 16], {bbox: [x - 26, y - 26, x + 26, y + 26]}); }
    // tige métal brossé
    const [t1x, t1y] = at(0.88);
    cv.shape(sd.seg(g1x, g1y, t1x, t1y, 17), (x, y) => M.brushed(mix(col('#b8bec8'), col('#eef1f5'), Math.max(0, 0.6 - Math.abs(((x - y) - (ax - ay)) / 60))), s)(x, y), {bevel: 8, shadow: 6, shadowK: 0.5});
    // bague dorée entre manche et tige
    cv.shape(sd.seg(...at(0.40), ...at(0.46), 34), (x, y) => M.brushed(col('#c9a24a'), s + 1)(x, y), {bevel: 8, shadow: 4});
    // tête de lecture : disque avec LED verte
    const [hx, hy] = at(0.93);
    cv.shape(sd.circle(hx, hy, 50), (x, y) => M.plastic(mix(col('#3a3f48'), col('#1c1f24'), (y - hy + 50) / 100), s + 2)(x, y), {bevel: 12, shadow: 9, shadowK: 0.6});
    for (let i = 0; i < 3; i++) cv.shape(sd.ring(hx, hy, 14 + i * 10, 17 + i * 10), () => [120, 220, 255, 120 - i * 30], {bbox: [hx - 50, hy - 50, hx + 50, hy + 50]});
    cv.shape(sd.circle(hx, hy, 10), (x, y) => mix([90, 255, 140], [255, 255, 255], Math.max(0, 1 - Math.hypot(x - hx + 3, y - hy + 3) / 6)), {bevel: 3, height: 1});
    cv.save(path.join(OUT, 'item/cle_gerant.png'));
}
module.exports = {star, rainbow, OUT, coinMetal};
if (require.main === module) {
    for (const v of [5, 10, 20, 50, 100, 200, 500]) billet(v);
    piece('piece_1_centime', 1, 'CENT', 'copper'); piece('piece_2_centimes', 2, 'CENT', 'copper'); piece('piece_5_centimes', 5, 'CENT', 'copper');
    piece('piece_10_centimes', 10, 'CENT', 'nordic'); piece('piece_20_centimes', 20, 'CENT', 'nordic'); piece('piece_50_centimes', 50, 'CENT', 'nordic');
    piece('piece_1_euro', 1, 'EURO', '1e'); piece('piece_2_euros', 2, 'EURO', '2e');
    carte();
    cleGerant();
    require('./economie_blocs')(OUT);
    console.log('Économie : textures dessinées');
}
