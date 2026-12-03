# LorenMine – Mine Deeper (version CatJer Mine)

Free 3D voxel mining game for the browser (PC, mobile, tablet), built for Playgama (Playgama Bridge SDK).
Mine ores, sell your haul, upgrade your pickaxe, dig through five layers down to the Abyss, defeat the night bosses and find the legendary Lorenite. Creative mode keeps the original sandbox.

Jeu de minage voxel 3D gratuit pour navigateur (PC, mobile, tablette), préparé pour Playgama.
Cette version est destinée à être publiée comme **mise à jour de la page LorenMine sur Playgama** : mêmes clés de sauvegarde, la progression des joueurs de LorenMine est reprise.

## Playgama

| Fonction | Implémentation |
| --- | --- |
| Démarrage | Bridge v2 chargé en premier, `bridge.initialize()` avant le jeu, progression de chargement, `game_ready` sur la première image jouable |
| Pause et son | `PAUSE_STATE_CHANGED` et `AUDIO_STATE_CHANGED` respectés ; après une pub, le jeu reprend toujours et récupère le clavier |
| Langue | `bridge.platform.language` (anglais par défaut, français) |
| Sauvegarde | `bridge.storage` uniquement (cache préchargé, écritures groupées) |
| Pubs récompensées | `revive` (récupérer les minerais), `sell_double`, `mining_boost`, `daily_double`, `bonus_chest` — icône vidéo, toujours au choix |
| Interstitiels | `pause_point` : retour à la base, réapparition, et pub du matin reportée à la prochaine pause naturelle (jamais en pleine action) |
| Bannière | écran de mort uniquement |
| Classements | Bridge SaaS : `lorenmine_depth` (principal), `lorenmine_lorenite` |
| Achats | onglet Premium visible seulement si la plateforme propose les achats |
| Sons | Kenney (CC0), musiques de Tanner Helland (CC BY 4.0, crédits dans les paramètres) |

## Nouveautés 2.2

- **Camp de base** (touche C, bouton maison du HUD, menu pause) : Maison, Forge, Entrepôt, Tour de guet, Laboratoire, niveaux 1 à 10, coût en pièces + minerais.
- **Mineraidex** : 8 minerais (Commun, Rare, Épique, Légendaire), silhouettes « ???? », récompenses à 25 / 50 / 75 / 100 % et titre « Maître Prospecteur ».
- **Monde vivant** : herbes, fleurs, champignons, buissons, jeunes arbres, rochers, souches, eau animée ; biomes Volcan et Cristal (au-delà de 130 blocs) ; lieux rares (tour, ruine, grotte spéciale, portail ancien, statue, arbre géant, cristal géant, camp détruit, coffre abandonné) ; poussière, feuilles, papillons, lucioles, fumée, braises.
- **Sauvegardes** : les anciennes sauvegardes se chargent sans perte ; le Mineraidex reprend les minerais déjà trouvés ; aucune structure n'est ajoutée sur une zone déjà modifiée par le joueur.

## Structure

| Fichier | Rôle |
| --- | --- |
| `index.html` | Page du jeu, interface (aucun texte en dur : attributs `data-i18n`) |
| `style.css` | Interface responsive (paysage et portrait, 800×450 → 1920×1080) |
| `playgama-bridge-config.json` | Configuration du Bridge (emplacements de pubs, classements) |
| `audio/` | Effets sonores et musiques en mp3 |
| `lib/three.min.js` | Three.js r128, copié localement (licence MIT) |
| `lang/en.js`, `lang/fr.js` | Tous les textes |
| `js/platform.js` | Playgama Bridge : appareil, langue, pause/son, pubs, classements, achats, stockage |
| `js/config.js` | Blocs, minerais, pioches, armes, monstres, boss, recettes, 18 quêtes |
| `js/game.js` | Boucle de jeu, minage, combos, combat, boss, quêtes, flèche de guidage, jour/nuit |
| `js/progress.js` | Défis du jour, succès, événements hebdomadaires |
| `js/camp.js` | 2.2 — Camp de base (5 bâtiments × 10 niveaux, bâtiments 3D) et Mineraidex (collection, récompenses) |
| `js/decor.js` | 2.2 — Monde vivant : décor instancié, eau animée, repères visibles de loin, particules d'ambiance |
| `js/ui.js`, `js/world.js`, `js/entities.js`, `js/player.js`, `js/input.js`, `js/save.js`, `js/audio.js`, `js/textures.js`, `js/i18n.js` | Interface, monde, créatures, joueur, commandes, sauvegarde, son, textures, langues |

## Archive pour Playgama

Zipper `index.html`, `style.css`, `favicon.png`, `playgama-bridge-config.json` et les dossiers `js`, `lang`, `lib`, `audio` (index.html à la racine). Aucune étape de compilation.
