package fr.lapapeterie.qualite.client;

import com.mojang.blaze3d.systems.RenderSystem;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.components.toasts.SystemToast;
import net.minecraft.client.renderer.texture.TextureAtlas;
import net.minecraft.client.renderer.texture.TextureAtlasSprite;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;

/**
 * Repli automatique : après chaque chargement des ressources, mesure l'atlas des blocs.
 * S'il dépasse la taille permise par la carte graphique (GL_MAX_TEXTURE_SIZE) ou 2 Go (32768x16384 ; 32768x32768 = 4 Go échoue),
 * la qualité est plafonnée d'un cran (Réaliste → Très haute → Haute → Moyenne) puis les ressources sont rechargées.
 */
public final class AtlasGuard {
    /** Surface maximale : 32768x16384 pixels (2 Go). */
    private static final long MAX_AREA = 32768L * 16384L;
    private static final String[] PROBES = {"block/stone", "block/dirt", "block/oak_planks", "block/cobblestone", "block/sand", "block/glass"};
    private static volatile boolean pending;

    private AtlasGuard() {}

    /** Appelé à la création du pack (donc à chaque rechargement des ressources). */
    static void reloadStarted() {
        pending = true;
    }

    /** À appeler à chaque tick client (Forge et Fabric). */
    public static void tick(Minecraft mc) {
        if (!pending || mc.getOverlay() != null) return;
        pending = false;
        int[] size = atlasSize(mc);
        int limit = RenderSystem.maxSupportedTextureSize();
        if (Math.max(size[0], size[1]) <= limit && (long) size[0] * size[1] <= MAX_AREA) return;
        Quality cap = QualityConfig.lower(QualityConfig.cap());
        if (cap == null) return; // déjà au plus bas : rien de plus à faire
        Platform.LOGGER.warn("Atlas des blocs {}x{} trop grand (limite {}) : qualité réduite à {}", size[0], size[1], limit, cap.id);
        QualityConfig.setCap(cap);
        QualityConfig.save();
        mc.getToasts().addToast(SystemToast.multiline(mc, SystemToast.SystemToastIds.PACK_LOAD_FAILURE,
                Component.literal("Qualité réduite automatiquement"),
                Component.literal("Atlas des blocs trop grand (" + size[0] + "x" + size[1] + ") : textures passées en " + cap.label + " (" + cap.size + "x" + cap.size + "). Si le jeu bug ou rame, baisse la qualité.")));
        mc.reloadResourcePacks();
    }

    /** Largeur et hauteur de l'atlas des blocs, retrouvées depuis la position de sprites (x / u0, y / v0). 0 si inconnu. */
    private static int[] atlasSize(Minecraft mc) {
        TextureAtlas atlas = mc.getModelManager().getAtlas(TextureAtlas.LOCATION_BLOCKS);
        int w = 0, h = 0;
        for (String p : PROBES) {
            TextureAtlasSprite s = atlas.getSprite(new ResourceLocation("minecraft", p));
            if (s.getX() > 0 && s.getU0() > 0) w = Math.max(w, Math.round(s.getX() / s.getU0()));
            if (s.getY() > 0 && s.getV0() > 0) h = Math.max(h, Math.round(s.getY() / s.getV0()));
        }
        return new int[]{w, h};
    }
}
