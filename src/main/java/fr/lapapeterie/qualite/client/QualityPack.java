package fr.lapapeterie.qualite.client;

import com.mojang.blaze3d.platform.NativeImage;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.packs.PackResources;
import net.minecraft.server.packs.PackType;
import net.minecraft.server.packs.metadata.MetadataSectionSerializer;
import net.minecraft.server.packs.metadata.pack.PackMetadataSection;
import net.minecraft.server.packs.resources.IoSupplier;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import java.util.stream.Stream;
import java.util.zip.CRC32;

/**
 * Pack interne, toujours actif : pour chaque mod La Papeterie dont la qualité n'est pas « Moyenne »,
 * il remplace ses textures (blocs, objets, entités, particules, véhicules) par :
 * 1. le fichier fourni par le mod dans lapapeterie_quality/<niveau>/assets/... s'il existe (texture faite à la main) ;
 * 2. sinon une version générée depuis la texture livrée, gardée en cache dans lapapeterie_qualite_cache/.
 */
public class QualityPack implements PackResources {
    public static final String ID = "lapapeterie_qualite";
    private static final Set<String> FOLDERS = Set.of("block", "blocks", "item", "items", "entity", "particle", "vehicle", "models", "clothing");

    private record Src(PapeterieMods.Entry mod, Quality quality) {}

    private final Map<String, Src> byNamespace = new HashMap<>();

    /** Le pack tel qu'il est ajouté au dépôt des packs de ressources du client (null si illisible). */
    public static net.minecraft.server.packs.repository.Pack create() {
        return net.minecraft.server.packs.repository.Pack.readMetaAndCreate(ID, Component.literal("La Papeterie - Qualité"), true,
                id -> new QualityPack(), PackType.CLIENT_RESOURCES, net.minecraft.server.packs.repository.Pack.Position.TOP,
                net.minecraft.server.packs.repository.PackSource.BUILT_IN);
    }

    public QualityPack() {
        AtlasGuard.reloadStarted();
        for (PapeterieMods.Entry e : PapeterieMods.all()) {
            Quality q = QualityConfig.effective(e.modId());
            if (q == Quality.MEDIUM) continue;
            for (String ns : e.namespaces()) byNamespace.put(ns, new Src(e, q));
        }
    }

    private static boolean eligible(String path) {
        if (!path.startsWith("textures/") || !(path.endsWith(".png") || path.endsWith(".png.mcmeta"))) return false;
        String[] parts = path.split("/");
        return parts.length >= 3 && FOLDERS.contains(parts[1]);
    }

    /** Fichier fourni par le mod pour ce niveau (ou son niveau de repli), sinon null. */
    private static Path provided(Src src, String ns, String path) {
        for (Quality q = src.quality(); q != null; q = q.fallback()) {
            Path p = src.mod().root().resolve("lapapeterie_quality").resolve(q.id).resolve("assets").resolve(ns).resolve(path);
            if (Files.isRegularFile(p)) return p;
        }
        return null;
    }

    /** Variantes « Réaliste » des surfaces (asphalte, béton, pavés, pierre) : <texture>__rv1..7.png. */
    static final int VARIANTS = 7;
    private static final java.util.regex.Pattern VARIANT = java.util.regex.Pattern.compile("(.*)__rv([0-9])[.]png");

    /** Variantes actives en Réaliste, ou au niveau maximal d'un mod plafonné à Très haute (FlenixRoads). */
    private static boolean variants(Src src) {
        Quality q = src.quality();
        return q == Quality.REALISTIC || (q == Quality.VERY_HIGH && Quality.maxFor(src.mod().modId()) == Quality.VERY_HIGH);
    }

    static boolean varied(String modId, String path) {
        if (!path.startsWith("textures/block")) return false;
        var m = fr.lapapeterie.qualite.client.realistic.RealisticEngine.classify(modId, path, false);
        return switch (m) { case ASPHALT, CONCRETE, BRICK, STONE -> true; default -> false; };
    }

