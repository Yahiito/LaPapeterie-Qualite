package fr.lapapeterie.qualite.client.realistic;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;

/**
 * Niveau « Réaliste » : refait une texture de zéro en 512x512 (pour un bloc).
 * De l'original, on ne garde que le dessin : les zones (formes) et leur couleur.
 * Tout le reste est recalculé à la nouvelle résolution :
 *  - contours retracés en courbes lisses ;
 *  - matière choisie d'après le nom de la texture (bitume, béton, brique, bois, métal, verre, tissu, cuir,
 *    plastique, écran, peinture routière…), avec son relief propre (gravillons, veines, fibres, rayures…) ;
 *  - relief de chaque zone (biseau éclairé en haut à gauche, ombre dans les creux) ;
 *  - tout se raccorde d'un bloc à l'autre (bruits périodiques).
 * Code Java pur (pas de Minecraft) : pixels ARGB en entrée et en sortie.
 */
public final class RealisticEngine {
    public enum Material { ASPHALT, CONCRETE, BRICK, STONE, WOOD, METAL, GLASS, FABRIC, CURTAIN, LEATHER, PLASTIC, SCREEN, PAINT, GENERIC }

    private RealisticEngine() {}

    /** Choix de la matière d'après le chemin de la texture (et le mod). */
    public static Material classify(String modId, String path, boolean transparent) {
        String p = path.toLowerCase(Locale.ROOT);
        if (modId.contains("flenixroads")) {
            if (p.contains("roadblockconcrete")) return Material.CONCRETE;
            if (p.contains("roadblock")) return Material.ASPHALT;
            if (p.contains("sidewalk") || p.contains("kerb")) return Material.CONCRETE;
            if (p.contains("streetblocks")) return Material.BRICK;
            if (transparent && p.contains("/block/")) return Material.PAINT;
        }
        if (has(p, "asphalt", "tarmac", "bitume", "goudron")) return Material.ASPHALT;
        if (has(p, "concrete", "beton", "béton", "cement", "ciment", "sidewalk", "trottoir", "kerb")) return Material.CONCRETE;
        if (has(p, "brick", "brique", "paving", "pave")) return Material.BRICK;
        if (has(p, "stone", "pierre", "granite", "marble", "marbre", "cobble", "rail_bed", "ballast")) return Material.STONE;
        if (has(p, "curtain", "rideau")) return Material.CURTAIN;
        if (has(p, "velvet", "fabric", "cloth", "tissu", "carpet", "tapis", "wool", "laine", "seat", "siege", "sofa", "canape")) return Material.FABRIC;
        if (has(p, "leather", "cuir")) return Material.LEATHER;
        if (has(p, "glass", "verre", "vitre", "window", "fenetre", "bottle", "bouteille", "lens", "lentille")) return Material.GLASS;
        if (has(p, "screen", "ecran", "écran", "display", "monitor", "_tv", "tv_", "television", "led", "panel_on")) return Material.SCREEN;
        if (has(p, "wood", "bois", "plank", "oak", "spruce", "birch", "jungle", "acacia", "mangrove", "cherry", "crimson", "warped", "bamboo", "slat", "parquet", "chene", "sapin", "bouleau")) return Material.WOOD;
        if (has(p, "metal", "iron", "fer", "steel", "acier", "alu", "chrome", "silver", "argent", "gold", "copper", "cuivre", "fixture", "vent", "grille", "rail", "pipe", "tuyau", "cable", "wire", "pole", "poteau", "inox", "zinc")) return Material.METAL;
        if (has(p, "plastic", "plastique", "phone", "iphone", "printer", "imprimante", "pc_", "case", "body", "box", "airpods", "remote", "button", "bouton", "card", "carte", "jeton", "token", "chip")) return Material.PLASTIC;
        if (has(p, "door", "porte", "trapdoor")) return Material.WOOD;
        return Material.GENERIC;
    }

    private static boolean has(String p, String... k) {
        for (String s : k) if (p.contains(s)) return true;
        return false;
    }

