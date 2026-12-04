package fr.lapapeterie.qualite;

import fr.lapapeterie.qualite.client.ClientSetup;
import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.fml.javafmlmod.FMLJavaModLoadingContext;
import net.minecraftforge.fml.loading.FMLEnvironment;

/** La Papeterie - Qualité : choix de la qualité des textures de chaque mod La Papeterie (côté client uniquement). */
@Mod(LaPapeterieQualite.MODID)
public class LaPapeterieQualite {
    public static final String MODID = "lapapeterie_qualite";

    public LaPapeterieQualite() {
        if (FMLEnvironment.dist == Dist.CLIENT) ClientSetup.init(FMLJavaModLoadingContext.get().getModEventBus());
    }
}
