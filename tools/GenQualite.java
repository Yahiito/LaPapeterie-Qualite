import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.nio.file.*;
import java.util.*;
import java.util.stream.*;

/**
 * Fabrique à l'avance les 6 niveaux de qualité d'un mod La Papeterie, dans
 * src/main/resources/lapapeterie_quality/<niveau>/assets/<ns>/textures/... (mêmes calculs que le mod Qualité).
 * Un fichier déjà présent (texture d'origine, texture faite à la main) n'est jamais écrasé.
 * Usage : java tools/GenQualite.java <dossier du mod> [dossier de sortie]
 */
public class GenQualite {
    static final String[] LEVELS = {"very_low", "low", "high", "very_high", "ultra"};
    static final int[] SIZES = {16, 32, 128, 256, 512};
    static final Set<String> FOLDERS = Set.of("block", "blocks", "item", "items", "entity", "particle", "vehicle", "models");

    public static void main(String[] a) throws Exception {
        Path res = Paths.get(a[0], "src/main/resources");
        if (a.length > 1 && a[1].equals("--medium")) { medium(res); return; }
        Path out = a.length > 1 ? Paths.get(a[1]) : res.resolve("lapapeterie_quality");
        Path assets = res.resolve("assets");
        List<Path> pngs;
        try (Stream<Path> s = Files.walk(assets)) {
            pngs = s.filter(p -> p.toString().endsWith(".png")).filter(p -> {
                String[] r = assets.relativize(p).toString().replace(java.io.File.separatorChar, '/').split("/");
                return r.length >= 4 && r[1].equals("textures") && FOLDERS.contains(r[2]);
            }).collect(Collectors.toList());
        }
        int made = 0, kept = 0;
        for (Path p : pngs) {
            String rel = res.relativize(p).toString().replace(java.io.File.separatorChar, '/');
            String path = rel.substring(rel.indexOf("/textures/") + 1);
            BufferedImage src = null;
            for (int i = 0; i < LEVELS.length; i++) {
                Path dst = out.resolve(LEVELS[i]).resolve(rel);
                if (Files.exists(dst) || Files.exists(res.resolve("lapapeterie_quality").resolve(LEVELS[i]).resolve(rel))) { kept++; continue; }
                if (src == null) src = ImageIO.read(p.toFile());
                if (src == null) break;
                BufferedImage img = scale(src, SIZES[i] / 64.0, path.hashCode());
                if (img == null) continue;
                Files.createDirectories(dst.getParent());
                ImageIO.write(img, "png", dst.toFile());
                made++;
            }
        }
        System.out.println(a[0] + " : " + made + " textures créées, " + kept + " déjà présentes");
    }

    /**
     * --medium : refait la texture par défaut (64x64) depuis la texture d'origine gardée dans
     * lapapeterie_quality/very_low ou low (agrandissement + détail), au lieu d'un simple agrandissement.
     */
    static void medium(Path res) throws Exception {
        int n = 0;
        for (String lvl : new String[]{"very_low", "low"}) {
            Path base = res.resolve("lapapeterie_quality").resolve(lvl);
            if (!Files.isDirectory(base)) continue;
            List<Path> list;
            try (Stream<Path> s = Files.walk(base)) { list = s.filter(p -> p.toString().endsWith(".png")).collect(Collectors.toList()); }
            for (Path orig : list) {
                String rel = base.relativize(orig).toString().replace(java.io.File.separatorChar, '/');
                Path def = res.resolve(rel);
                if (!Files.exists(def)) continue;
                BufferedImage o = ImageIO.read(orig.toFile()), d = ImageIO.read(def.toFile());
                if (o == null || d == null || o.getWidth() >= d.getWidth()) continue;
                BufferedImage img = scale(o, d.getWidth() / (double) o.getWidth(), rel.substring(rel.indexOf("/textures/") + 1).hashCode());
                if (img == null) continue;
                ImageIO.write(img, "png", def.toFile());
                n++;
            }
        }
        System.out.println(res + " : " + n + " textures moyennes refaites avec détail");
    }

    static BufferedImage scale(BufferedImage s, double factor, long seed) {
        int w = s.getWidth(), h = s.getHeight();
        int tw = (int) Math.round(w * factor), th = (int) Math.round(h * factor);
        if (tw == w || tw < 1 || th < 1 || Math.max(tw, th) > 2048) return null;
        int[] px = s.getRGB(0, 0, w, h, null, 0, w);
        int[] o;
        if (factor < 1) o = down(px, w, h, tw, th);
        else {
            int cw = w, ch = h;
            o = px;
            while (cw < tw) { o = scale2x(o, cw, ch); cw *= 2; ch *= 2; }
            if (cw != tw) return null;
            detail(o, cw, ch, (int) Math.round(factor), seed);
        }
        BufferedImage img = new BufferedImage(tw, th, BufferedImage.TYPE_INT_ARGB);
        img.setRGB(0, 0, tw, th, o, 0, tw);
        return img;
    }

