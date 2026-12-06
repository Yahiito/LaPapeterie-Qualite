<div align="center">

# 🖼️ La Papeterie - Qualité

**Un seul écran pour choisir la qualité des textures de chaque mod La Papeterie installé, de 16x16 à 512x512, plus un niveau Réaliste.**

![Minecraft](https://img.shields.io/badge/Minecraft-1.20.1-62B47A)
![Forge](https://img.shields.io/badge/Forge-47.x-E04E14)
![Fabric](https://img.shields.io/badge/Fabric-1.20.1-DBD0B4)
![Java](https://img.shields.io/badge/Java-17-007396)
![Langue](https://img.shields.io/badge/langue-fran%C3%A7ais-1F3E8C)

</div>

---

## Sommaire

- [Fonctionnalités](#-fonctionnalités)
- [Installation](#-installation)
- [Prise en main](#-prise-en-main)
- [Commandes et configuration](#-commandes-et-configuration)
- [Fonctionnement technique](#-fonctionnement-technique)
- [Compiler depuis les sources](#-compiler-depuis-les-sources)
- [La suite La Papeterie](#-la-suite-la-papeterie)
- [Crédits et licence](#-crédits-et-licence)

## ✨ Fonctionnalités

### Niveaux de qualité

| Niveau | Taille d'une texture de bloc |
|---|---|
| Très basse | 16x16 |
| Basse | 32x32 |
| Moyenne (par défaut) | 64x64 |
| Haute | 128x128 |
| Très haute | 256x256 |
| **Réaliste** | 512x512, textures refaites de zéro (matières réalistes) |

- Niveaux bas : textures d'origine faites à la main, sinon moyenne des pixels.
- Niveaux hauts : agrandissement Scale2x, grain fin et variations douces, raccord entre blocs gardé.
- Réaliste : moteur `RealisticEngine` (contours lissés, matière choisie d'après le nom de la texture, relief), variantes des surfaces (asphalte, béton, pavés, pierre) `__rv1..7`, fichiers fournis par les mods (textures, modèles 3D, états de blocs) servis en priorité.

### Écran de choix

- Un seul écran liste **tous les mods « La Papeterie - … » installés** qui ont des textures.
- Une qualité par mod, ou la même pour tous d'un clic (« Tous les mods »).
- Ouverture automatique au tout premier lancement, avant le menu principal.
- Accès par Options > Graphismes, par le bouton « Configurer » de ce mod ou de tout mod La Papeterie sans écran propre.

### Application

- Concerne les blocs (posés), les objets (inventaire), les portes, les entités, les particules et les vêtements de PersoManager. Les interfaces (GUI) ne changent pas.
- Appliqué tout de suite : les ressources sont rechargées, sans redémarrer le jeu.
- Cache des textures générées : seul le premier chargement d'un niveau est long.
- Aucune modification nécessaire dans les autres mods : ils fonctionnent aussi sans ce mod (en Moyenne).

### Outils de génération (dépôt)

- `Redraw.java` et `GenQualite.java` : textures des 6 niveaux à partir des originales.
- `real_models.js` et `tools/scratch/` : textures Réaliste faites à l'avance pour chaque mod.

## 📦 Installation

Le mod est côté client uniquement (inutile sur le serveur).

**Forge**
1. Installer Forge 1.20.1 (47.x).
2. Mettre `lapapeterie_qualite-1.0.3.jar` dans le dossier `mods` du client.

**Fabric**
1. Installer Fabric Loader 1.20.1 (0.14 ou plus) et [Fabric API](https://modrinth.com/mod/fabric-api).
2. Mettre `lapapeterie_qualite-fabric-1.0.3.jar` dans le dossier `mods` du client.
3. Facultatif : [Mod Menu](https://modrinth.com/mod/modmenu), pour le bouton « Configurer » dans la liste des mods.

## 🎮 Prise en main

Au tout premier lancement, l'écran s'ouvre tout seul avant le menu principal pour choisir la qualité (modifiable ensuite).

Ouvrir l'écran de trois façons :
- **Options > Graphismes** : bouton « Qualité La Papeterie... » en haut à gauche ;
- **Mods** (Forge, ou Mod Menu sous Fabric) : bouton « Configurer » de La Papeterie - Qualité ;
- **Mods** : bouton « Configurer » de n'importe quel mod La Papeterie qui n'a pas déjà son propre écran.

Choisir la qualité de chaque mod (ou « Tous les mods »), puis **Appliquer**.

> Très haute et Réaliste demandent beaucoup de mémoire vidéo. Mettre tous les mods en Réaliste peut dépasser la taille maximale de l'atlas de textures de la carte graphique : choisissez Réaliste pour quelques mods seulement.
>
> Un ancien réglage `ultra` passe en Réaliste.

## 💬 Commandes et configuration

Aucune commande. Les choix sont enregistrés dans `config/lapapeterie_qualite.json` :

```json
{ "flenixroads": "high", "malisisdoors": "realistic", "cinematv": "very_low" }
```

Valeurs : `very_low`, `low`, `medium`, `high`, `very_high`, `realistic`. Un mod absent = `medium`.

## 🔧 Fonctionnement technique

- Le mod ajoute un pack de ressources interne, toujours actif (« La Papeterie - Qualité »), qui remplace les textures des mods dont la qualité n'est pas Moyenne.
- Pour chaque texture, il prend dans l'ordre :
  1. le fichier fourni par le mod dans `lapapeterie_quality/<niveau>/assets/<modid>/textures/...` (texture faite à la main, par exemple les textures d'origine en 16x16 / 32x32) ;
  2. sinon une version générée à partir de la texture livrée (64x64) : moyenne des pixels pour les niveaux plus bas, Scale2x + grain fin et variations douces (raccord entre blocs gardé) pour les niveaux plus hauts.
- **Réaliste** : chaque texture est refaite de zéro par le moteur `RealisticEngine` du mod. Du dessin d’origine, il ne garde que les formes et les couleurs. Il retrace les contours en courbes lisses, puis applique une vraie matière choisie d’après le nom de la texture : bitume à gravillons et fissures, béton à pores, brique, pierre, bois veiné, métal brossé, verre, tissu et rideau plissé, cuir, plastique, écran, peinture routière usée. Chaque zone a son relief (biseau éclairé, creux ombrés). Un mod peut fournir ses propres fichiers dans `lapapeterie_quality/realistic/` (textures, mais aussi modèles 3D et états de blocs), qui passent avant le moteur. Sinon, les fichiers `lapapeterie_quality/ultra/` d'un mod servent de repli.
- Les textures générées sont gardées en cache dans `lapapeterie_qualite_cache/` (dossier du jeu) : seul le premier chargement d'un niveau est long. Supprimer ce dossier pour tout régénérer.
- Les textures des mods sont fabriquées à l’avance avec les outils de ce dépôt :
  - `java tools/Redraw.java <mod> [exclusions]` : **redessine** chaque texture à partir de l’originale (16x16 / 32x32) pour les 6 niveaux. Il découpe la texture en zones (peinture, fond, briques, joints…) et retrace leurs contours en courbes lisses. L’intérieur de chaque zone reprend les nuances de l’original, avec un grain plus fin que l’original. Les textures se raccordent d’un bloc à l’autre.
  - `java tools/GenQualite.java <mod>` : remplit les niveaux manquants des textures déjà dessinées en 64x64 (sans écraser un fichier existant).
  - `node tools/real_models.js <dossier du mod> [--force]` : fabrique les textures **Réaliste** faites à l'avance (512 px) en lisant les modèles 3D : chaque face reçoit sa matière (métal brossé, bois, plastique, écran, verre, cuir, tissu) avec relief, ombre de contact et contours lissés ; les icônes gardent une silhouette ronde. Sortie : `lapapeterie_quality/realistic/`.
  - `node tools/scratch/<mod>.js <dossier du mod>` : textures **Réaliste dessinées de zéro** (formes vectorielles, relief, matières, texte) — `lib.js` (dessin), `faces.js` (faces des modèles 3D). Fait : Économie, Véhicules, Casino, ArchitectureCraft (`petits_mods.js`), MTR, MinePhone, Electricity (`mods_divers.js`), CinemaTV (`cinematv.js`), photos MinePhone (`minephone_photos.js`), FlenixRoads (`flenixroads.js`, variantes `__rv1..3` faites à la main, servies avant celles du moteur) ; `regions.js` repeint zone par zone les atlas sans plan connu.
- Pour fournir une texture faite à la main pour un niveau, il suffit de l'ajouter au mod concerné dans `src/main/resources/lapapeterie_quality/<niveau>/assets/...` : elle remplace la version générée.

## 🛠️ Compiler depuis les sources

Prérequis : un JDK 17 ou plus récent (Gradle télécharge automatiquement un JDK 17 si besoin).

```bash
./gradlew build       # → build/libs/lapapeterie_qualite-1.0.3.jar
./gradlew runClient   # lancer un client de test
./gradlew -p fabric build   # → fabric/build/libs/lapapeterie_qualite-fabric-1.0.3.jar
```

Le code commun est dans `src/main/java` ; seuls les points d'entrée propres au chargeur diffèrent (`ClientSetup` et `ForgePlatform` pour Forge, `fabric/` pour Fabric).

## 🧩 La suite La Papeterie

La Papeterie est une suite de mods développée par **Bready**, en collaboration avec **Yahiito**. Les projets restent indépendants : leurs dépendances sont indiquées dans chaque dépôt.

| Mod | Auteur | Description |
|---|---|---|
| [La Papeterie - ArchitectureCraft](https://github.com/Bready214/LaPapeterie-ArchitectureCraft) | Bready | Portage 1.20.1 d'ArchitectureCraft : toits, colonnes, arches, fenêtres, escaliers… |
| [La Papeterie - Casino](https://github.com/Bready214/LaPapeterie-Casino) | Bready | Jetons de casino et caisse de change pour MineVegas Casino. |
| [La Papeterie - CinemaTV](https://github.com/Bready214/LaPapeterie-CinemaTV) | Bready | Écrans de cinéma et télévisions avec un OS intégré et un navigateur web. |
| [La Papeterie - ColonyLife](https://github.com/Bready214/LaPapeterie-ColonyLife) | Bready | Citoyens MineColonies vivants : discussions par IA, mémoire, affinité. |
| [La Papeterie - EarthHudFix](https://github.com/Bready214/LaPapeterie-EarthHudFix) | Bready | Masque les lignes de debug d'Earth Platform quand l'écran F3 est fermé. |
| [La Papeterie - Économie](https://github.com/Yahiito/LaPapeterie-Economie) | Yahiito | Euros, comptes bancaires, cartes bancaires avec code, distributeurs. |
| [La Papeterie - Electricity](https://github.com/Bready214/LaPapeterie-Electricity) | Bready | Électricité réaliste : volts, ampères, câbles, générateurs, batteries et machines. |
| [La Papeterie - EssentialsX](https://github.com/Yahiito/LaPapeterie-EssentialsX) | Yahiito | Commandes essentielles (téléportation, admin, chat, modération) avec rôles et permissions. |
| [La Papeterie - FlenixRoads](https://github.com/Bready214/LaPapeterie-FlenixRoads) | Bready | Portage 1.20.1 de FlenixRoads : routes à hauteur variable, peintures au sol, trottoirs. |
| [La Papeterie - MalisisDoors](https://github.com/Bready214/LaPapeterie-MalisisDoors) | Bready | Portage 1.20.1 de MalisisDoors : portes animées et coulissantes, rideaux, digicode… |
| [La Papeterie - MinePhone](https://github.com/Bready214/LaPapeterie-MinePhone) | Bready | Téléphones fonctionnels : carte SIM, appels, messages, photos, store d'applications, MineChats. |
| [La Papeterie - MTR](https://github.com/Yahiito/LaPapeterie-MTR) | Yahiito | Addon Minecraft Transit Railway : rails tout droit et rapides, styles de voie, rames, écrans et annonces de gare. |
| [La Papeterie - NoCraft](https://github.com/Yahiito/LaPapeterie-NoCraft) | Yahiito | Désactivation des recettes de craft en jeu, par recette ou par mod. |
| [La Papeterie - PersoManager](https://github.com/Bready214/LaPapeterie-PersoManager) | Bready | Création et personnalisation du personnage (taille, carrure, tête, couleur, nom RP). |
| [La Papeterie - Qualité](https://github.com/Yahiito/LaPapeterie-Qualite) | Yahiito | Un seul écran pour choisir la qualité des textures de chaque mod, de 16x16 à 512x512. |
| [La Papeterie - Temps](https://github.com/Yahiito/LaPapeterie-Temps) | Yahiito | Durée des journées réglable, soleil qui se couche plus tard l'été, calendrier du monde commun aux mods. |
| [La Papeterie - Véhicules](https://github.com/Yahiito/LaPapeterie-Vehicules) | Yahiito | Addon Immersive Vehicles : stations-service, radars, avis de contravention, cartes grises. |
| [La Papeterie - WorldGuard](https://github.com/Yahiito/LaPapeterie-WorldGuard) | Yahiito | Régions protégées avec flags, membres et règles pour chaque mod installé. |

## 📄 Crédits et licence

Mod développé par **Yahiito** pour la suite La Papeterie.

© Yahiito — Tous droits réservés.
