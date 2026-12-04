// La Papeterie - CinemaTV : bouteilles, verres, personnages (skins) et objets dessinés de zéro (512 px).
'use strict';
const path = require('path');
const L = require('./lib');
const {Canvas, sd, M, text, mix, mul, col, hash, fbm, vnoise} = L;
const {paintFaces} = require('./faces');

const S = 512;

// ------------------------------------------------------------ bouteilles (plan du modèle : corps 0-256 x 0-384, épaule/col 256-384 x 0-256, bouchon 384-512 x 0-128, fonds 384-512 x 128-256)
const DRINKS = {
    biere: {glass: '#5a3010', liquid: '#8a4a10', label: '#f2e6c8', ink: '#b01a20', cap: '#d8b040', t: ['BIERE']},
    champagne: {glass: '#1e3a1e', liquid: '#c8b050', label: '#141414', ink: '#e0c060', cap: '#d8b040', foil: true, t: ['CHAMPAGNE']},
    cola: {glass: '#c8d8d0', liquid: '#2a140a', label: '#d01a20', ink: '#ffffff', cap: '#d01a20', t: ['COLA']},
    grenadine: {glass: '#d8e4e0', liquid: '#c0102a', label: '#f8f4f0', ink: '#c0102a', cap: '#c0102a', t: ['SIROP', 'GRENADINE']},
    jus_orange: {glass: '#d8e4e0', liquid: '#f08a10', label: '#ffffff', ink: '#f07a10', cap: '#3aa030', t: ['JUS', 'ORANGE']},
    jus_pomme: {glass: '#d8e4e0', liquid: '#d8c860', label: '#f4f0d8', ink: '#3a8a2a', cap: '#3a8a2a', t: ['JUS', 'POMME']},
    limonade: {glass: '#c8e0d0', liquid: '#e8f0e0', label: '#ffffff', ink: '#1a8a3a', cap: '#f0f0f0', t: ['LIMONADE']},
    pastis: {glass: '#d8e4e0', liquid: '#e0b830', label: '#1a3a9a', ink: '#f8d830', cap: '#f0c020', t: ['PASTIS']},
    rhum: {glass: '#4a2a10', liquid: '#7a3a10', label: '#e8d8b0', ink: '#5a2a10', cap: '#1a1a1a', t: ['RHUM']},
    soda_orange: {glass: '#d8e4e0', liquid: '#f07818', label: '#1a4ab0', ink: '#ffffff', cap: '#1a4ab0', t: ['ORANGE']},
    vodka: {glass: '#e0eaf0', liquid: '#eef4f8', label: '#ffffff', ink: '#1a3a9a', cap: '#c0c4ca', t: ['VODKA']},
    whisky: {glass: '#d8dcd8', liquid: '#b86a18', label: '#141414', ink: '#ffffff', cap: '#1a1a1a', t: ['WHISKY', 'N.7']},
};
function bottle(name, empty) {
    const d = DRINKS[name], s = name.length * 31 + (empty ? 7 : 0), cv = new Canvas(S, S);
    const glassAt = (x, x0, w, y, fill) => { const u = (x - x0) / w, t = Math.sin(u * Math.PI); const base = fill ? mix(col(d.glass), col(d.liquid), 0.6) : mix(col(d.glass), [235, 240, 240], 0.25); let c = mul(base, 0.55 + 0.55 * t); if (Math.abs(u - 0.22) < 0.05) c = mix(c, [255, 255, 255], 0.65); if (Math.abs(u - 0.8) < 0.02) c = mix(c, [255, 255, 255], 0.3); return [...c, empty ? 200 : 255]; };
    // corps
    cv.shape(sd.rect(0, 0, 256, 384), (x, y) => { const fill = !empty && y > 40; let c = glassAt(x, 0, 256, y, fill); if (fill && y > 40 && y < 52) c = mix(c, [255, 255, 255], 0.3); if (fill && hash(x >> 2, y >> 2, s) > 0.992) c = mix(c, [255, 255, 255], 0.5); return c; }, {});
    // étiquette
    const ly0 = 120, ly1 = 280;
    cv.shape(sd.rect(0, ly0, 256, ly1), (x, y) => mul(M.paper(d.label, s)(x, y), 0.7 + 0.35 * Math.sin(x / 256 * Math.PI)), {});
    cv.shape(sd.rect(0, ly0 + 8, 256, ly0 + 14), () => col(d.ink), {}); cv.shape(sd.rect(0, ly1 - 14, 256, ly1 - 8), () => col(d.ink), {});
    const size = Math.min(110 / d.t.length * 0.62, 220 / (Math.max(...d.t.map(t => t.length)) * 0.97));
    d.t.forEach((t, i) => text(cv, t, 128, (ly0 + ly1) / 2 + (i - (d.t.length - 1) / 2) * size * 1.35, size, d.ink, {weight: 0.17}));
    // épaule + col
    cv.shape(sd.rect(256, 0, 384, 256), (x, y) => d.foil ? mul(M.brushed([200, 160, 50], s)(x, y), 0.6 + 0.5 * Math.sin((x - 256) / 128 * Math.PI)) : glassAt(x, 256, 128, y, !empty && y > 120), {});
    if (!d.foil) cv.shape(sd.rect(256, 150, 384, 186), (x, y) => mul(M.paper(d.label, s)(x, y), 0.7 + 0.35 * Math.sin((x - 256) / 128 * Math.PI)), {});
    // bouchon
    cv.shape(sd.rect(384, 0, 512, 128), (x, y) => { const c = mul(col(d.cap), 0.7 + 0.45 * Math.sin((x - 384) / 128 * Math.PI)); return (x - 384) % 16 < 3 && !d.foil ? mul(c, 0.8) : c; }, {});
    // fonds (dessus du bouchon / cul de bouteille)
    cv.shape(sd.rect(384, 128, 512, 256), (x, y) => { const r = Math.hypot(x - 448, y - 192) / 64; return [...mul(mix(col(d.glass), [20, 20, 20], 0.3), 0.6 + 0.5 * (1 - r)), 255]; }, {});
    return cv;
}

