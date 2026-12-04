package fr.lapapeterie.qualite.client;

import com.mojang.blaze3d.platform.NativeImage;

/**
 * Fabrique une texture d'une autre qualité à partir de la texture livrée (moyenne, 64x64).
 * - plus petit : moyenne des pixels (alpha « découpé » gardé net) ;
 * - plus grand : Scale2x répété (bords lissés) puis grain fin + variations douces (détail en plus, raccord entre blocs gardé).
 * Les pixels sont lus en ABGR (NativeImage) ; les calculs traitent les 3 couleurs de la même façon.
 */
public final class TextureScaler {
    private TextureScaler() {}

    /** @return la nouvelle image, ou null si la taille ne change pas ou serait déraisonnable. */
    public static NativeImage scale(NativeImage src, double factor, long seed) {
        int w = src.getWidth(), h = src.getHeight();
        int tw = (int) Math.round(w * factor), th = (int) Math.round(h * factor);
        if (tw == w || tw < 1 || th < 1 || Math.max(tw, th) > 2048) return null;
        int[] px = read(src);
        if (factor < 1) return write(down(px, w, h, tw, th), tw, th);
        int cw = w, ch = h;
        int[] cur = px;
        while (cw < tw) {
            cur = scale2x(cur, cw, ch);
            cw *= 2;
            ch *= 2;
        }
        if (cw != tw) return null;
        detail(cur, cw, ch, (int) Math.round(factor), seed);
        return write(cur, cw, ch);
    }

    private static int[] read(NativeImage img) {
        int w = img.getWidth(), h = img.getHeight();
        int[] p = new int[w * h];
        for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) p[y * w + x] = img.getPixelRGBA(x, y);
        return p;
    }

    private static NativeImage write(int[] p, int w, int h) {
        NativeImage img = new NativeImage(w, h, false);
        for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) img.setPixelRGBA(x, y, p[y * w + x]);
        return img;
    }

    private static int[] down(int[] p, int w, int h, int tw, int th) {
        boolean binary = true;
        for (int c : p) {
            int a = c >>> 24;
            if (a != 0 && a != 255) { binary = false; break; }
        }
        int[] o = new int[tw * th];
        for (int y = 0; y < th; y++) for (int x = 0; x < tw; x++) {
            int x0 = x * w / tw, x1 = Math.max(x0 + 1, (x + 1) * w / tw);
            int y0 = y * h / th, y1 = Math.max(y0 + 1, (y + 1) * h / th);
            long sa = 0, s0 = 0, s1 = 0, s2 = 0;
            int n = 0;
            for (int yy = y0; yy < y1; yy++) for (int xx = x0; xx < x1; xx++) {
                int c = p[yy * w + xx], a = c >>> 24;
                sa += a;
                s0 += (long) (c & 255) * a;
                s1 += (long) (c >> 8 & 255) * a;
                s2 += (long) (c >> 16 & 255) * a;
                n++;
            }
            int a = (int) (sa / n);
            if (sa == 0) { o[y * tw + x] = 0; continue; }
            int c0 = (int) (s0 / sa), c1 = (int) (s1 / sa), c2 = (int) (s2 / sa);
            if (binary) a = a >= 128 ? 255 : 0;
            o[y * tw + x] = a << 24 | c2 << 16 | c1 << 8 | c0;
        }
        return o;
    }

    private static int[] scale2x(int[] s, int w, int h) {
        int ow = w * 2;
        int[] o = new int[ow * h * 2];
        for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
            int p = s[y * w + x];
            int A = s[Math.max(y - 1, 0) * w + x], B = s[y * w + Math.min(x + 1, w - 1)];
            int C = s[y * w + Math.max(x - 1, 0)], D = s[Math.min(y + 1, h - 1) * w + x];
            int e0 = p, e1 = p, e2 = p, e3 = p;
            if (A != D && C != B) {
                if (C == A) e0 = A;
                if (A == B) e1 = B;
                if (D == C) e2 = C;
                if (B == D) e3 = D;
            }
            int i = 2 * y * ow + 2 * x;
            o[i] = e0; o[i + 1] = e1; o[i + ow] = e2; o[i + ow + 1] = e3;
        }
        return o;
    }

    /** Grain + variations douces (bruit de valeur raccordable), plus marqués quand la texture grossit. */
    private static void detail(int[] p, int w, int h, int factor, long seed) {
        double fine = 0.022 + 0.008 * log2(factor);
        double soft = 0.03;
        int cell = Math.max(2, factor);
        for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
            int c = p[y * w + x];
            if ((c >>> 24) == 0) continue;
            double n = (hash(x, y, seed) - 0.5) * 2 * fine + (valueNoise(x, y, cell, w, h, seed ^ 0x9E3779B97F4A7C15L) - 0.5) * 2 * soft;
            double m = 1 + n;
            int c0 = clamp((c & 255) * m), c1 = clamp((c >> 8 & 255) * m), c2 = clamp((c >> 16 & 255) * m);
            p[y * w + x] = (c & 0xFF000000) | c2 << 16 | c1 << 8 | c0;
        }
    }

    private static double valueNoise(int x, int y, int cell, int w, int h, long seed) {
        int gw = Math.max(1, w / cell), gh = Math.max(1, h / cell);
        double fx = (double) x / cell, fy = (double) y / cell;
        int x0 = (int) Math.floor(fx), y0 = (int) Math.floor(fy);
        double tx = smooth(fx - x0), ty = smooth(fy - y0);
        double a = hash(Math.floorMod(x0, gw), Math.floorMod(y0, gh), seed), b = hash(Math.floorMod(x0 + 1, gw), Math.floorMod(y0, gh), seed);
        double c = hash(Math.floorMod(x0, gw), Math.floorMod(y0 + 1, gh), seed), d = hash(Math.floorMod(x0 + 1, gw), Math.floorMod(y0 + 1, gh), seed);
        return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
    }

    private static double smooth(double t) {
        return t * t * (3 - 2 * t);
    }

    private static double hash(int x, int y, long seed) {
        long z = seed + x * 0x632BE59BD9B4E019L + y * 0x85157AF5L;
        z = (z ^ (z >>> 30)) * 0xBF58476D1CE4E5B9L;
        z = (z ^ (z >>> 27)) * 0x94D049BB133111EBL;
        z ^= z >>> 31;
        return (z >>> 11) * 0x1.0p-53;
    }

    private static int clamp(double v) {
        return (int) Math.max(0, Math.min(255, Math.round(v)));
    }

    private static double log2(int v) {
        return Math.log(v) / Math.log(2);
    }
}