    /**
     * @param px     pixels ARGB de la texture d'origine
     * @param tw     largeur voulue (la hauteur suit les proportions)
     * @return pixels ARGB tw x th, ou null si la texture ne s'y prête pas
     */
    public static int[] render(int[] px, int w, int h, int tw, String modId, String path) {
        if (w < 2 || h < 2 || tw <= w) return null;
        int th = (int) Math.round(tw * (double) h / w);
        boolean transparent = false;
        for (int c : px) if ((c >>> 24) < 16) { transparent = true; break; }
        Material mat = classify(modId, path, transparent);
        long seed = path.hashCode() * 0x9E3779B97F4A7C15L + modId.hashCode();
        Regions r = new Regions(px, w, h, seed);
        return new Painter(r, tw, th, mat, transparent, seed).paint();
    }

    /* ------------------------------------------------------------------ zones de l'original */

    static final class Regions {
        final int w, h, k;
        final int[] label, comp, src;
        final double[][] mean;
        final double[] compShift;
        final boolean[] recessed;

        Regions(int[] px, int w, int h, long seed) {
            this.w = w; this.h = h; this.src = px;
            label = new int[w * h];
            List<double[]> cl = new ArrayList<>();
            List<Integer> cnt = new ArrayList<>();
            for (int i = 0; i < px.length; i++) {
                int c = px[i], al = c >>> 24;
                if (al < 16) continue;
                double[] v = {c >> 16 & 255, c >> 8 & 255, c & 255, al};
                int best = -1; double bd = 1e18;
                for (int j = 0; j < cl.size(); j++) { double d = dist(v, cl.get(j)); if (d < bd) { bd = d; best = j; } }
                if (best < 0 || bd > 44 * 44) { cl.add(v.clone()); cnt.add(1); best = cl.size() - 1; }
                else { int n = cnt.get(best) + 1; cnt.set(best, n); double[] m = cl.get(best); for (int t = 0; t < 4; t++) m[t] += (v[t] - m[t]) / n; }
                label[i] = best + 1;
            }
            boolean opaque = true;
            for (int l : label) if (l == 0) { opaque = false; break; }
            boolean sizeOnly = false;
            if (opaque && cl.size() > 2) { // clair / sombre (Otsu) ; les couleurs franchement différentes gardent leur zone
                double[] lums = new double[px.length];
                for (int i = 0; i < px.length; i++) lums[i] = lum(px[i]);
                double t = otsu(lums);
                double[][] cm = new double[2][5];
                for (int i = 0; i < px.length; i++) { int c = px[i]; double[] m = cm[lums[i] > t ? 1 : 0]; m[0] += c >> 16 & 255; m[1] += c >> 8 & 255; m[2] += c & 255; m[3] += c >>> 24; m[4]++; }
                for (double[] m : cm) if (m[4] > 0) for (int q = 0; q < 4; q++) m[q] /= m[4];
                List<double[]> ncl = new ArrayList<>(List.of(cm[0], cm[1]));
                int[] remap = new int[cl.size() + 1];
                for (int j = 0; j < cl.size(); j++) if (Math.min(dist(cl.get(j), cm[0]), dist(cl.get(j), cm[1])) > 90 * 90) { ncl.add(cl.get(j)); remap[j + 1] = ncl.size(); }
                for (int i = 0; i < px.length; i++) label[i] = remap[label[i]] > 0 ? remap[label[i]] : (lums[i] > t ? 2 : 1);
                cl = ncl;
                sizeOnly = true;
            }
            k = cl.size() + 1;
            despeckle(cl, sizeOnly);
            // couleur de chaque zone = moyenne réelle de ses pixels
            mean = new double[k][4];
            double[] n = new double[k];
            for (int i = 0; i < px.length; i++) { int l = label[i]; if (l == 0) continue; int c = px[i]; mean[l][0] += c >> 16 & 255; mean[l][1] += c >> 8 & 255; mean[l][2] += c & 255; mean[l][3] += c >>> 24; n[l]++; }
            for (int l = 1; l < k; l++) for (int t = 0; t < 4; t++) mean[l][t] = n[l] > 0 ? mean[l][t] / n[l] : (t < 3 ? cl.get(l - 1)[t] : 255);
            // pièces (briques, lattes…) : chacune sa nuance
            comp = new int[w * h];
            Arrays.fill(comp, -1);
            int nc = 0;
            int[] stack = new int[w * h];
            for (int i = 0; i < w * h; i++) {
                if (comp[i] >= 0) continue;
                int sp = 0; stack[sp++] = i; comp[i] = nc;
                while (sp > 0) { int p = stack[--sp]; for (int q : nb(p)) if (comp[q] < 0 && label[q] == label[p]) { comp[q] = nc; stack[sp++] = q; } }
                nc++;
            }
            int[] perLabel = new int[k];
            boolean[] seen = new boolean[nc];
            for (int i = 0; i < w * h; i++) if (!seen[comp[i]]) { seen[comp[i]] = true; perLabel[label[i]]++; }
            compShift = new double[nc];
            for (int i = 0; i < w * h; i++) compShift[comp[i]] = perLabel[label[i]] >= 3 ? (Noise.hash(comp[i], 11, seed) - 0.5) * 0.16 : 0;
            // zone en creux : la plus sombre d'une texture opaque à plusieurs zones (joints, rainures)
            recessed = new boolean[k];
            if (opaque && k > 2) {
                int dark = 1;
                for (int l = 2; l < k; l++) if (lumOf(mean[l]) < lumOf(mean[dark])) dark = l;
                recessed[dark] = true;
            }
        }