// ------------------------------------------------------------ verres
function verre(kind) { // flute / glass : paroi (0-256 x 0-512), pied et fond (256-512 x 256-512)
    const cv = new Canvas(S, S);
    cv.shape(sd.rect(0, 0, 256, 512), (x, y) => { const u = x / 256; let a = 70 + 60 * Math.pow(Math.abs(u - 0.5) * 2, 3); let c = [230, 240, 245]; if (Math.abs(u - 0.25) < 0.04) { c = [255, 255, 255]; a = 200; } if (y < 14) { a = 170; } return [...c, a]; }, {});
    cv.shape(sd.rect(256, 256, 512, 512), (x, y) => { const r = Math.hypot(x - 384, y - 384) / 128; return [...mix([240, 248, 250], [200, 215, 225], r), 150 + 60 * (r > 0.85 ? 1 : 0)]; }, {});
    return cv;
}
function liquide(kind) {
    const cv = new Canvas(S, S), champ = kind === 'flute';
    cv.fill((x, y) => { let c = champ ? mix([250, 220, 120], [220, 170, 50], y / S) : mix([255, 255, 255], [225, 225, 225], y / S); if (hash(x >> 3, y >> 3, champ ? 5 : 9) > 0.985) c = mix(c, [255, 255, 255], 0.6); return [...c, 220]; });
    return cv;
}

