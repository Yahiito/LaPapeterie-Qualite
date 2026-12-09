package fr.lapapeterie.qualite.client;

import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.components.CycleButton;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;
import net.minecraft.util.Mth;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Écran unique : tous les mods La Papeterie installés, une qualité par mod. */
public class QualityScreen extends Screen {
    private static final int ROW = 24;
    private final Screen parent;
    private final List<PapeterieMods.Entry> mods = PapeterieMods.all();
    private final Map<String, Quality> chosen = new HashMap<>();
    private int scroll;
    private Quality all = Quality.REALISTIC;

    public QualityScreen(Screen parent) {
        super(Component.literal("Qualité des textures - La Papeterie"));
        this.parent = parent;
        for (PapeterieMods.Entry e : mods) chosen.put(e.modId(), QualityConfig.get(e.modId()));
        if (!mods.isEmpty() && chosen.values().stream().distinct().count() == 1) all = chosen.get(mods.get(0).modId());
    }

    private int visibleRows() {
        return Math.max(1, (height - 136) / ROW);
    }

    @Override
    protected void init() {
        clearWidgets();
        int x = width / 2 - 155;
        addRenderableWidget(CycleButton.builder(Quality::text).withValues(Quality.choices()).withInitialValue(all)
                .create(x, 30, 310, 20, Component.literal("Tous les mods"), (b, q) -> {
                    all = q;
                    mods.forEach(e -> chosen.put(e.modId(), Quality.clamp(e.modId(), q)));
                    init();
                }));
        scroll = Mth.clamp(scroll, 0, Math.max(0, mods.size() - visibleRows()));
        int y = 60;
        for (int i = scroll; i < Math.min(mods.size(), scroll + visibleRows()); i++, y += ROW) {
            PapeterieMods.Entry e = mods.get(i);
            addRenderableWidget(CycleButton.builder(Quality::text).withValues(Quality.choices(e.modId())).withInitialValue(Quality.clamp(e.modId(), chosen.get(e.modId())))
                    .create(x, y, 310, 20, Component.literal(e.name().replace("La Papeterie - ", "")
                            + (Quality.maxFor(e.modId()) != Quality.REALISTIC ? " (max " + Quality.maxFor(e.modId()).size + "x" + Quality.maxFor(e.modId()).size + ")" : "")), (b, q) -> chosen.put(e.modId(), q)));
        }
        addRenderableWidget(Button.builder(Component.literal("Appliquer"), b -> apply()).bounds(width / 2 - 155, height - 28, 150, 20).build());
        addRenderableWidget(Button.builder(Component.literal("Annuler"), b -> onClose()).bounds(width / 2 + 5, height - 28, 150, 20).build());
    }

    private void apply() {
        boolean changed = false;
        for (PapeterieMods.Entry e : mods) {
            Quality q = chosen.get(e.modId());
            if (q != QualityConfig.get(e.modId())) {
                QualityConfig.set(e.modId(), q);
                changed = true;
            }
        }
        minecraft.setScreen(parent);
        if (changed) {
            QualityConfig.setCap(null); // nouveau choix : le repli automatique sera refait si besoin
            QualityConfig.save();
            minecraft.reloadResourcePacks();
        }
    }

    @Override
    public boolean mouseScrolled(double mx, double my, double delta) {
        int old = scroll;
        scroll = Mth.clamp(scroll - (int) Math.signum(delta), 0, Math.max(0, mods.size() - visibleRows()));
        if (old != scroll) init();
        return true;
    }

    @Override
    public void render(GuiGraphics g, int mx, int my, float pt) {
        renderBackground(g);
        super.render(g, mx, my, pt);
        g.drawCenteredString(font, title, width / 2, 12, 0xFFFFFF);
        if (mods.isEmpty()) g.drawCenteredString(font, "Aucun mod La Papeterie avec des textures n'est installé.", width / 2, 70, 0xAAAAAA);
        Quality cap = QualityConfig.cap();
        if (cap != null) g.drawCenteredString(font, "Qualité réduite automatiquement à " + cap.label + " (" + cap.size + "x" + cap.size + ") : atlas des blocs trop grand.",
                width / 2, height - 68, 0xFFAA55);
        boolean heavy = chosen.values().stream().anyMatch(q -> q.size >= 256);
        g.drawCenteredString(font, heavy ? "Réaliste / Très haute : beaucoup de mémoire vidéo, le premier chargement est long."
                : "Les textures sont générées au premier chargement puis gardées en cache.",
                width / 2, height - 56, heavy ? 0xFFAA55 : 0x909090);
        g.drawCenteredString(font, "Si le jeu bug ou rame, baisse la qualité (par défaut : Réaliste 512x512).",
                width / 2, height - 44, 0xFF5555);
    }

    @Override
    public void onClose() {
        minecraft.setScreen(parent);
    }
}