        void despeckle(List<double[]> cl, boolean sizeOnly) {
            int limit = sizeOnly ? 2 : Math.max(3, w * h / 150);
            for (int iter = 0; iter < 3; iter++) {
                int[] cid = new int[w * h];
                Arrays.fill(cid, -1);
                int[] stack = new int[w * h];
                List<int[]> comps = new ArrayList<>();
                int[] members = new int[w * h];
                for (int i = 0; i < w * h; i++) {
                    if (cid[i] >= 0) continue;
                    int sp = 0, n = 0; stack[sp++] = i; cid[i] = comps.size();
                    while (sp > 0) { int p = stack[--sp]; members[n++] = p; for (int q : nb(p)) if (cid[q] < 0 && label[q] == label[p]) { cid[q] = comps.size(); stack[sp++] = q; } }
                    comps.add(Arrays.copyOf(members, n));
                }
                boolean changed = false;
                for (int[] c : comps) {
                    if (c.length > limit || label[c[0]] == 0) continue;
                    int[] votes = new int[k];
                    for (int p : c) for (int q : nb(p)) if (label[q] != label[p]) votes[label[q]]++;
                    int best = -1;
                    for (int l = 1; l < k; l++) if (best < 0 || votes[l] > votes[best]) best = l;
                    if (best <= 0 || votes[best] == 0 || votes[0] > votes[best]) continue;
                    if (!sizeOnly && dist(cl.get(label[c[0]] - 1), cl.get(best - 1)) > 75 * 75) continue;
                    for (int p : c) label[p] = best;
                    changed = true;
                }
                if (!changed) break;
            }
        }

        int[] nb(int p) {
            int x = p % w, y = p / w;
            return new int[]{y * w + (x + 1) % w, y * w + (x + w - 1) % w, ((y + 1) % h) * w + x, ((y + h - 1) % h) * w + x};
        }
    }

    /* ------------------------------------------------------------------ rendu */

    static final class Painter {
        final Regions r;
        final int tw, th;
        final Material mat;
        final boolean transparent;
        final long seed;
        final int[] lab;      // zone de chaque pixel de sortie
        final int[] comp;     // pièce d'origine la plus proche
        final float[] dist;   // distance au bord de la zone (px de sortie)

        Painter(Regions r, int tw, int th, Material mat, boolean transparent, long seed) {
            this.r = r; this.tw = tw; this.th = th; this.mat = mat; this.transparent = transparent; this.seed = seed;
            lab = new int[tw * th];
            comp = new int[tw * th];
            dist = new float[tw * th];
            trace();
            distance();
        }