// ------------------------------------------------------------ skins (64x64 -> 512) : rectangles des parties du joueur
const U = 8;
const R = (x0, y0, x1, y1) => [x0 * U, y0 * U, x1 * U, y1 * U];
function skin(role, v, img) {
    const cv = new Canvas(S, S), s = v * 17 + role.length;
    const sample = (x, y) => { const o = (y * img.w + x) * 4; return [img.px[o], img.px[o + 1], img.px[o + 2]]; };
    const skinC = sample(12, 12), hairC = sample(12, 1), top = sample(22, 24), legs = sample(6, 26);
    const slim = role === 'dancer', aw = slim ? 3 : 4;
    const fillR = (r, fn, o = {}) => cv.shape(sd.rect(...r), fn, {bbox: r, ...o});
    const skinF = (x, y) => mul(skinC, 0.94 + fbm(x / 9, y / 9, s, 3) * 0.1);
    // ---- tête (6 faces) : peau, cheveux en mèches
    const hair = (x, y) => mul(hairC, 0.7 + 0.5 * Math.abs(Math.sin(x * 0.45 + fbm(x / 10, y / 30, s, 3) * 8)));
    fillR(R(8, 0, 16, 8), hair); fillR(R(16, 0, 24, 8), skinF);
    for (const [x0, face] of [[0, 'right'], [8, 'front'], [16, 'left'], [24, 'back']]) {
        const r = R(x0, 8, x0 + 8, 16);
        fillR(r, (x, y) => { const fy = (y - 64) / 64; const hl = face === 'back' ? 1 : face === 'front' ? 0.22 + 0.04 * Math.sin((x - x0 * U) / 9) : 0.5 - (face === 'right' ? (x - x0 * U) / 64 : 1 - (x - x0 * U) / 64) * 0.25; return fy < hl ? hair(x, y) : skinF(x, y); });
    }
    // visage
    const fx = 64, fy = 64;
    for (const ex of [fx + 14, fx + 36]) {
        cv.shape(sd.rect(ex, fy + 32, ex + 14, fy + 40, 3), () => [245, 245, 240], {});
        cv.shape(sd.circle(ex + 8, fy + 36, 3.6), () => mix(sample(10, 12), [40, 30, 20], 0.5), {});
        cv.shape(sd.circle(ex + 8, fy + 36, 1.6), () => [10, 10, 10], {}); cv.shape(sd.circle(ex + 9, fy + 35, 0.8), () => [255, 255, 255], {});
        cv.shape(sd.seg(ex - 1, fy + 28, ex + 15, fy + 27, 1.6), () => mul(hairC, 0.8), {});
    }
    cv.shape(sd.seg(fx + 32, fy + 38, fx + 31, fy + 47, 2.4), () => [...mul(skinC, 0.8), 160], {});
    cv.shape(sd.rect(fx + 25, fy + 52, fx + 39, fy + 55, 1.5), () => role === 'dancer' ? [190, 50, 70] : mul(skinC, 0.62), {});
    cv.shade((x, y) => 1 - 0.12 * Math.max(0, (y - fy - 48) / 16), fx, fy, fx + 64, fy + 64);
    // ---- corps, bras, jambes
    const shirt = role === 'barman' ? [246, 246, 242] : top;
    const cloth = c => (x, y) => mul(M.fabric(c, s, 0.6)(x, y), 0.9 + 0.12 * Math.sin(y / 7 + fbm(x / 20, y / 20, s, 2) * 4));
    // corps : dessus, dessous, faces
    fillR(R(20, 16, 28, 20), cloth(shirt)); fillR(R(28, 16, 36, 20), cloth(legs));
    for (const [x0, w, face] of [[16, 4, 's'], [20, 8, 'front'], [28, 4, 's'], [32, 8, 'back']]) {
        const r = R(x0, 20, x0 + w, 32); fillR(r, cloth(shirt));
        if (role === 'barman') {
            // gilet noir, nœud papillon, boutons
            const vest = M.fabric([24, 24, 28], s + 3, 0.5);
            if (face === 'front') {
                cv.fill((x, y) => { const lx = x - x0 * U, ly = y - 160; const open = Math.abs(lx - 32) < Math.max(0, 22 - ly * 0.45); return open ? null : vest(x, y); }, ...r);
                cv.shape(sd.union(sd.poly([[x0 * U + 32, 166], [x0 * U + 20, 160], [x0 * U + 20, 172]]), sd.poly([[x0 * U + 32, 166], [x0 * U + 44, 160], [x0 * U + 44, 172]]), sd.circle(x0 * U + 32, 166, 3)), () => [20, 20, 24], {});
                for (let i = 0; i < 3; i++) cv.shape(sd.circle(x0 * U + 32, 200 + i * 18, 2.4), M.chrome([200, 180, 120], s), {});
            } else if (face !== 'top') cv.fill(vest, ...r);
        } else {
            // danseuse : haut pailleté, ventre et jupe
            if (face === 'front' || face === 'back') cv.fill((x, y) => { const ly = y - 160; if (ly > 46 && ly < 66) return skinF(x, y); if (ly <= 46) return hash(x >> 2, y >> 2, s) > 0.7 ? mix(top, [255, 255, 255], 0.5) : mul(top, 0.85 + hash(x >> 2, y >> 2, s + 1) * 0.3); return null; }, ...r);
            else cv.fill((x, y) => { const ly = y - 160; return ly > 46 && ly < 66 ? skinF(x, y) : null; }, ...r);
        }
    }
    // bras (droit 40-56 x 16-32, gauche 32-48 x 48-64)
    const arm = (bx, by) => {
        const faces = [[bx, by + 4, aw, 12], [bx + aw, by + 4, aw, 12], [bx + aw * 2, by + 4, aw, 12], [bx + aw * 3, by + 4, aw, 12]];
        fillR(R(bx + aw, by, bx + aw * 2, by + 4), role === 'barman' ? cloth(shirt) : skinF); fillR(R(bx + aw * 2, by, bx + aw * 3, by + 4), skinF);
        for (const [x0, y0, w, h] of faces) { const r = R(x0, y0, x0 + w, y0 + h); fillR(r, (x, y) => { const ly = y - y0 * U; if (role === 'barman') return ly < 76 ? cloth(shirt)(x, y) : skinF(x, y); return ly < 20 ? cloth(top)(x, y) : skinF(x, y); }); }
    };
    arm(40, 16); arm(32, 48);
    // jambes (droite 0-16 x 16-32, gauche 16-32 x 48-64)
    const leg = (bx, by) => {
        fillR(R(bx + 4, by, bx + 8, by + 4), cloth(legs)); fillR(R(bx + 8, by, bx + 12, by + 4), M.leather([20, 20, 22], s));
        for (let i = 0; i < 4; i++) { const r = R(bx + i * 4, by + 4, bx + i * 4 + 4, by + 16); fillR(r, (x, y) => { const ly = y - (by + 4) * U; if (ly > 80) return M.leather(role === 'barman' ? [18, 18, 20] : [200, 40, 60], s)(x, y); if (role === 'dancer' && ly > 30) return skinF(x, y); return cloth(role === 'barman' ? [26, 26, 30] : legs)(x, y); }); }
    };
    leg(0, 16); leg(16, 48);
    return cv;
}

