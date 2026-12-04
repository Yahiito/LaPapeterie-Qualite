import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.File;
import java.nio.file.*;
import java.util.*;
import java.util.stream.*;

/**
 * Redessine les textures d'un mod La Papeterie à chaque niveau de qualité (16 à 512 px pour un bloc).
 * Au lieu d'agrandir les pixels, l'outil :
 *  1. découpe la texture d'origine en zones de couleur (peinture, fond, briques, joints…) ;
 *  2. retrace leurs contours en courbes lisses à la taille voulue (interpolation Catmull-Rom des zones) ;
 *  3. remplit chaque zone d'une matière fine à cette résolution (couleur moyenne, grain multi-échelle
 *     de même intensité que l'original, variation d'une pièce à l'autre, léger relief sur les bords).
 * Le résultat se raccorde d'un bloc à l'autre (calculs en boucle sur les bords).
 *
 * Source : la texture d'origine gardée dans lapapeterie_quality/very_low ou low.
 * Sorties : assets/... (Moyenne, 64) et lapapeterie_quality/<niveau>/... ; la texture d'origine n'est pas écrasée.
 * Usage : java tools/Redraw.java <dossier du mod> [exclure,motif,...]
 */
public class Redraw {
    static final String[] LEVELS = {"very_low", "low", "medium", "high", "very_high", "ultra"};
    static final int[] SIZES = {16, 32, 64, 128, 256, 512};

    public static void main(String[] a) throws Exception {
        Path res = Paths.get(a[0], "src/main/resources");
        List<String> skip = a.length > 1 ? Arrays.asList(a[1].split(",")) : List.of();
        // Sources : seulement les textures d'origine suivies par git (jamais une texture générée par un passage précédent)
        Set<String> tracked = new HashSet<>();
        Process git = new ProcessBuilder("git", "ls-files", "lapapeterie_quality").directory(res.toFile()).start();
        new String(git.getInputStream().readAllBytes(), "UTF-8").lines().forEach(tracked::add);
        git.waitFor();
        Map<String, Path> originals = new TreeMap<>();
        for (String lvl : new String[]{"low", "very_low"}) { // very_low gagne s'il existe (plus d'origine)
            Path base = res.resolve("lapapeterie_quality").resolve(lvl);
            if (!Files.isDirectory(base)) continue;
            try (Stream<Path> s = Files.walk(base)) {
                s.filter(p -> p.toString().endsWith(".png"))
                        .filter(p -> tracked.contains(res.relativize(p).toString().replace(File.separatorChar, '/')))
                        .forEach(p -> originals.put(base.relativize(p).toString().replace(File.separatorChar, '/'), p));
            }
        }
        int n = 0;
        for (Map.Entry<String, Path> e : originals.entrySet()) {
            String rel = e.getKey();
            if (skip.stream().anyMatch(rel::contains)) continue;
            Path def = res.resolve(rel);
            if (!Files.exists(def)) continue;
            BufferedImage src = ImageIO.read(e.getValue().toFile()), cur = ImageIO.read(def.toFile());
            if (src == null || cur == null) continue;
            int w = src.getWidth(), h = src.getHeight();
            int[] px = src.getRGB(0, 0, w, h, null, 0, w);
            Model m = new Model(px, w, h, rel.hashCode());
            for (int i = 0; i < LEVELS.length; i++) {
                int tw = (int) Math.round(cur.getWidth() * SIZES[i] / 64.0);
                if (tw == w || tw < 1 || tw > 2048) continue; // la texture d'origine sert telle quelle
                int th = Math.max(1, (int) Math.round(tw * (double) h / w));
                BufferedImage img = m.render(tw, th);
                Path out = LEVELS[i].equals("medium") ? def : res.resolve("lapapeterie_quality").resolve(LEVELS[i]).resolve(rel);
                if (originals.containsValue(out) || out.toAbsolutePath().normalize().equals(e.getValue().toAbsolutePath().normalize())) continue; // jamais sur une texture d'origine
                Files.createDirectories(out.getParent());
                ImageIO.write(img, "png", out.toFile());
                n++;
            }
        }
        System.out.println(a[0] + " : " + n + " textures redessinées (" + originals.size() + " sources)");
    }

    static final class Model {
        final int w, h, k;
        final int[] label, comp;
        final double[][] mean;     // r,g,b,a par zone
        final double[] grain;      // intensité du grain par zone (écart type relatif)
        final double[] compShift;  // variation de teinte par pièce
        final long seed;
        final int[] src;