    private IoSupplier<InputStream> supplier(Src src, String ns, String path) {
        var vm = VARIANT.matcher(path);
        if (vm.matches()) {
            String basePath = vm.group(1) + ".png";
            int n = vm.group(2).charAt(0) - 48;
            if (!variants(src) || n < 1 || n > VARIANTS) return null;
            // variante dessinée à la main (lapapeterie_quality/realistic/...__rvN.png) en priorité
            Path ownV = src.mod().root().resolve("lapapeterie_quality").resolve("realistic").resolve("assets").resolve(ns).resolve(path);
            if (Files.isRegularFile(ownV)) return () -> Files.newInputStream(ownV);
            if (src.quality() != Quality.REALISTIC) return null;
            if (!varied(src.mod().modId(), basePath)) return null;
            Path def = src.mod().root().resolve("assets").resolve(ns).resolve(basePath);
            if (!Files.isRegularFile(def)) return null;
            Path fb = provided(src, ns, basePath);
            return () -> realistic(src, def, fb, ns, basePath, "__rv" + n);
        }
        Path def = src.mod().root().resolve("assets").resolve(ns).resolve(path);
        if (!Files.isRegularFile(def)) return null;
        if (path.endsWith(".mcmeta")) return () -> Files.newInputStream(def);
        if (src.quality() == Quality.REALISTIC) {
            Path own = src.mod().root().resolve("lapapeterie_quality").resolve("realistic").resolve("assets").resolve(ns).resolve(path);
            if (Files.isRegularFile(own)) return () -> Files.newInputStream(own);
            Path fb = provided(src, ns, path);
            return () -> realistic(src, def, fb, ns, path, "");
        }
        Path made = provided(src, ns, path);
        if (made != null) return () -> Files.newInputStream(made);
        return () -> generated(def, src.quality(), ns, path);
    }

