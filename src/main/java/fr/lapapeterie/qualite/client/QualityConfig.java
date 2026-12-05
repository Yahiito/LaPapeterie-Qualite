package fr.lapapeterie.qualite.client;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonObject;
import net.minecraftforge.fml.loading.FMLPaths;

import java.io.Reader;
import java.io.Writer;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.Map;

/** config/lapapeterie_qualite.json : { "<modid>": "medium", ... }. Absent = moyenne (64x64). */
public final class QualityConfig {
    private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
    private static final Map<String, Quality> LEVELS = new LinkedHashMap<>();
    private static boolean loaded;

    private QualityConfig() {}

    private static Path file() {
        return FMLPaths.CONFIGDIR.get().resolve("lapapeterie_qualite.json");
    }

    public static synchronized Quality get(String modId) {
        load();
        return LEVELS.getOrDefault(modId, Quality.MEDIUM);
    }

    public static synchronized void set(String modId, Quality q) {
        load();
        LEVELS.put(modId, q);
    }

    private static void load() {
        if (loaded) return;
        loaded = true;
        try (Reader r = Files.newBufferedReader(file(), StandardCharsets.UTF_8)) {
            JsonObject o = GSON.fromJson(r, JsonObject.class);
            if (o != null) o.entrySet().forEach(e -> LEVELS.put(e.getKey(), Quality.byId(e.getValue().getAsString())));
        } catch (Exception ignored) {
            // pas encore de fichier : tout en moyenne
        }
    }

    /** Premier lancement : aucun fichier de réglages encore écrit. */
    public static boolean firstRun() {
        return !Files.exists(file());
    }

    public static synchronized void save() {
        JsonObject o = new JsonObject();
        LEVELS.forEach((k, v) -> o.addProperty(k, v.id));
        try (Writer w = Files.newBufferedWriter(file(), StandardCharsets.UTF_8)) {
            GSON.toJson(o, w);
        } catch (Exception e) {
            ClientSetup.LOGGER.error("Impossible d'enregistrer {}", file(), e);
        }
    }
}