        /** Contours lisses : chaque pixel prend la zone de plus fort poids Catmull-Rom (4x4 pixels d'origine). */
        void trace() {
            double sx = (double) r.w / tw, sy = (double) r.h / th;
            double[] score = new double[r.k];
            int[] cand = new int[16];
            for (int y = 0; y < th; y++) for (int x = 0; x < tw; x++) {
                double u = (x + 0.5) * sx - 0.5, v = (y + 0.5) * sy - 0.5;
                int x0 = (int) Math.floor(u), y0 = (int) Math.floor(v);
                double[] wx = cr(u - x0), wy = cr(v - y0);
                int nc = 0;
                for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) {
                    int l = r.label[Math.floorMod(y0 - 1 + j, r.h) * r.w + Math.floorMod(x0 - 1 + i, r.w)];
                    if (score[l] == 0 && !contains(cand, nc, l)) cand[nc++] = l;
                    score[l] += wx[i] * wy[j];
                }
                int best = cand[0]; double bs = -1e9;
                for (int c = 0; c < nc; c++) if (score[cand[c]] > bs) { bs = score[cand[c]]; best = cand[c]; }
                for (int c = 0; c < nc; c++) score[cand[c]] = 0;
                lab[y * tw + x] = best;
                int nx = Math.floorMod((int) Math.round(u), r.w), ny = Math.floorMod((int) Math.round(v), r.h);
                comp[y * tw + x] = r.label[ny * r.w + nx] == best ? r.comp[ny * r.w + nx] : -1;
            }
        }

        /** Distance (chanfrein 3-4) au bord de zone le plus proche, raccordée sur les bords de la texture. */
        void distance() {
            float inf = 1e9f;
            for (int y = 0; y < th; y++) for (int x = 0; x < tw; x++) {
                int i = y * tw + x, l = lab[i];
                boolean edge = lab[y * tw + (x + 1) % tw] != l || lab[y * tw + (x + tw - 1) % tw] != l
                        || lab[((y + 1) % th) * tw + x] != l || lab[((y + th - 1) % th) * tw + x] != l;
                dist[i] = edge ? 0 : inf;
            }
            for (int pass = 0; pass < 2; pass++) { // deux tours pour le raccord
                for (int y = 0; y < th; y++) for (int x = 0; x < tw; x++) {
                    int i = y * tw + x;
                    float d = dist[i];
                    d = Math.min(d, dist[y * tw + (x + tw - 1) % tw] + 1);
                    d = Math.min(d, dist[((y + th - 1) % th) * tw + x] + 1);
                    d = Math.min(d, dist[((y + th - 1) % th) * tw + (x + tw - 1) % tw] + 1.414f);
                    d = Math.min(d, dist[((y + th - 1) % th) * tw + (x + 1) % tw] + 1.414f);
                    dist[i] = d;
                }
                for (int y = th - 1; y >= 0; y--) for (int x = tw - 1; x >= 0; x--) {
                    int i = y * tw + x;
                    float d = dist[i];
                    d = Math.min(d, dist[y * tw + (x + 1) % tw] + 1);
                    d = Math.min(d, dist[((y + 1) % th) * tw + x] + 1);
                    d = Math.min(d, dist[((y + 1) % th) * tw + (x + 1) % tw] + 1.414f);
                    d = Math.min(d, dist[((y + 1) % th) * tw + (x + tw - 1) % tw] + 1.414f);
                    dist[i] = d;
                }
            }
        }

        double height(int x, int y, double bevel) {
            x = Math.floorMod(x, tw); y = Math.floorMod(y, th);
            int i = y * tw + x;
            if (lab[i] == 0) return 0;
            double t = Math.min(1, dist[i] / bevel);
            return t * t * (3 - 2 * t);
        }

