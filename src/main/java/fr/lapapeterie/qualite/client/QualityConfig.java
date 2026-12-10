package fr.lapapeterie.qualite.client;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonObject;

import java.io.Reader;
import java.io.Writer;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.Map;

/** config/lapapeterie_qualite.json : { "<modid>": "medium", ... }. Absent = Réaliste (512x512). */
public final class QualityConfig {
    private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
    private static final Map<String, Quality> LEVELS = new LinkedHashMap<>();
    private static final String CAP_KEY = "_repli_auto";
    private static Quality cap;
    private static final String VRAM_KEY = "_memoire_video_mo";
    private static int vramMo;
    private static boolean loaded;

    /** Mémoire vidéo forcée en Mo (clé « _memoire_video_mo »), 0 = détection automatique. */
    public static synchronized int vramMo() {
        load();
        return vramMo;
    }

    private QualityConfig() {}

    private static Path file() {
        return Platform.get().configDir().resolve("lapapeterie_qualite.json");
    }

    public static synchronized Quality get(String modId) {
        load();
        return LEVELS.getOrDefault(modId, Quality.REALISTIC);
    }

    public static synchronized void set(String modId, Quality q) {
        load();
        LEVELS.put(modId, q);
    }

    /** Qualité réellement appliquée : le choix du joueur, plafonné par le repli automatique. */
    public static synchronized Quality effective(String modId) {
        Quality q = Quality.clamp(modId, get(modId));
        return cap != null && q.size > cap.size ? cap : q;
    }

    /** Plafond posé par le repli automatique (null = aucun). */
    public static synchronized Quality cap() {
        load();
        return cap;
    }

    public static synchronized void setCap(Quality q) {
        load();
        cap = q;
    }

    /** Cran suivant vers le bas à partir du plafond actuel (ou du niveau le plus haut choisi) ; null si déjà en Moyenne. */
    public static synchronized Quality lower(Quality from) {
        load();
        int top = from != null ? from.size : 0;
        if (from == null) for (PapeterieMods.Entry e : PapeterieMods.all()) top = Math.max(top, get(e.modId()).size);
        for (Quality q : new Quality[]{Quality.VERY_HIGH, Quality.HIGH, Quality.MEDIUM}) if (q.size < top) return q;
        return null;
    }

    private static void load() {
        if (loaded) return;
        loaded = true;
        try (Reader r = Files.newBufferedReader(file(), StandardCharsets.UTF_8)) {
            JsonObject o = GSON.fromJson(r, JsonObject.class);
            if (o != null) o.entrySet().forEach(e -> {
                if (CAP_KEY.equals(e.getKey())) cap = Quality.byId(e.getValue().getAsString());
                else if (VRAM_KEY.equals(e.getKey())) vramMo = e.getValue().getAsInt();
                else LEVELS.put(e.getKey(), Quality.byId(e.getValue().getAsString()));
            });
        } catch (Exception ignored) {
            // pas encore de fichier : tout en Réaliste
        }
    }

    /** Premier lancement : aucun fichier de réglages encore écrit. */
    public static boolean firstRun() {
        return !Files.exists(file());
    }

    public static synchronized void save() {
        JsonObject o = new JsonObject();
        LEVELS.forEach((k, v) -> o.addProperty(k, v.id));
        if (cap != null) o.addProperty(CAP_KEY, cap.id);
        if (vramMo > 0) o.addProperty(VRAM_KEY, vramMo);
        try (Writer w = Files.newBufferedWriter(file(), StandardCharsets.UTF_8)) {
            GSON.toJson(o, w);
        } catch (Exception e) {
            Platform.LOGGER.error("Impossible d'enregistrer {}", file(), e);
        }
    }
}
