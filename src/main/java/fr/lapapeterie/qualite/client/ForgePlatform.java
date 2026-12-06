package fr.lapapeterie.qualite.client;

import net.minecraftforge.fml.ModList;
import net.minecraftforge.fml.loading.FMLPaths;

import java.nio.file.Path;
import java.util.List;

final class ForgePlatform implements Platform {
    @Override
    public Path configDir() {
        return FMLPaths.CONFIGDIR.get();
    }

    @Override
    public Path gameDir() {
        return FMLPaths.GAMEDIR.get();
    }

    @Override
    public List<Mod> mods() {
        return ModList.get().getMods().stream()
                .map(i -> new Mod(i.getModId(), i.getDisplayName(), i.getVersion().toString(), i.getOwningFile().getFile().findResource("assets")))
                .toList();
    }
}