// ------------------------------------------------------------ objets
// skin fidèle : tenue et visage d'origine gardés (chaque variante reste distincte), agrandis ×8, tissu légèrement grainé hors tête
function skinFidele(img) {
    const cv = new Canvas(S, S), k = S / img.w;
    cv.fill((x, y) => { const sx = Math.floor(x / k), sy = Math.floor(y / k), o = (sy * img.w + sx) * 4; const a = img.px[o + 3]; if (a < 8) return null;
        const c = [img.px[o], img.px[o + 1], img.px[o + 2]]; if (sy < 16) return [...c, a];
        return [...mul(c, 0.95 + fbm(x / 6, y / 6, 7, 3) * 0.08 + (hash(x, y, 3) - 0.5) * 0.03), a]; });
    return cv;
}
function portrait(role, img) {
    const cv = new Canvas(S, S); const sk = skinFidele(img);
    // tête de face agrandie, avec volume
    const face = (x, y) => { const sx = Math.floor(64 + (x - 96) / 320 * 64), sy = Math.floor(64 + (y - 96) / 320 * 64); return sk.get(Math.max(64, Math.min(127, sx)), Math.max(64, Math.min(127, sy))).slice(0, 3); };
    cv.shape(sd.rect(96, 96, 416, 416, 24), (x, y) => mul(face(x, y), 1.05 - (y - 96) / 320 * 0.15 + (1 - (x - 96) / 320) * 0.06), {bevel: 26, shadow: 14});
    return cv;
}
function ticket() {
    const cv = new Canvas(S, S), s = 3;
    const f = sd.sub(sd.rect(40, 140, 472, 372, 10), sd.union(sd.circle(40, 256, 28), sd.circle(472, 256, 28)));
    cv.shape(f, M.paper([248, 214, 60], s), {bevel: 6, shadow: 10});
    cv.shape(sd.rect(40, 140, 472, 186), M.paint('#c81a22', s), {bbox: [40, 140, 472, 186]});
    text(cv, 'CINEMA', 256, 163, 26, [255, 255, 255], {weight: 0.17});
    text(cv, 'ENTREE', 220, 250, 50, [60, 30, 10], {weight: 0.18}); text(cv, 'N.0042', 220, 314, 24, [90, 60, 20], {weight: 0.15});
    for (let y = 196; y < 364; y += 14) cv.shape(sd.circle(380, y, 3), () => [180, 140, 30], {});
    return cv;
}
function abonnement() {
    const cv = new Canvas(S, S), s = 4;
    cv.shape(sd.rect(30, 110, 482, 402, 24), (x, y) => M.brushed(mix([200, 150, 40], [250, 220, 120], Math.max(0, 0.6 - Math.abs((x + y) / 900 - 0.5))), s)(x, y), {bevel: 8, shadow: 10});
    cv.shape(sd.rect(30, 300, 482, 340), () => [20, 20, 20], {}); text(cv, 'VIP', 140, 180, 56, [40, 30, 10], {weight: 0.2, bevel: 2});
    text(cv, 'ABONNEMENT', 300, 250, 24, [60, 40, 10], {weight: 0.15});
    cv.shape(sd.rect(330, 150, 440, 210, 8), (x, y) => M.brushed([230, 230, 235], s)(x, y), {bevel: 4});
    return cv;
}
function outil(kind) {
    const cv = new Canvas(S, S), s = kind.length;
    cv.shape(sd.seg(90, 440, 300, 230, 18), M.rubber([30, 30, 34], s), {bevel: 12, shadow: 8});
    cv.shape(sd.seg(110, 420, 160, 370, 20), M.plastic(kind === 'config' ? '#f0c020' : '#2a8ae0', s), {bevel: 10});
    if (kind === 'config') { cv.shape(sd.rect(270, 80, 450, 260, 20), M.plastic('#1a1a1c', s), {bevel: 14, shadow: 8}); ['#f04040', '#f0c040', '#40c060', '#4080f0', '#c050e0', '#40d0d0', '#f08030', '#f0f0f0', '#a0a0a0'].forEach((c, i) => cv.shape(sd.rect(290 + (i % 3) * 54, 100 + Math.floor(i / 3) * 54, 334 + (i % 3) * 54, 144 + Math.floor(i / 3) * 54, 6), M.plastic(c, s), {bevel: 6})); }
    else { cv.shape(sd.rect(280, 120, 430, 260, 18), M.plastic('#2a2a2e', s), {bevel: 12, shadow: 8}); cv.shape(sd.circle(355, 190, 44), (x, y) => mul([40, 40, 46], 0.7 + 0.5 * Math.hypot(x - 355, y - 190) / 44), {bevel: 8}); for (let i = 1; i < 4; i++) cv.shape(sd.ring(430, 190, 20 + i * 18, 26 + i * 18), (x, y) => x > 440 ? [60, 160, 255] : [0, 0, 0, 0], {bbox: [430, 100, 512, 280]}); }
    return cv;
}
function ivresse(w) { // icône d'effet 18x18 -> 144
    const cv = new Canvas(w, w), k = w / 18;
    cv.shape(sd.poly([[2 * k, 3 * k], [16 * k, 3 * k], [9 * k, 10 * k]]), (x, y) => y < 6 * k ? [190, 90, 220] : [230, 240, 250, 200], {bevel: k});
    cv.shape(sd.seg(9 * k, 10 * k, 9 * k, 15 * k, 0.8 * k), () => [220, 230, 240], {}); cv.shape(sd.rect(5.5 * k, 15 * k, 12.5 * k, 16 * k, 0.5 * k), () => [220, 230, 240], {});
    cv.shape(sd.circle(13 * k, 2.5 * k, 1.6 * k), () => [90, 200, 80], {bevel: k * 0.6});
    return cv;
}
function confetti() { const cv = new Canvas(S, S); cv.shape(sd.rect(96, 160, 416, 352, 12), (x, y) => mul([255, 255, 255], 0.85 + 0.2 * Math.sin(x / 50) + (hash(x >> 2, y >> 2, 1) - 0.5) * 0.05), {bevel: 14}); return cv; }