        int[] paint() {
            int[] out = new int[tw * th];
            double unit = tw / 64.0;                       // pixels de sortie par « pixel de bloc » 64
            double bevel = Math.max(2, unit * 1.6);
            double keep = switch (mat) { case ASPHALT, CONCRETE, BRICK, PAINT -> 0.25; default -> 0.6; }; // part des nuances du dessin d'origine
            double sx = (double) r.w / tw, sy = (double) r.h / th;
            double reliefK = switch (mat) {
                case PAINT -> 0.10; case GLASS, SCREEN -> 0.18; case FABRIC, CURTAIN -> 0.22; default -> 0.42;
            };
            for (int y = 0; y < th; y++) for (int x = 0; x < tw; x++) {
                int i = y * tw + x, l = lab[i];
                if (l == 0) continue;
                double[] mc = r.mean[l];
                double uu = (x + 0.5) * sx - 0.5, vv = (y + 0.5) * sy - 0.5;
                int x0 = (int) Math.floor(uu), y0 = (int) Math.floor(vv);
                double[] wx = cr(uu - x0), wy = cr(vv - y0);
                double s0 = 0, s1 = 0, s2 = 0, sw = 0;
                for (int j = 0; j < 4; j++) for (int q = 0; q < 4; q++) {
                    int idx = Math.floorMod(y0 - 1 + j, r.h) * r.w + Math.floorMod(x0 - 1 + q, r.w);
                    if (r.label[idx] != l) continue;
                    double wt = Math.max(0, wx[q]) * Math.max(0, wy[j]);
                    int c = r.src[idx];
                    s0 += wt * (c >> 16 & 255); s1 += wt * (c >> 8 & 255); s2 += wt * (c & 255); sw += wt;
                }
                double[] base = sw > 1e-6 ? new double[]{mc[0] + (s0 / sw - mc[0]) * keep, mc[1] + (s1 / sw - mc[1]) * keep, mc[2] + (s2 / sw - mc[2]) * keep, mc[3]} : mc;
                int pc = comp[i];
                double shift = pc >= 0 ? r.compShift[pc] : 0;
                double[] m = material(x, y, unit);
                double mul = m[0] * (1 + shift);
                double alpha = base[3] * m[2];
                // relief : biseau éclairé en haut à gauche, creux ombrés
                boolean rec = r.recessed[l];
                double gx = height(x + 1, y, bevel) - height(x - 1, y, bevel), gy = height(x, y + 1, bevel) - height(x, y - 1, bevel);
                double light = rec ? 1 : 1 + reliefK * (gx + gy) * 0.5 * (bevel / 2);
                double ao = 0.80 + 0.20 * Math.min(1, dist[i] / (bevel * (rec ? 2.5 : 1.2)));
                if (mat == Material.PAINT) ao = 0.95 + 0.05 * Math.min(1, dist[i] / bevel);
                double f = mul * light * ao;
                double spec = m[1];
                int rr = cl(base[0] * f + spec * 255), gg = cl(base[1] * f + spec * 255), bb = cl(base[2] * f + spec * 255);
                int al = cl(alpha);
                if (al < 8) continue;
                out[i] = al << 24 | rr << 16 | gg << 8 | bb;
            }
            return out;
        }