        Model(int[] px, int w, int h, long seed) {
            this.w = w; this.h = h; this.seed = seed; this.src = px;
            label = new int[w * h];
            // 1. zones : regroupement glouton des couleurs proches (le bruit des originaux est fusionné)
            List<double[]> cl = new ArrayList<>();
            List<Integer> cnt = new ArrayList<>();
            for (int pass = 0; pass < 3; pass++) {
                List<double[]> sum = new ArrayList<>();
                for (int i = 0; i < cl.size(); i++) sum.add(new double[5]);
                for (int i = 0; i < px.length; i++) {
                    int c = px[i], al = c >>> 24;
                    if (al < 16) { label[i] = 0; continue; }
                    double[] v = {c >> 16 & 255, c >> 8 & 255, c & 255, al};
                    int best = -1; double bd = 1e18;
                    for (int j = 0; j < cl.size(); j++) { double d = dist(v, cl.get(j)); if (d < bd) { bd = d; best = j; } }
                    if (pass == 0 && (best < 0 || bd > 44 * 44)) {
                        cl.add(v.clone()); cnt.add(1); sum.add(new double[5]); best = cl.size() - 1;
                    } else if (pass == 0) { // moyenne mobile
                        int nn = cnt.get(best) + 1; cnt.set(best, nn);
                        double[] m = cl.get(best);
                        for (int t = 0; t < 4; t++) m[t] += (v[t] - m[t]) / nn;
                    }
                    label[i] = best + 1;
                    double[] s = sum.get(best);
                    for (int t = 0; t < 4; t++) s[t] += v[t];
                    s[4]++;
                }
                if (pass > 0) for (int j = 0; j < cl.size(); j++) { double[] s = sum.get(j); if (s[4] > 0) for (int t = 0; t < 4; t++) cl.get(j)[t] = s[t] / s[4]; }
            }
            // Textures opaques (pavés, briques, bitume…) : d'abord deux classes clair / sombre (seuil d'Otsu),
            // les couleurs vraiment différentes (logo, inscription) gardent leur propre zone.
            boolean opaque = true;
            for (int l : label) if (l == 0) { opaque = false; break; }
            boolean sizeOnly = false;
            if (opaque && cl.size() > 2) {
                double[] lums = new double[px.length];
                for (int i = 0; i < px.length; i++) lums[i] = lum(px[i] >> 16 & 255, px[i] >> 8 & 255, px[i] & 255);
                double t = otsu(lums);
                double[][] cm = new double[2][5];
                for (int i = 0; i < px.length; i++) {
                    int c = px[i]; double[] m = cm[lums[i] > t ? 1 : 0];
                    m[0] += c >> 16 & 255; m[1] += c >> 8 & 255; m[2] += c & 255; m[3] += c >>> 24; m[4]++;
                }
                for (double[] m : cm) if (m[4] > 0) for (int q = 0; q < 4; q++) m[q] /= m[4];
                List<double[]> ncl = new ArrayList<>();
                ncl.add(cm[0]); ncl.add(cm[1]);
                int[] remap = new int[cl.size() + 1];
                for (int j = 0; j < cl.size(); j++) {
                    if (Math.min(dist(cl.get(j), cm[0]), dist(cl.get(j), cm[1])) > 90 * 90) { ncl.add(cl.get(j)); remap[j + 1] = ncl.size(); }
                }
                for (int i = 0; i < px.length; i++) label[i] = remap[label[i]] > 0 ? remap[label[i]] : (lums[i] > t ? 2 : 1);
                cl = ncl;
                sizeOnly = true;
            }
            k = cl.size() + 1;
            despeckle(cl, sizeOnly);
            mean = new double[k][];
            mean[0] = new double[]{0, 0, 0, 0};
            for (int j = 1; j < k; j++) mean[j] = cl.get(j - 1);
            // grain : écart de luminosité des pixels d'une zone
            grain = new double[k];
            double[] n = new double[k];
            for (int i = 0; i < px.length; i++) {
                int l = label[i];
                if (l == 0) continue;
                int c = px[i];
                double lum = lum(c >> 16 & 255, c >> 8 & 255, c & 255), ml = lum(mean[l][0], mean[l][1], mean[l][2]);
                grain[l] += (lum - ml) * (lum - ml);
                n[l]++;
            }
            for (int l = 1; l < k; l++) {
                double ml = Math.max(20, lum(mean[l][0], mean[l][1], mean[l][2]));
                grain[l] = Math.min(0.16, Math.max(0.025, Math.sqrt(grain[l] / Math.max(1, n[l])) / ml));
            }
            // pièces (composantes connexes, bords raccordés) : chaque brique a sa teinte
            comp = new int[w * h];
            Arrays.fill(comp, -1);
            int nc = 0;
            int[] stack = new int[w * h];
            for (int i = 0; i < w * h; i++) {
                if (comp[i] >= 0) continue;
                int sp = 0; stack[sp++] = i; comp[i] = nc;
                while (sp > 0) {
                    int p = stack[--sp], x = p % w, y = p / w;
                    int[] nb = {y * w + (x + 1) % w, y * w + (x + w - 1) % w, ((y + 1) % h) * w + x, ((y + h - 1) % h) * w + x};
                    for (int q : nb) if (comp[q] < 0 && label[q] == label[p]) { comp[q] = nc; stack[sp++] = q; }
                }
                nc++;
            }
            int[] perLabel = new int[k];
            boolean[] seen = new boolean[nc];
            for (int i = 0; i < w * h; i++) if (!seen[comp[i]]) { seen[comp[i]] = true; perLabel[label[i]]++; }
            compShift = new double[nc];
            for (int i = 0; i < w * h; i++) {
                int l = label[i];
                compShift[comp[i]] = perLabel[l] >= 3 ? (hash(comp[i], 7, seed) - 0.5) * 0.12 : 0;
            }
        }

