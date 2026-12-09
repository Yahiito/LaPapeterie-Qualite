package fr.lapapeterie.qualite.client;

import net.minecraft.network.chat.Component;

/** Niveaux de qualité. {@code size} = taille d'une texture de bloc (le niveau MEDIUM = textures livrées dans les mods, 64x64). */
public enum Quality {
    VERY_LOW("very_low", "Très basse", 16),
    LOW("low", "Basse", 32),
    MEDIUM("medium", "Moyenne", 64),
    HIGH("high", "Haute", 128),
    VERY_HIGH("very_high", "Très haute", 256),
    /** Textures (et modèles 3D quand le mod en fournit) refaites de zéro, aussi réalistes que possible, en 512x512. */
    REALISTIC("realistic", "Réaliste", 512);

    public final String id;
    public final String label;
    public final int size;

    Quality(String id, String label, int size) {
        this.id = id;
        this.label = label;
        this.size = size;
    }

    /** Plus de niveau de secours : le 512x512 n'existe qu'en Réaliste. */
    public Quality fallback() {
        return null;
    }

    public Component text() {
        return Component.literal(label + " (" + size + "x" + size + ")");
    }

    /** Niveaux proposés dans l'écran. */
    public static Quality[] choices() {
        return values();
    }

    /** Niveau le plus haut d'un mod : FlenixRoads s'arrête à 256x256 (routes posées en masse), ArchitectureCraft à 64x64. */
    public static Quality maxFor(String modId) {
        if ("flenixroads".equals(modId)) return VERY_HIGH;
        if ("architecturecraft".equals(modId)) return MEDIUM;
        return REALISTIC;
    }

    /** Niveaux proposés pour un mod (jusqu'à son maximum). */
    public static Quality[] choices(String modId) {
        Quality max = maxFor(modId);
        return java.util.Arrays.stream(values()).filter(q -> q.ordinal() <= max.ordinal()).toArray(Quality[]::new);
    }

    /** Ramène un niveau au maximum du mod. */
    public static Quality clamp(String modId, Quality q) {
        Quality max = maxFor(modId);
        return q.ordinal() > max.ordinal() ? max : q;
    }

    public static Quality byId(String id) {
        if ("ultra".equals(id)) return REALISTIC; // anciens réglages
        for (Quality q : values()) if (q.id.equals(id)) return q;
        return MEDIUM;
    }
}
