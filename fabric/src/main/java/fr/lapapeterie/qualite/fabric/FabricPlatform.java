package fr.lapapeterie.qualite.fabric;

import fr.lapapeterie.qualite.client.Platform;
import net.fabricmc.loader.api.FabricLoader;

import java.nio.file.Path;
import java.util.List;

final class FabricPlatform implements Platform {
    @Override
    public Path configDir() {
        return FabricLoader.getInstance().getConfigDir();
    }

    @Override
    public Path gameDir() {
        return FabricLoader.getInstance().getGameDir();
    }

    @Override
    public List<Mod> mods() {
        return FabricLoader.getInstance().getAllMods().stream()
                .map(c -> new Mod(c.getMetadata().getId(), c.getMetadata().getName(),
                        c.getMetadata().getVersion().getFriendlyString(), c.findPath("assets").orElse(null)))
                .toList();
    }
}