        /** Les petits îlots (≤ 3 px, ou ≤ 1/150 de l'image) entourés d'une autre couleur rejoignent la zone voisine. */
        void despeckle(List<double[]> cl, boolean sizeOnly) {
            int limit = sizeOnly ? 2 : Math.max(3, w * h / 150);
            for (int iter = 0; iter < 3; iter++) {
                int[] cid = new int[w * h];
                Arrays.fill(cid, -1);
                int[] stack = new int[w * h];
                List<int[]> comps = new ArrayList<>();
                for (int i = 0; i < w * h; i++) {
                    if (cid[i] >= 0) continue;
                    int sp = 0, n = 0; stack[sp++] = i; cid[i] = comps.size();
                    int[] members = new int[w * h];
                    while (sp > 0) {
                        int p = stack[--sp]; members[n++] = p;
                        for (int q : nb(p)) if (cid[q] < 0 && label[q] == label[p]) { cid[q] = comps.size(); stack[sp++] = q; }
                    }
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
                    if (!sizeOnly && dist(cl.get(label[c[0]] - 1), cl.get(best - 1)) > 75 * 75) continue; // couleur trop différente : vrai détail (joint, trait) // détail posé sur du vide : gardé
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

        BufferedImage render(int tw, int th) {
            BufferedImage img = new BufferedImage(tw, th, BufferedImage.TYPE_INT_ARGB);
            double sx = (double) w / tw, sy = (double) h / th;
            int octaves = Math.max(1, (int) Math.ceil(Math.log(1 / Math.min(sx, 1.0)) / Math.log(2)) + 2);
            double[] score = new double[k];
            int[] cand = new int[16];
            for (int y = 0; y < th; y++) for (int x = 0; x < tw; x++) {
                double u = (x + 0.5) * sx - 0.5, v = (y + 0.5) * sy - 0.5;
                int x0 = (int) Math.floor(u), y0 = (int) Math.floor(v);
                double fx = u - x0, fy = v - y0;
                double[] wx = cr(fx), wy = cr(fy);
                int nc = 0;
                for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) {
                    int l = label[Math.floorMod(y0 - 1 + j, h) * w + Math.floorMod(x0 - 1 + i, w)];
                    if (score[l] == 0 && !contains(cand, nc, l)) cand[nc++] = l;
                    score[l] += wx[i] * wy[j];
                }
                int best = cand[0]; double bs = -1e9;
                for (int c = 0; c < nc; c++) if (score[cand[c]] > bs) { bs = score[cand[c]]; best = cand[c]; }
                for (int c = 0; c < nc; c++) score[cand[c]] = 0;
                if (best == 0) continue;
                // couleur : nuances de l'original, interpolées seulement entre pixels de la même zone (bords nets)
                double cr0 = 0, cg0 = 0, cb0 = 0, cw = 0;
                for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) {
                    int idx = Math.floorMod(y0 - 1 + j, h) * w + Math.floorMod(x0 - 1 + i, w);
                    if (label[idx] != best) continue;
                    double wt = Math.max(0, wx[i]) * Math.max(0, wy[j]);
                    int sc = src[idx];
                    cr0 += wt * (sc >> 16 & 255); cg0 += wt * (sc >> 8 & 255); cb0 += wt * (sc & 255); cw += wt;
                }
                double[] mc = mean[best];
                double keep = 0.7;
                double[] base = cw > 1e-6
                        ? new double[]{mc[0] + (cr0 / cw - mc[0]) * keep, mc[1] + (cg0 / cw - mc[1]) * keep, mc[2] + (cb0 / cw - mc[2]) * keep}
                        : new double[]{mc[0], mc[1], mc[2]};
                // matière : grain multi-échelle dans l'espace de la texture d'origine (raccordable)
                double g = 0, amp = 1, norm = 0;
                for (int o = 1; o < octaves + 1; o++) { // seulement plus fin que l'original
                    double f = Math.pow(2, o);
                    g += amp * (vnoise((u + 0.5) * f, (v + 0.5) * f, (int) (w * f), (int) (h * f), seed + o * 1013) - 0.5);
                    norm += amp;
                    amp *= 0.62;
                }
                g = g / norm * 2 * 1.4;
                double edge = 0.90 + 0.10 * smooth(clamp01((bs - 0.45) / 0.5)); // relief : bords un peu plus sombres
                double mul = (1 + g * grain[best]) * edge;
                int r = cl(base[0] * mul), gg = cl(base[1] * mul), b = cl(base[2] * mul), al = cl(mc[3]);
                img.setRGB(x, y, al << 24 | r << 16 | gg << 8 | b);
            }
            return img;
        }

        double vnoise(double x, double y, int pw, int ph, long s) {
            int x0 = (int) Math.floor(x), y0 = (int) Math.floor(y);
            double tx = smooth(x - x0), ty = smooth(y - y0);
            pw = Math.max(1, pw); ph = Math.max(1, ph);
            double a = hash(Math.floorMod(x0, pw), Math.floorMod(y0, ph), s), b = hash(Math.floorMod(x0 + 1, pw), Math.floorMod(y0, ph), s);
            double c = hash(Math.floorMod(x0, pw), Math.floorMod(y0 + 1, ph), s), d = hash(Math.floorMod(x0 + 1, pw), Math.floorMod(y0 + 1, ph), s);
            return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
        }
    }

