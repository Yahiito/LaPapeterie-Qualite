package fr.lapapeterie.qualite.client;

import com.mojang.blaze3d.platform.NativeImage;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.packs.PackResources;
import net.minecraft.server.packs.PackType;
import net.minecraft.server.packs.metadata.MetadataSectionSerializer;
import net.minecraft.server.packs.metadata.pack.PackMetadataSection;
import net.minecraft.server.packs.resources.IoSupplier;
import net.minecraftforge.fml.loading.FMLPaths;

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
    private static final Set<String> FOLDERS = Set.of("block", "blocks", "item", "items", "entity", "particle", "vehicle", "models");

    private record Src(PapeterieMods.Entry mod, Quality quality) {}

    private final Map<String, Src> byNamespace = new HashMap<>();

    public QualityPack() {
        for (PapeterieMods.Entry e : PapeterieMods.all()) {
            Quality q = QualityConfig.get(e.modId());
            if (q == Quality.MEDIUM) continue;
            for (String ns : e.namespaces()) byNamespace.put(ns, new Src(e, q));
        }
    }

    private static boolean eligible(String path) {
        if (!path.startsWith("textures/") || !(path.endsWith(".png") || path.endsWith(".png.mcmeta"))) return false;
        String[] parts = path.split("/");
        return parts.length >= 3 && FOLDERS.contains(parts[1]);
    }

    private IoSupplier<InputStream> supplier(Src src, String ns, String path) {
        Path def = src.mod().root().resolve("assets").resolve(ns).resolve(path);
        if (!Files.isRegularFile(def)) return null;
        if (path.endsWith(".mcmeta")) return () -> Files.newInputStream(def);
        Path made = src.mod().root().resolve("lapapeterie_quality").resolve(src.quality().id).resolve("assets").resolve(ns).resolve(path);
        if (Files.isRegularFile(made)) return () -> Files.newInputStream(made);
        return () -> generated(def, src.quality(), ns, path);
    }

    private static InputStream generated(Path def, Quality q, String ns, String path) throws IOException {
        byte[] bytes = Files.readAllBytes(def);
        CRC32 crc = new CRC32();
        crc.update(bytes);
        Path cache = FMLPaths.GAMEDIR.get().resolve("lapapeterie_qualite_cache").resolve(q.id).resolve(ns)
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
            ClientSetup.LOGGER.warn("Texture {}:{} non convertie : {}", ns, path, e.toString());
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
        if (src == null || !eligible(loc.getPath())) return null;
        return supplier(src, loc.getNamespace(), loc.getPath());
    }

    @Override
    public void listResources(PackType type, String ns, String prefix, ResourceOutput out) {
        if (type != PackType.CLIENT_RESOURCES) return;
        Src src = byNamespace.get(ns);
        if (src == null) return;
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
            });
        } catch (IOException e) {
            ClientSetup.LOGGER.warn("Lecture de {} impossible", start, e);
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
