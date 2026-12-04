package fr.lapapeterie.qualite.client;

import net.minecraft.network.chat.Component;

/** Niveaux de qualité. {@code size} = taille d'une texture de bloc (le niveau MEDIUM = textures livrées dans les mods, 64x64). */
public enum Quality {
    VERY_LOW("very_low", "Très basse", 16),
    LOW("low", "Basse", 32),
    MEDIUM("medium", "Moyenne", 64),
    HIGH("high", "Haute", 128),
    VERY_HIGH("very_high", "Très haute", 256),
    ULTRA("ultra", "Ultra", 512),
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

    /** Niveau utilisé quand un fichier manque à ce niveau (Réaliste → Ultra). */
    public Quality fallback() {
        return this == REALISTIC ? ULTRA : null;
    }

    public Component text() {
        return Component.literal(label + " (" + size + "x" + size + ")");
    }

    public static Quality byId(String id) {
        for (Quality q : values()) if (q.id.equals(id)) return q;
        return MEDIUM;
    }
}
