package fr.lapapeterie.qualite.client;

import com.mojang.logging.LogUtils;
import fr.lapapeterie.qualite.LaPapeterieQualite;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.screens.VideoSettingsScreen;
import net.minecraft.network.chat.Component;
import net.minecraft.server.packs.PackType;
import net.minecraft.server.packs.repository.Pack;
import net.minecraft.server.packs.repository.PackSource;
import net.minecraftforge.client.ConfigScreenHandler;
import net.minecraftforge.client.event.ScreenEvent;
import net.minecraftforge.common.MinecraftForge;
import net.minecraftforge.eventbus.api.IEventBus;
import net.minecraftforge.event.AddPackFindersEvent;
import net.minecraftforge.fml.ModList;
import net.minecraftforge.fml.event.lifecycle.FMLClientSetupEvent;
import org.slf4j.Logger;

public final class ClientSetup {
    public static final Logger LOGGER = LogUtils.getLogger();

    private ClientSetup() {}

    public static void init(IEventBus modBus) {
        modBus.addListener(ClientSetup::addPacks);
        modBus.addListener(ClientSetup::setup);
        MinecraftForge.EVENT_BUS.addListener(ClientSetup::screenInit);
        MinecraftForge.EVENT_BUS.addListener(ClientSetup::firstLaunch);
    }

    /** Premier lancement : propose le choix de la qualité avant l'écran titre (modifiable ensuite dans Options > Graphismes). */
    private static void firstLaunch(ScreenEvent.Opening event) {
        if (!(event.getNewScreen() instanceof net.minecraft.client.gui.screens.TitleScreen title) || !QualityConfig.firstRun()) return;
        QualityConfig.save(); // ne demande qu'une fois, même si le joueur annule
        event.setNewScreen(new QualityScreen(title));
    }

    private static void addPacks(AddPackFindersEvent event) {
        if (event.getPackType() != PackType.CLIENT_RESOURCES) return;
        Pack pack = Pack.readMetaAndCreate(QualityPack.ID, Component.literal("La Papeterie - Qualité"), true,
                id -> new QualityPack(), PackType.CLIENT_RESOURCES, Pack.Position.TOP, PackSource.BUILT_IN);
        if (pack != null) event.addRepositorySource(consumer -> consumer.accept(pack));
    }

    /** Bouton « Configurer » : sur ce mod, et sur chaque mod La Papeterie qui n'a pas déjà son propre écran. */
    private static void setup(FMLClientSetupEvent event) {
        event.enqueueWork(() -> {
            ConfigScreenHandler.ConfigScreenFactory factory = new ConfigScreenHandler.ConfigScreenFactory((mc, parent) -> new QualityScreen(parent));
            ModList.get().getModContainerById(LaPapeterieQualite.MODID).ifPresent(c -> c.registerExtensionPoint(ConfigScreenHandler.ConfigScreenFactory.class, () -> factory));
            for (PapeterieMods.Entry e : PapeterieMods.all()) {
                ModList.get().getModContainerById(e.modId()).ifPresent(c -> {
                    if (c.getCustomExtension(ConfigScreenHandler.ConfigScreenFactory.class).isEmpty())
                        c.registerExtensionPoint(ConfigScreenHandler.ConfigScreenFactory.class, () -> factory);
                });
            }
        });
    }

    /** Bouton dans Options > Graphismes. */
    private static void screenInit(ScreenEvent.Init.Post event) {
        if (!(event.getScreen() instanceof VideoSettingsScreen screen)) return;
        event.addListener(Button.builder(Component.literal("Qualité La Papeterie..."),
                b -> Minecraft.getInstance().setScreen(new QualityScreen(screen))).bounds(5, 5, 150, 20).build());
    }
}
