package fr.lapapeterie.qualite.client;

import com.mojang.blaze3d.systems.RenderSystem;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.components.toasts.SystemToast;
import net.minecraft.client.renderer.texture.TextureAtlas;
import net.minecraft.client.renderer.texture.TextureAtlasSprite;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import org.lwjgl.opengl.GL;
import org.lwjgl.opengl.GL11;
import org.lwjgl.opengl.GLCapabilities;

/**
 * Repli automatique, après chaque chargement des ressources :
 * 1. l'atlas des blocs ne doit pas dépasser la taille de texture permise par la carte graphique (sans mod de pagination d'atlas) ;
 * 2. la mémoire de toutes les textures chargées (toutes pages d'atlas comprises, ex. Pages of Atlas) ne doit pas dépasser
 *    70 % de la mémoire vidéo.
 * Sinon la qualité est plafonnée d'un cran (Réaliste → Très haute → Haute → Moyenne) et les ressources sont rechargées.
 */
public final class AtlasGuard {
    /** Surface maximale d'une page : 32768x16384 pixels (2 Go). */
    private static final long MAX_AREA = 32768L * 16384L;
    /** Part de la mémoire vidéo que les textures peuvent occuper. */
    private static final double VRAM_SHARE = 0.70;
    /** Mémoire vidéo supposée si le pilote ne la donne pas et qu'aucune valeur n'est réglée. */
    private static final long DEFAULT_VRAM_MO = 4096;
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
        long texMo = textureBytes() >> 20;
        long vramMo = vramMo(texMo);
        long budget = (long) (vramMo * VRAM_SHARE);
        Platform.LOGGER.info("Textures chargées : {} Mo pour {} Mo de mémoire vidéo (limite {} Mo), page des blocs {}x{}",
                texMo, vramMo, budget, size[0], size[1]);
        boolean pageTooBig = Math.max(size[0], size[1]) > limit || (long) size[0] * size[1] > MAX_AREA;
        boolean memTooBig = texMo > budget;
        if (!pageTooBig && !memTooBig) return;
        Quality cap = QualityConfig.lower(QualityConfig.cap());
        if (cap == null) return; // déjà au plus bas : rien de plus à faire
        String why = pageTooBig
                ? "Atlas des blocs trop grand (" + size[0] + "x" + size[1] + ")"
                : "Textures trop lourdes pour la carte graphique (" + texMo + " Mo sur " + vramMo + " Mo)";
        Platform.LOGGER.warn("{} : qualité réduite à {}", why, cap.id);
        QualityConfig.setCap(cap);
        QualityConfig.save();
        mc.getToasts().addToast(SystemToast.multiline(mc, SystemToast.SystemToastIds.PACK_LOAD_FAILURE,
                Component.literal("Qualité réduite automatiquement"),
                Component.literal(why + " : textures passées en " + cap.label + " (" + cap.size + "x" + cap.size + "). Si le jeu bug ou rame, baisse la qualité.")));
        mc.reloadResourcePacks();
    }

    /** Mémoire occupée par toutes les textures 2D OpenGL (mipmaps compris), quel que soit le mod qui les a créées. */
    private static long textureBytes() {
        int prev = GL11.glGetInteger(GL11.GL_TEXTURE_BINDING_2D);
        while (GL11.glGetError() != GL11.GL_NO_ERROR) { /* erreurs antérieures */ }
        long total = 0;
        int misses = 0;
        for (int id = 1; id < 1_000_000 && misses < 2048; id++) {
            if (!GL11.glIsTexture(id)) { misses++; continue; }
            misses = 0;
            GL11.glBindTexture(GL11.GL_TEXTURE_2D, id);
            if (GL11.glGetError() != GL11.GL_NO_ERROR) continue; // pas une texture 2D
            for (int level = 0; level < 16; level++) {
                int w = GL11.glGetTexLevelParameteri(GL11.GL_TEXTURE_2D, level, GL11.GL_TEXTURE_WIDTH);
                int h = GL11.glGetTexLevelParameteri(GL11.GL_TEXTURE_2D, level, GL11.GL_TEXTURE_HEIGHT);
                if (w <= 0 || h <= 0) break;
                total += (long) w * h * 4;
            }
        }
        GL11.glBindTexture(GL11.GL_TEXTURE_2D, prev);
        while (GL11.glGetError() != GL11.GL_NO_ERROR) { /* vide les erreurs du balayage */ }
        return total;
    }

    /** Mémoire vidéo en Mo : réglage forcé, sinon pilote NVIDIA (total) ou AMD (libre + textures), sinon valeur prudente. */
    private static long vramMo(long texMo) {
        int forced = QualityConfig.vramMo();
        if (forced > 0) return forced;
        GLCapabilities caps = GL.getCapabilities();
        if (caps.GL_NVX_gpu_memory_info) {
            int kb = GL11.glGetInteger(0x9048); // GPU_MEMORY_INFO_TOTAL_AVAILABLE_MEMORY_NVX
            if (kb > 0) return kb / 1024;
        }
        if (caps.GL_ATI_meminfo) {
            int[] free = new int[4];
            GL11.glGetIntegerv(0x87FC, free); // TEXTURE_FREE_MEMORY_ATI
            if (free[0] > 0) return free[0] / 1024 + texMo;
        }
        while (GL11.glGetError() != GL11.GL_NO_ERROR) { /* requête non prise en charge */ }
        return DEFAULT_VRAM_MO;
    }

    /** Largeur et hauteur de la page de l'atlas des blocs, retrouvées depuis la position de sprites (x / u0, y / v0). 0 si inconnu. */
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
