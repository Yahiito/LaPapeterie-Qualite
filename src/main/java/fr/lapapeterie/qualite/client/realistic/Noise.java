package fr.lapapeterie.qualite.client.realistic;

/** Bruits périodiques (coordonnées 0..1 qui se raccordent) pour les matières réalistes. */
final class Noise {
    private Noise() {}

    static double hash(long x, long y, long seed) {
        long z = seed + x * 0x632BE59BD9B4E019L + y * 0x85157AF5L;
        z = (z ^ (z >>> 30)) * 0xBF58476D1CE4E5B9L;
        z = (z ^ (z >>> 27)) * 0x94D049BB133111EBL;
        z ^= z >>> 31;
        return (z >>> 11) * 0x1.0p-53;
    }

    /** Bruit de valeur, px x py cellules sur la texture, périodique. */
    static double value(double u, double v, int px, int py, long seed) {
        px = Math.max(1, px); py = Math.max(1, py);
        double x = u * px, y = v * py;
        int x0 = (int) Math.floor(x), y0 = (int) Math.floor(y);
        double tx = x - x0, ty = y - y0;
        tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
        double a = hash(Math.floorMod(x0, px), Math.floorMod(y0, py), seed), b = hash(Math.floorMod(x0 + 1, px), Math.floorMod(y0, py), seed);
        double c = hash(Math.floorMod(x0, px), Math.floorMod(y0 + 1, py), seed), d = hash(Math.floorMod(x0 + 1, px), Math.floorMod(y0 + 1, py), seed);
        return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
    }

    /** Somme de plusieurs échelles (cells cellules à la plus grosse), entre 0 et 1. */
    static double fbm(double u, double v, int cells, int octaves, long seed) {
        double sum = 0, amp = 1, norm = 0;
        int c = Math.max(1, cells);
        for (int o = 0; o < octaves; o++) {
            sum += amp * value(u, v, c, c, seed + o * 7919L);
            norm += amp;
            amp *= 0.5;
            c *= 2;
        }
        return sum / norm;
    }

    /** Cellules de Worley périodiques : {distance au 1er point, au 2e, numéro de la cellule du 1er}, en unités de cellule. */
    static double[] worley(double u, double v, int cells, long seed) {
        cells = Math.max(1, cells);
        double x = u * cells, y = v * cells;
        int cx = (int) Math.floor(x), cy = (int) Math.floor(y);
        double f1 = 9, f2 = 9;
        long id = 0;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
            int gx = cx + i, gy = cy + j;
            int wx = Math.floorMod(gx, cells), wy = Math.floorMod(gy, cells);
            double fx = gx + hash(wx, wy, seed), fy = gy + hash(wx, wy, seed + 1);
            double d = Math.hypot(fx - x, fy - y);
            if (d < f1) { f2 = f1; f1 = d; id = (long) wy * cells + wx; }
            else if (d < f2) f2 = d;
        }
        return new double[]{f1, f2, id};
    }
}
