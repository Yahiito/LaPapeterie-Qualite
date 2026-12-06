package fr.lapapeterie.qualite.fabric;

import com.terraformersmc.modmenu.api.ConfigScreenFactory;
import com.terraformersmc.modmenu.api.ModMenuApi;
import fr.lapapeterie.qualite.client.PapeterieMods;
import fr.lapapeterie.qualite.client.QualityScreen;

import java.util.HashMap;
import java.util.Map;

/** Bouton « Configurer » de Mod Menu : sur ce mod, et sur les mods La Papeterie qui n'ont pas leur propre écran. */
public final class ModMenuIntegration implements ModMenuApi {
    @Override
    public ConfigScreenFactory<?> getModConfigScreenFactory() {
        return QualityScreen::new;
    }

    @Override
    public Map<String, ConfigScreenFactory<?>> getProvidedConfigScreenFactories() {
        Map<String, ConfigScreenFactory<?>> map = new HashMap<>();
        for (PapeterieMods.Entry e : PapeterieMods.all()) map.put(e.modId(), QualityScreen::new);
        return map;
    }
}