    static int[] down(int[] p, int w, int h, int tw, int th) {
        boolean binary = true;
        for (int c : p) { int a = c >>> 24; if (a != 0 && a != 255) { binary = false; break; } }
        int[] o = new int[tw * th];
        for (int y = 0; y < th; y++) for (int x = 0; x < tw; x++) {
            int x0 = x * w / tw, x1 = Math.max(x0 + 1, (x + 1) * w / tw), y0 = y * h / th, y1 = Math.max(y0 + 1, (y + 1) * h / th);
            long sa = 0, s0 = 0, s1 = 0, s2 = 0; int n = 0;
            for (int yy = y0; yy < y1; yy++) for (int xx = x0; xx < x1; xx++) {
                int c = p[yy * w + xx], a = c >>> 24;
                sa += a; s0 += (long) (c & 255) * a; s1 += (long) (c >> 8 & 255) * a; s2 += (long) (c >> 16 & 255) * a; n++;
            }
            if (sa == 0) continue;
            int a = (int) (sa / n);
            if (binary) a = a >= 128 ? 255 : 0;
            o[y * tw + x] = a << 24 | (int) (s2 / sa) << 16 | (int) (s1 / sa) << 8 | (int) (s0 / sa);
        }
        return o;
    }

    static int[] scale2x(int[] s, int w, int h) {
        int ow = w * 2; int[] o = new int[ow * h * 2];
        for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
            int p = s[y * w + x];
            int A = s[Math.max(y - 1, 0) * w + x], B = s[y * w + Math.min(x + 1, w - 1)], C = s[y * w + Math.max(x - 1, 0)], D = s[Math.min(y + 1, h - 1) * w + x];
            int e0 = p, e1 = p, e2 = p, e3 = p;
            if (A != D && C != B) { if (C == A) e0 = A; if (A == B) e1 = B; if (D == C) e2 = C; if (B == D) e3 = D; }
            int i = 2 * y * ow + 2 * x;
            o[i] = e0; o[i + 1] = e1; o[i + ow] = e2; o[i + ow + 1] = e3;
        }
        return o;
    }

    static void detail(int[] p, int w, int h, int factor, long seed) {
        double fine = 0.022 + 0.008 * Math.log(factor) / Math.log(2), soft = 0.03;
        int cell = Math.max(2, factor);
        for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
            int c = p[y * w + x];
            if ((c >>> 24) == 0) continue;
            double m = 1 + (hash(x, y, seed) - 0.5) * 2 * fine + (vnoise(x, y, cell, w, h, seed ^ 0x9E3779B97F4A7C15L) - 0.5) * 2 * soft;
            p[y * w + x] = (c & 0xFF000000) | cl((c >> 16 & 255) * m) << 16 | cl((c >> 8 & 255) * m) << 8 | cl((c & 255) * m);
        }
    }

    static double vnoise(int x, int y, int cell, int w, int h, long seed) {
        int gw = Math.max(1, w / cell), gh = Math.max(1, h / cell);
        double fx = (double) x / cell, fy = (double) y / cell;
        int x0 = (int) Math.floor(fx), y0 = (int) Math.floor(fy);
        double tx = sm(fx - x0), ty = sm(fy - y0);
        double a = hash(Math.floorMod(x0, gw), Math.floorMod(y0, gh), seed), b = hash(Math.floorMod(x0 + 1, gw), Math.floorMod(y0, gh), seed);
        double c = hash(Math.floorMod(x0, gw), Math.floorMod(y0 + 1, gh), seed), d = hash(Math.floorMod(x0 + 1, gw), Math.floorMod(y0 + 1, gh), seed);
        return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
    }

    static double sm(double t) { return t * t * (3 - 2 * t); }

    static double hash(int x, int y, long seed) {
        long z = seed + x * 0x632BE59BD9B4E019L + y * 0x85157AF5L;
        z = (z ^ (z >>> 30)) * 0xBF58476D1CE4E5B9L; z = (z ^ (z >>> 27)) * 0x94D049BB133111EBL; z ^= z >>> 31;
        return (z >>> 11) * 0x1.0p-53;
    }

    static int cl(double v) { return (int) Math.max(0, Math.min(255, Math.round(v))); }
}