        /** Détail de matière : {multiplicateur, reflet ajouté (0..1), facteur d'opacité}. */
        double[] material(int x, int y, double unit) {
            double u = (double) x / tw, v = (double) y / th; // 0..1, périodique
            long s = seed;
            double mul = 1, spec = 0, alpha = 1;
            switch (mat) {
                case ASPHALT -> {
                    double binder = Noise.fbm(u, v, 6, 4, s) - 0.5;
                    double[] wv = Noise.worley(u, v, (int) (tw / 7.0), s + 1);
                    double stoneR = 0.30 + 0.25 * Noise.hash((long) wv[2], 3, s);
                    double tone = 0.70 + 0.75 * Noise.hash((long) wv[2], 5, s);
                    mul = 1 + binder * 0.18 + (Noise.hash(x, y, s + 2) - 0.5) * 0.16;
                    if (wv[0] < stoneR) {
                        mul *= tone;
                        spec = Math.max(0, 0.10 * (1 - wv[0] / stoneR) - 0.04) * tone; // arête éclairée
                    }
                    double crack = Math.abs(Noise.fbm(u, v, 3, 5, s + 3) - 0.5);
                    if (crack < 0.008 && Noise.fbm(u, v, 2, 2, s + 4) > 0.55) mul *= 0.45;
                    if (Noise.fbm(u, v, 3, 3, s + 5) > 0.66) mul *= 0.82; // taches
                }
                case CONCRETE -> {
                    mul = 1 + (Noise.fbm(u, v, 4, 4, s) - 0.5) * 0.12 + (Noise.fbm(u, v, 32, 2, s + 1) - 0.5) * 0.06
                            + (Noise.hash(x, y, s + 2) - 0.5) * 0.07;
                    if (Noise.hash(x / 2, y / 2, s + 3) < 0.006) mul *= 0.55; // pores
                    double[] wv = Noise.worley(u, v, (int) (tw / 5.0), s + 4);
                    if (wv[0] < 0.18) mul *= 0.9 + 0.2 * Noise.hash((long) wv[2], 1, s);
                }
                case BRICK -> {
                    mul = 1 + (Noise.fbm(u, v, 8, 4, s) - 0.5) * 0.16 + (Noise.hash(x, y, s + 1) - 0.5) * 0.12;
                    double[] wv = Noise.worley(u, v, (int) (tw / 9.0), s + 2);
                    if (wv[0] < 0.22) mul *= 0.85 + 0.25 * Noise.hash((long) wv[2], 2, s);
                    if (Noise.hash(x / 3, y / 3, s + 3) < 0.01) mul *= 0.7;
                }
                case STONE -> {
                    mul = 1 + (Noise.fbm(u, v, 6, 5, s) - 0.5) * 0.18;
                    double fleck = Noise.hash(x, y, s + 1);
                    if (fleck < 0.08) mul *= 0.72; else if (fleck > 0.93) mul *= 1.25;
                    double vein = Math.abs(Noise.fbm(u, v, 2, 5, s + 2) - 0.5);
                    if (vein < 0.012) mul *= 0.8;
                }
                case WOOD -> {
                    boolean horiz = r.w > r.h;
                    double a = horiz ? v : u, b = horiz ? u : v;
                    double warp = Noise.fbm(u, v, 3, 3, s) * 6;
                    double rings = Math.sin((a * 26 + warp) * Math.PI * 2);
                    double fibre = Noise.fbm(horiz ? u * 0.25 : u * 16, horiz ? v * 16 : v * 0.25, 16, 3, s + 1) - 0.5;
                    mul = 1 + rings * 0.07 + fibre * 0.18 + (Noise.hash(x, y, s + 2) - 0.5) * 0.04;
                    if (Noise.fbm(u, v, 4, 3, s + 3) > 0.74) mul *= 0.85; // nœuds
                    double pore = Noise.hash((long) (a * tw), (long) (b * th / 6), s + 4);
                    if (pore < 0.03) mul *= 0.85;
                }
                case METAL -> {
                    double brushed = Noise.fbm(u * 0.02, v, 1, 1, s) * 0 + Noise.value(u * 4, v * 256, 4, 256, s) - 0.5;
                    mul = 1 + brushed * 0.08 + (Noise.fbm(u, v, 3, 3, s + 1) - 0.5) * 0.06;
                    double scratch = Math.abs(Noise.fbm(u + v * 0.3, v - u * 0.3, 4, 4, s + 2) - 0.5);
                    if (scratch < 0.004) spec += 0.10;
                    spec += 0.07 * Math.pow(Math.max(0, 1 - Math.abs((u + v) - 0.8) * 1.8), 2); // reflet
                }
                case GLASS -> {
                    mul = 1 + (Noise.fbm(u, v, 2, 3, s) - 0.5) * 0.05;
                    double band = Math.max(0, 1 - Math.abs((u - v) * 3 + 0.4) * 2.2);
                    spec = 0.16 * band * band + 0.05 * Math.max(0, 1 - Math.abs((u - v) * 3 - 0.9) * 6);
                    alpha = 1;
                }
                case FABRIC, CURTAIN -> {
                    double weave = Math.sin(x * Math.PI / Math.max(1.5, unit * 0.5)) * Math.sin(y * Math.PI / Math.max(1.5, unit * 0.5));
                    mul = 1 + weave * 0.05 + (Noise.fbm(u, v, 8, 3, s) - 0.5) * 0.10 + (Noise.hash(x, y, s + 1) - 0.5) * 0.06;
                    if (mat == Material.CURTAIN) mul *= 1 + 0.16 * Math.sin((u * 10 + Noise.fbm(u, v, 2, 2, s + 2) * 1.5) * Math.PI * 2); // plis
                }
                case LEATHER -> {
                    double[] wv = Noise.worley(u, v, (int) (tw / 3.0), s);
                    mul = 1 - Math.max(0, 0.10 - (wv[1] - wv[0]) * 0.5) + (Noise.fbm(u, v, 6, 3, s + 1) - 0.5) * 0.10;
                    spec = 0.03 * Math.max(0, 1 - Math.abs((u + v) - 0.7) * 2);
                }
                case PLASTIC -> {
                    mul = 1 + (Noise.fbm(u, v, 5, 3, s) - 0.5) * 0.035 + (Noise.hash(x, y, s + 1) - 0.5) * 0.02;
                    spec = 0.06 * Math.pow(Math.max(0, 1 - Math.abs((u + v) - 0.6) * 1.6), 2);
                }
                case SCREEN -> {
                    double cell = Math.max(2, unit * 0.75);
                    double grid = ((x % (int) Math.ceil(cell)) == 0 || (y % (int) Math.ceil(cell)) == 0) ? 0.93 : 1;
                    mul = grid * (1 + (Noise.fbm(u, v, 2, 2, s) - 0.5) * 0.03);
                    spec = 0.07 * Math.max(0, 1 - Math.abs((u - v) * 2.5 + 0.5) * 2.0);
                }
                case PAINT -> {
                    mul = 1 + (Noise.fbm(u, v, 12, 3, s) - 0.5) * 0.10 + (Noise.hash(x, y, s + 1) - 0.5) * 0.08;
                    if (Noise.hash(x, y, s + 2) < 0.012) spec = 0.22; // billes de verre
                    double wear = Noise.fbm(u, v, 5, 4, s + 3);
                    if (wear > 0.78) alpha = 0;                       // usure : le bitume réapparaît
                    else if (wear > 0.72) mul *= 0.85;                // bord d'usure sali
                    double chip = Noise.fbm(u, v, 24, 2, s + 4);
                    if (chip > 0.88) alpha = 0;
                }
                default -> {
                    mul = 1 + (Noise.fbm(u, v, 6, 4, s) - 0.5) * 0.07 + (Noise.hash(x, y, s + 1) - 0.5) * 0.045;
                    spec = 0.03 * Math.max(0, 1 - Math.abs((u + v) - 0.7) * 2);
                }
            }
            return new double[]{mul, spec, alpha};
        }
    }

    /* ------------------------------------------------------------------ outils */

    static double[] cr(double t) {
        double t2 = t * t, t3 = t2 * t;
        return new double[]{(-t3 + 2 * t2 - t) / 2, (3 * t3 - 5 * t2 + 2) / 2, (-3 * t3 + 4 * t2 + t) / 2, (t3 - t2) / 2};
    }

    static boolean contains(int[] a, int n, int v) { for (int i = 0; i < n; i++) if (a[i] == v) return true; return false; }
    static double dist(double[] a, double[] b) { double s = 0; for (int i = 0; i < 4; i++) s += (a[i] - b[i]) * (a[i] - b[i]); return s; }
    static double lum(int c) { return 0.299 * (c >> 16 & 255) + 0.587 * (c >> 8 & 255) + 0.114 * (c & 255); }
    static double lumOf(double[] m) { return 0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]; }
    static int cl(double v) { return (int) Math.max(0, Math.min(255, Math.round(v))); }

    static double otsu(double[] v) {
        int[] hist = new int[256];
        for (double x : v) hist[(int) Math.max(0, Math.min(255, x))]++;
        double sum = 0; for (int i = 0; i < 256; i++) sum += i * hist[i];
        double sumB = 0, best = -1; int wB = 0, th = 128;
        for (int i = 0; i < 256; i++) {
            wB += hist[i]; if (wB == 0) continue;
            int wF = v.length - wB; if (wF == 0) break;
            sumB += i * hist[i];
            double mB = sumB / wB, mF = (sum - sumB) / wF, between = (double) wB * wF * (mB - mF) * (mB - mF);
            if (between > best) { best = between; th = i; }
        }
        return th + 0.5;
    }
}
