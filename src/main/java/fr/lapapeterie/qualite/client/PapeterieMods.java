package fr.lapapeterie.qualite.client;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Stream;

/** Les mods « La Papeterie - … » installés qui ont des textures. */
public final class PapeterieMods {
    /** Un mod : son id, son nom, sa version, la racine de ses fichiers et ses espaces de noms (assets/<ns>/textures). */
    public record Entry(String modId, String name, String version, Path root, List<String> namespaces) {}

    private static List<Entry> cache;

    private PapeterieMods() {}

    public static synchronized List<Entry> all() {
        if (cache != null) return cache;
        List<Entry> list = new ArrayList<>();
        for (Platform.Mod m : Platform.get().mods()) {
            // nom affiché « La Papeterie - ... » ou identifiant lapapeterie_... (MTR s'affiche « lapapeterie_mtr »)
            if (!(m.name().startsWith("La Papeterie") || m.id().startsWith("lapapeterie_")) || m.id().equals(QualityPack.ID)) continue;
            Path assets = m.assets();
            if (assets == null || !Files.isDirectory(assets)) continue;
            List<String> ns = new ArrayList<>();
            try (Stream<Path> s = Files.list(assets)) {
                s.filter(p -> Files.isDirectory(p.resolve("textures"))).forEach(p -> ns.add(name(p)));
            } catch (IOException ignored) {
            }
            if (ns.isEmpty()) continue;
            list.add(new Entry(m.id(), m.name(), m.version(), assets.getParent(), ns));
        }
        java.text.Collator col = java.text.Collator.getInstance(java.util.Locale.FRENCH);
        list.sort(Comparator.comparing(Entry::name, col));
        cache = List.copyOf(list);
        return cache;
    }

    static String name(Path p) {
        String n = p.getFileName().toString();
        return n.endsWith("/") ? n.substring(0, n.length() - 1) : n;
    }
}
