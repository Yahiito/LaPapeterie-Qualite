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
 * S'il dépasse ce que la carte graphique accepte raisonnablement (16384 ou GL_MAX_TEXTURE_SIZE),
 * la qualité est plafonnée d'un cran (Réaliste → Très haute → Haute → Moyenne) puis les ressources sont rechargées.
 */
public final class AtlasGuard {
    private static final int TARGET = 16384;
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
        int side = atlasSide(mc);
        int limit = Math.min(TARGET, RenderSystem.maxSupportedTextureSize());
        if (side <= limit) return;
        Quality cap = QualityConfig.lower(QualityConfig.cap());
        if (cap == null) return; // déjà au plus bas : rien de plus à faire
        Platform.LOGGER.warn("Atlas des blocs {}x{} trop grand (limite {}) : qualité réduite à {}", side, side, limit, cap.id);
        QualityConfig.setCap(cap);
        QualityConfig.save();
        mc.getToasts().addToast(SystemToast.multiline(mc, SystemToast.SystemToastIds.PACK_LOAD_FAILURE,
                Component.literal("Qualité réduite automatiquement"),
                Component.literal("Textures trop lourdes pour la carte graphique : " + cap.label + " (" + cap.size + "x" + cap.size + "). Si le jeu bug ou rame, baisse la qualité.")));
        mc.reloadResourcePacks();
    }

    /** Côté de l'atlas des blocs, retrouvé depuis la position d'un sprite (x / u0). 0 si inconnu. */
    private static int atlasSide(Minecraft mc) {
        TextureAtlas atlas = mc.getModelManager().getAtlas(TextureAtlas.LOCATION_BLOCKS);
        int side = 0;
        for (String p : PROBES) {
            TextureAtlasSprite s = atlas.getSprite(new ResourceLocation("minecraft", p));
            if (s.getX() > 0 && s.getU0() > 0) side = Math.max(side, Math.round(s.getX() / s.getU0()));
            if (s.getY() > 0 && s.getV0() > 0) side = Math.max(side, Math.round(s.getY() / s.getV0()));
        }
        return side;
    }
}
