package fr.lapapeterie.qualite.client;

import com.mojang.logging.LogUtils;
import org.slf4j.Logger;

import java.nio.file.Path;
import java.util.List;

/** Ce qui dépend du chargeur (Forge ou Fabric) : dossiers du jeu et liste des mods. Le reste du code est commun. */
public interface Platform {
    Logger LOGGER = LogUtils.getLogger();

    /** Un mod installé : id, nom affiché, version et dossier « assets » de ses fichiers (null s'il n'en a pas). */
    record Mod(String id, String name, String version, Path assets) {}

    Path configDir();

    Path gameDir();

    List<Mod> mods();

    /** Fixé par le point d'entrée du chargeur avant tout autre appel. */
    final class Holder {
        static Platform current;

        private Holder() {}
    }

    static void set(Platform p) {
        Holder.current = p;
    }

    static Platform get() {
        return Holder.current;
    }
}
