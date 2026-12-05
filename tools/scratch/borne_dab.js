// Texture 64x64 de la borne distributeur de billets (Économie) : atlas utilisé par models/block/borne_dab*.json
// A (0,0)-(32,32) tôle grise ; B (32,0)-(64,28) façade écran, (32,28)-(64,32) bandeau « EN SERVICE » ;
// C (0,32)-(32,48) fentes carte/billets, (0,48)-(32,64) caisson bas ; D (32,32)-(64,48) clavier sur la tablette.
const {Canvas, col, hash, writePng} = require('./lib');
const out = process.argv[2];
const cv = new Canvas(64, 64);
const R = (x0, y0, x1, y1, c) => cv.fill(() => col(c), x0, y0, x1, y1);
const metal = (x0, y0, x1, y1, base) => cv.fill((x, y) => { const k = 0.94 + 0.08 * hash(x | 0, y | 0); const c = col(base); return [c[0] * k, c[1] * k, c[2] * k, 255]; }, x0, y0, x1, y1);
// A
metal(0, 0, 32, 32, '#C9CCD0'); R(0, 31, 32, 32, '#9EA2A8'); R(0, 0, 32, 1, '#E2E4E7');
// B façade écran
metal(32, 0, 64, 28, '#C3C6CB');
R(36, 3, 60, 19, '#2A2E34'); R(37, 4, 59, 18, '#2F6FD0');                 // cadre + écran
cv.fill((x, y) => [60, 130, 230, 255 * (y < 8 ? 0.35 : 0.12)], 37, 4, 59, 18);
R(39, 7, 53, 8, '#E8F0FF'); R(39, 10, 49, 11, '#BFD3F5'); R(45, 13, 51, 16, '#8FB4EC'); // texte et carte à l'écran
for (const yy of [6, 9, 12, 15]) { R(34, yy, 36, yy + 1.5, '#55595F'); R(60, yy, 62, yy + 1.5, '#55595F'); } // touches de côté
R(36, 21, 60, 22, '#9EA2A8'); R(44, 23, 52, 24, '#2A2E34');               // fente reçu
R(32, 28, 64, 32, '#2E3A33'); R(40, 29, 56, 31, '#6FC487');                // bandeau « en service »
// C fentes
metal(0, 32, 32, 48, '#C3C6CB');
R(19, 34, 26, 40, '#1F2326'); R(20, 35, 25, 39, '#39D46A'); R(21, 36.5, 24, 37.5, '#0E1A10'); // lecteur de carte vert
R(4, 42, 22, 46, '#6E7278'); R(5, 43, 21, 45, '#1A1C1F');                 // sortie des billets
R(4, 35, 15, 36, '#2A2E34'); R(4, 38, 12, 39, '#2A2E34');                  // étiquettes
// C caisson bas
metal(0, 48, 32, 64, '#C6C9CE'); R(0, 48, 32, 49, '#9EA2A8'); R(3, 52, 11, 53.5, '#8A8E94'); R(4, 52.5, 10, 53, '#E8EAEC'); // poignée
R(25, 52, 27, 54, '#6E7278');                                             // serrure
// D clavier
metal(32, 32, 64, 48, '#BFC2C7');
R(40, 34, 56, 46, '#8F949A');
for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    const k = c === 3 ? ['#D64040', '#E0C040', '#3FAE5A', '#8F949A'][r] : '#D9DCE0';
    R(41 + c * 4, 35 + r * 2.75, 44 + c * 4, 37 + r * 2.75, k);
}
writePng(out, 64, 64, cv.px);
