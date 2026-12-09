package fr.lapapeterie.qualite.fabric;

import fr.lapapeterie.qualite.client.Platform;
import fr.lapapeterie.qualite.client.QualityConfig;
import fr.lapapeterie.qualite.client.QualityScreen;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.screen.v1.ScreenEvents;
import net.fabricmc.fabric.api.client.screen.v1.Screens;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.screens.TitleScreen;
import net.minecraft.client.gui.screens.VideoSettingsScreen;
import net.minecraft.network.chat.Component;

/** Point d'entrée Fabric. Le pack est ajouté par PackRepositoryMixin, le bouton « Configurer » par ModMenuIntegration. */
public final class QualiteFabric implements ClientModInitializer {
    @Override
    public void onInitializeClient() {
        Platform.set(new FabricPlatform());
        net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents.END_CLIENT_TICK.register(fr.lapapeterie.qualite.client.AtlasGuard::tick);
        ScreenEvents.AFTER_INIT.register((mc, screen, w, h) -> {
            // Premier lancement : choix de la qualité avant l'écran titre.
            if (screen instanceof TitleScreen && QualityConfig.firstRun()) {
                QualityConfig.save(); // ne demande qu'une fois, même si le joueur annule
                mc.tell(() -> mc.setScreen(new QualityScreen(screen)));
            }
            // Bouton dans Options > Graphismes.
            if (screen instanceof VideoSettingsScreen) {
                Screens.getButtons(screen).add(Button.builder(Component.literal("Qualité La Papeterie..."),
                        b -> mc.setScreen(new QualityScreen(screen))).bounds(5, 5, 150, 20).build());
            }
        });
    }
}