    /** Texture « Réaliste » refaite par RealisticEngine depuis le dessin d'origine (cache sur disque). */
    private static InputStream realistic(Src src, Path def, Path fallback, String ns, String path, String variant) throws IOException {
        Path fb = fallback != null ? fallback : def;
        if (Files.isRegularFile(def.resolveSibling(def.getFileName() + ".mcmeta"))) return Files.newInputStream(fb); // animée : texture fournie ou d'origine
        Path low = src.mod().root().resolve("lapapeterie_quality").resolve("low").resolve("assets").resolve(ns).resolve(path);
        Path from = Files.isRegularFile(low) ? low : def;
        byte[] bytes = Files.readAllBytes(from);
        CRC32 crc = new CRC32();
        crc.update(bytes);
        crc.update(src.mod().modId().getBytes());
        Path cache = Platform.get().gameDir().resolve("lapapeterie_qualite_cache").resolve("realistic_v1").resolve(ns)
                .resolve(path.substring(0, path.length() - 4) + variant + "_" + Long.toHexString(crc.getValue()) + ".png");
        if (Files.isRegularFile(cache)) return Files.newInputStream(cache);
        try (NativeImage img = NativeImage.read(new ByteArrayInputStream(bytes));
             NativeImage defImg = NativeImage.read(Files.newInputStream(def))) {
            int w = img.getWidth(), h = img.getHeight();
            int[] px = new int[w * h];
            for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) px[y * w + x] = abgrToArgb(img.getPixelRGBA(x, y));
            int tw = Math.min(1024, defImg.getWidth() * 8);
            int[] out = fr.lapapeterie.qualite.client.realistic.RealisticEngine.render(px, w, h, tw, src.mod().modId(), ns + "/" + path + variant);
            if (out == null) return Files.newInputStream(fb);
            int th = out.length / tw;
            try (NativeImage o = new NativeImage(tw, th, false)) {
                for (int y = 0; y < th; y++) for (int x = 0; x < tw; x++) o.setPixelRGBA(x, y, abgrToArgb(out[y * tw + x]));
                Files.createDirectories(cache.getParent());
                Path tmp = cache.resolveSibling(cache.getFileName() + "." + Thread.currentThread().getId() + ".tmp");
                o.writeToFile(tmp);
                Files.move(tmp, cache, StandardCopyOption.REPLACE_EXISTING);
            }
            return Files.newInputStream(cache);
        } catch (Exception e) {
            Platform.LOGGER.warn("Texture réaliste {}:{} impossible : {}", ns, path, e.toString());
            return Files.newInputStream(fb);
        }
    }

    /** ABGR (NativeImage) <-> ARGB : on échange rouge et bleu (même opération dans les deux sens). */
    private static int abgrToArgb(int c) {
        return (c & 0xFF00FF00) | (c >> 16 & 0xFF) | (c & 0xFF) << 16;
    }

    private static InputStream generated(Path def, Quality q, String ns, String path) throws IOException {
        byte[] bytes = Files.readAllBytes(def);
        CRC32 crc = new CRC32();
        crc.update(bytes);
        Path cache = Platform.get().gameDir().resolve("lapapeterie_qualite_cache").resolve(q.id).resolve(ns)
                .resolve(path.substring(0, path.length() - 4) + "_" + Long.toHexString(crc.getValue()) + ".png");
        if (Files.isRegularFile(cache)) return Files.newInputStream(cache);
        try (NativeImage src = NativeImage.read(new ByteArrayInputStream(bytes))) {
            NativeImage out = TextureScaler.scale(src, q.size / (double) Quality.MEDIUM.size, path.hashCode());
            if (out == null) return new ByteArrayInputStream(bytes);
            try (out) {
                Files.createDirectories(cache.getParent());
                Path tmp = cache.resolveSibling(cache.getFileName() + "." + Thread.currentThread().getId() + ".tmp");
                out.writeToFile(tmp);
                Files.move(tmp, cache, StandardCopyOption.REPLACE_EXISTING);
            }
            return Files.newInputStream(cache);
        } catch (Exception e) {
            Platform.LOGGER.warn("Texture {}:{} non convertie : {}", ns, path, e.toString());
            return new ByteArrayInputStream(bytes);
        }
    }

    @Override
    public IoSupplier<InputStream> getRootResource(String... path) {
        return null;
    }

    @Override
    public IoSupplier<InputStream> getResource(PackType type, ResourceLocation loc) {
        if (type != PackType.CLIENT_RESOURCES) return null;
        Src src = byNamespace.get(loc.getNamespace());
        if (src == null) return null;
        if (!eligible(loc.getPath())) { // modèles 3D, états de blocs… fournis pour ce niveau
            Path p = provided(src, loc.getNamespace(), loc.getPath());
            return p == null ? null : () -> Files.newInputStream(p);
        }
        return supplier(src, loc.getNamespace(), loc.getPath());
    }

    @Override
    public void listResources(PackType type, String ns, String prefix, ResourceOutput out) {
        if (type != PackType.CLIENT_RESOURCES) return;
        Src src = byNamespace.get(ns);
        if (src == null) return;
        // fichiers propres au niveau (modèles 3D, états de blocs, textures supplémentaires)
        for (Quality q = src.quality(); q != null; q = q.fallback()) {
            Path lb = src.mod().root().resolve("lapapeterie_quality").resolve(q.id).resolve("assets").resolve(ns);
            Path ls = lb.resolve(prefix);
            if (!Files.isDirectory(ls)) continue;
            try (Stream<Path> s = Files.walk(ls)) {
                s.filter(Files::isRegularFile).forEach(p -> {
                    String rel = lb.relativize(p).toString().replace(java.io.File.separatorChar, '/');
                    if (eligible(rel)) return; // les textures passent par supplier() plus bas
                    ResourceLocation loc = ResourceLocation.tryBuild(ns, rel);
                    if (loc != null) out.accept(loc, () -> Files.newInputStream(p));
                });
            } catch (IOException e) {
                Platform.LOGGER.warn("Lecture de {} impossible", ls, e);
            }
        }
        Path base = src.mod().root().resolve("assets").resolve(ns);
        Path start = base.resolve(prefix);
        if (!Files.isDirectory(start)) return;
        try (Stream<Path> s = Files.walk(start)) {
            s.filter(Files::isRegularFile).forEach(p -> {
                String rel = base.relativize(p).toString().replace('\\', '/');
                if (!eligible(rel)) return;
                ResourceLocation loc = ResourceLocation.tryBuild(ns, rel);
                IoSupplier<InputStream> sup = loc == null ? null : supplier(src, ns, rel);
                if (sup != null) out.accept(loc, sup);
                if (sup != null && variants(src) && rel.endsWith(".png") && varied(src.mod().modId(), rel)
                        && !Files.isRegularFile(p.resolveSibling(p.getFileName() + ".mcmeta"))) {
                    for (int n = 1; n <= VARIANTS; n++) {
                        String vr = rel.substring(0, rel.length() - 4) + "__rv" + n + ".png";
                        ResourceLocation vl = ResourceLocation.tryBuild(ns, vr);
                        IoSupplier<InputStream> vs = vl == null ? null : supplier(src, ns, vr);
                        if (vs != null) out.accept(vl, vs);
                    }
                }
            });
        } catch (IOException e) {
            Platform.LOGGER.warn("Lecture de {} impossible", start, e);
        }
    }

    @Override
    public Set<String> getNamespaces(PackType type) {
        return type == PackType.CLIENT_RESOURCES ? Set.copyOf(byNamespace.keySet()) : Set.of();
    }

    @SuppressWarnings("unchecked")
    @Override
    public <T> T getMetadataSection(MetadataSectionSerializer<T> serializer) {
        if (serializer == PackMetadataSection.TYPE)
            return (T) new PackMetadataSection(Component.literal("Qualité des textures des mods La Papeterie"), 15);
        return null;
    }

    @Override
    public String packId() {
        return ID;
    }

    @Override
    public boolean isBuiltin() {
        return true;
    }

    @Override
    public void close() {
    }
}
