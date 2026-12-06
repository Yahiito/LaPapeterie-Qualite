package fr.lapapeterie.qualite.fabric.mixin;

import fr.lapapeterie.qualite.client.QualityPack;
import net.minecraft.client.resources.ClientPackSource;
import net.minecraft.server.packs.repository.Pack;
import net.minecraft.server.packs.repository.PackRepository;
import net.minecraft.server.packs.repository.RepositorySource;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Mutable;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

import java.util.LinkedHashSet;
import java.util.Set;

/** Ajoute le pack « La Papeterie - Qualité » au dépôt des packs de ressources du client (équivalent d'AddPackFindersEvent). */
@Mixin(PackRepository.class)
abstract class PackRepositoryMixin {
    @Shadow @Final @Mutable private Set<RepositorySource> sources;

    @Inject(method = "<init>", at = @At("RETURN"))
    private void lapapeterie_qualite$addPack(RepositorySource[] given, CallbackInfo ci) {
        if (sources.stream().noneMatch(s -> s instanceof ClientPackSource)) return; // packs de données : rien
        Set<RepositorySource> all = new LinkedHashSet<>(sources);
        all.add(consumer -> {
            Pack pack = QualityPack.create();
            if (pack != null) consumer.accept(pack);
        });
        sources = Set.copyOf(all);
    }
}