    /** Fichier de lapapeterie_quality suivi par git = texture d'origine ou faite à la main : on n'y touche pas. */
    static boolean isOriginal(Path res, Path f) {
        if (!f.startsWith(res.resolve("lapapeterie_quality"))) return false;
        try {
            Process p = new ProcessBuilder("git", "ls-files", "--error-unmatch", f.toAbsolutePath().toString()).directory(res.toFile()).redirectErrorStream(true).start();
            p.getInputStream().readAllBytes();
            return p.waitFor() == 0;
        } catch (Exception ex) {
            return false;
        }
    }

    /** Seuil d'Otsu sur la luminosité (0-255). */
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

    static double[] cr(double t) { // poids Catmull-Rom
        double t2 = t * t, t3 = t2 * t;
        return new double[]{(-t3 + 2 * t2 - t) / 2, (3 * t3 - 5 * t2 + 2) / 2, (-3 * t3 + 4 * t2 + t) / 2, (t3 - t2) / 2};
    }

    static boolean contains(int[] a, int n, int v) { for (int i = 0; i < n; i++) if (a[i] == v) return true; return false; }
    static double dist(double[] a, double[] b) { double s = 0; for (int i = 0; i < 4; i++) s += (a[i] - b[i]) * (a[i] - b[i]); return s; }
    static double lum(double r, double g, double b) { return 0.299 * r + 0.587 * g + 0.114 * b; }
    static double smooth(double t) { return t * t * (3 - 2 * t); }
    static double clamp01(double t) { return Math.max(0, Math.min(1, t)); }
    static int cl(double v) { return (int) Math.max(0, Math.min(255, Math.round(v))); }

    static double hash(long x, long y, long seed) {
        long z = seed + x * 0x632BE59BD9B4E019L + y * 0x85157AF5L;
        z = (z ^ (z >>> 30)) * 0xBF58476D1CE4E5B9L; z = (z ^ (z >>> 27)) * 0x94D049BB133111EBL; z ^= z >>> 31;
        return (z >>> 11) * 0x1.0p-53;
    }
}
