# LorenMine – Mine Deeper

Free 3D voxel mining game for the browser (PC, mobile, tablet), built for Playgama (Playgama Bridge SDK).
Mine ores, sell your haul at the Trading Post, upgrade your pickaxe and dig deeper. Creative mode keeps the original sandbox.

Jeu de minage voxel 3D gratuit pour navigateur (PC, mobile, tablette), préparé pour Playgama (Playgama Bridge SDK).
Mine des minerais, vends-les au comptoir, améliore ta pioche et creuse plus profond. Le mode Créatif conserve le bac à sable d'origine.

## Structure

| Fichier | Rôle |
| --- | --- |
| `index.html` | Page du jeu, interface (aucun texte en dur : attributs `data-i18n`) |
| `style.css` | Interface responsive (mobile d'abord, 800×450 → 1920×1080) |
| `lib/three.min.js` | Three.js r128, copié localement (licence MIT dans `lib/THREE-LICENSE.txt`) |
| `lang/en.js`, `lang/fr.js` | Tous les textes : anglais (principal) et français |
| `js/config.js` | Données du jeu : blocs, minerais, pioches, armes, monstres, boutique, quêtes |
| `js/i18n.js` | Choix de la langue (choix du joueur > langue de la plateforme via le Bridge > anglais) |
| `js/platform.js` | Playgama Bridge : appareil, langue, pause et son imposés, pubs, chargement, stockage (bridge.storage uniquement) |
| `js/audio.js` | Effets sonores (Kenney, CC0) et musique (Tanner Helland, CC BY 4.0) en mp3 dans `audio/` |
| `playgama-bridge-config.json` | Configuration du Bridge (placements publicitaires) |
| `js/audio.js` | Sons synthétiques, volume, coupure pendant les pubs, reprise iOS |
| `js/textures.js` | Textures pixel et icônes générées au lancement |
| `js/world.js` | Génération, zones, maillage (ombrage aux coins), ciblage précis |
| `js/player.js` | Physique du joueur à pas fixe (identique à 60, 144 ou 165 Hz) |
| `js/entities.js` | Monstres, animaux, flèches |
| `js/save.js` | Sauvegardes Survival / Creative, reprise de l'ancienne sauvegarde v8 |
| `js/ui.js` | HUD, barre d'objets, sac, comptoir, quêtes, mini-carte, réglages |
| `js/input.js` | Clavier (touches physiques : WASD / ZQSD), souris, tactile multi-doigts |
| `js/game.js` | Boucle de jeu, modes, minage, combat, quêtes, jour/nuit, météo |

Aucune étape de compilation : les fichiers sont servis tels quels (Playgama : zip du dossier avec `index.html` à la racine).