// micro : faces du modèle (64x256), dessinées par élément (manche, tête grillagée)
function micro(MOD, img) {
    const file = path.join(MOD, 'src/main/resources/assets/cinematv/models/item/microphone.json');
    const cv = new Canvas(512, 2048);
    const faces = L.modelFaces(file, () => true, 512).map(f => ({...f, r: [f.r[0], f.r[1] * 4, f.r[2], f.r[3] * 4]}));
    faces.forEach(f => { f.mat = f.from[1] >= 10 ? 'metal' : 'paint'; });
    paintFaces(cv, faces, r => L.meanColor(img, [r[0], r[1] / 4, r[2], r[3] / 4], 8), [[/.*/, (c, f, cc, s, [x0, y0, x1, y1]) => { if (f.from[1] >= 9) c.fill((x, y) => ((Math.floor(x / 4) + Math.floor(y / 4)) % 2 ? [40, 42, 46, 160] : null), x0, y0, x1, y1); }]], 9);
    return cv;
}

module.exports = function (MOD, SRC, save) {
    for (const n of Object.keys(DRINKS)) { save(bottle(n, false), 'item/drink/bottle_' + n); save(bottle(n, true), 'item/drink/bottle_' + n + '_empty'); }
    save(verre('flute'), 'item/drink/flute'); save(liquide('flute'), 'item/drink/flute_liquid');
    save(verre('glass'), 'item/drink/glass'); save(liquide('glass'), 'item/drink/glass_liquid');
    for (const role of ['barman', 'dancer']) for (let v = 0; v < 4; v++) save(skinFidele(L.readPng(path.join(SRC, `entity/npc/${role}_${v}.png`))), `entity/npc/${role}_${v}`);
    save(portrait('barman', L.readPng(path.join(SRC, 'entity/npc/barman_0.png'))), 'item/barman');
    save(portrait('dancer', L.readPng(path.join(SRC, 'entity/npc/dancer_0.png'))), 'item/dancer');
    save(ticket(), 'item/entry_ticket'); save(abonnement(), 'item/subscription_card');
    save(outil('config'), 'item/config_tool'); save(outil('sound'), 'item/sound_tool');
    save(micro(MOD, L.readPng(path.join(SRC, 'item/microphone.png'))), 'item/microphone');
    save(ivresse(144), 'mob_effect/drunk'); save(confetti(), 'particle/confetti');
};
