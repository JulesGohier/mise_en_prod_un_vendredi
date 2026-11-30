# Mise en prod un vendredi · Spec des composants (Vue / Nuxt)

Nov 28, 2026 · @Jules

## Objet et périmètre

On construit le panneau de jeu en Vue 3 (TypeScript, Nuxt en `ssr: false`) à partir de 38 composants réutilisables : 36 mécanismes et 2 écrans, chacun branché sur une même plaque générique. Le code de départ est livré avec ce document (archive `mise-en-prod-ui.zip`).

- **Ce qui est livré** : la plaque (`MpPlate`), le nom gravé (`MpEngraving`), le voyant de validation (`MpLed`), les 38 composants, les pièces SVG communes, une page de démonstration et un test de rendu.
- **Ce qui n'est pas dans ce périmètre** : le moteur de jeu côté serveur, la génération des ordres, les écrans du parcours (accueil, attente, lancement).
- **Références** : l'[atelier des composants de la maquette](https://claude.ai/artifact/81FN8kQxjXNAhp5qk7nx3Z) (aspect et gestes validés), et les [specs du jeu](https://claude.ai/artifact/6znBNLTgQkDsEZbRowfefU) (règles, grilles, étapes).
- **État** : les 38 composants se rendent avec leurs props par défaut et 1 à 2 variantes chacun, la vérification des types passe, et 9 composants ont été manipulés à la souris et au clavier dans Chrome. Aucun test avec des joueurs.

Principe directeur : tout ce qu'on affiche passe par des props ou des slots (couleurs, libellés, nombre d'éléments, consignes). Pour changer la logique d'un geste, on crée un nouveau composant ou une variante, sans toucher aux autres.

## Architecture

Un panneau est une grille CSS de plaques ; chaque plaque contient un seul mécanisme ; chaque mécanisme est un composant Vue qui dessine en SVG à partir de pièces communes. Le serveur Java décide de tout ce qui est règle (ordre en cours, bonne réponse, pénalités) ; le navigateur ne fait qu'afficher et remonter les gestes.

```
Panneau (grille CSS de 5×4, chaque plaque sur 1 case)
└─ MpPlate                 nom gravé + voyant + vis, 100 % de sa case
   ├─ MpEngraving          (slot label)
   ├─ MpLed                status venu du serveur
   └─ Mp<Mécanisme>        (slot par défaut) SVG dans son propre viewBox
      └─ core/svg.ts, color.ts, useMechanism.ts, frame.ts
```

| Couche | Dossier | Qui la modifie |
| --- | --- | --- |
| Jetons de couleur et polices | `src/styles/tokens.css` | rarement : change l'aspect de tout le jeu |
| Pièces et outils communs | `src/core/` | rarement : toute modification touche les 38 composants |
| Plaque, gravure, voyant | `src/components/` | rarement |
| Mécanismes | `src/components/mechanisms/` | souvent : un fichier par composant, indépendants entre eux |
| Catalogue | `src/catalogue.ts` | à chaque ajout : nom, logique serveur, emprise, variantes de test |
| Démonstration et tests | `playground/`, `tests/` | à chaque ajout |

- **Rendu** : chaque mécanisme est une fonction de rendu (`h()`), sans template, parce que le dessin est calculé (projection 2,5D, angles, positions). Le texte des écrans et le nom gravé sont en HTML et CSS, donc modifiables sans toucher au SVG.
- **Dépendances** : Vue 3.5 uniquement. Aucune image, aucune bibliothèque graphique : tout est vectoriel, net à toutes les tailles.
- **Intégration Nuxt** : copier `src/` ou l'ajouter comme couche, charger `tokens.css` et les deux polices (Barlow Condensed, JetBrains Mono), `ssr: false` (détail dans le README).

## Socle commun

Trois composants d'habillage et quatre fichiers d'outils servent à tous les mécanismes ; un mécanisme ne dessine que ce qui lui est propre.

| Élément | Rôle | Ce qu'on lui passe |
| --- | --- | --- |
| `MpPlate` | La plaque : bandeau du nom en haut (environ 20 % de la hauteur), voyant à droite du bandeau, vis aux coins, mécanisme centré dessous. Prend 100 % de sa case. | `label`, `status` ('ok', 'ko', null), `showLed`, `screws` ; slot par défaut = le mécanisme ; slot `label` = gravure sur mesure |
| `MpEngraving` | Le nom gravé : une ligne, en capitales, taille maximale qui tient (calcul CSS, unités de conteneur). | `label`, ou un slot |
| `MpLed` | Le voyant de validation, un seul par plaque. N'affiche que ce que le serveur décide. | `status`, `okColor`, `koColor` |
| `core/svg.ts` | Projection 2,5D (`K = 0,7`) et pièces : `box`, `cyl`, `well` (cuvette), `slot` (fente), `led`, `lcd` (écran), `keycap` (touche), `pushbutton`, `prism`, `flatText`. | coordonnées du repère du mécanisme |
| `core/color.ts` | Couleurs passées en props : toute couleur CSS ; teintes claires et sombres calculées par `color-mix()`. | `'#5b8cff'`, `'rgb(220 40 90)'`, `'var(--x)'` ou une palette complète |
| `core/useMechanism.ts` | Gestes et temps : `drag`, `spin` (tourner autour d'un axe), `tween`, `press` (touche), minuteries nettoyées au démontage, `useLocalModel` (v-model facultatif), `hitArea` (zone cliquable accessible). | — |
| `core/frame.ts` | Cadre SVG du mécanisme (`viewBox` ajusté, centré, « contain ») et props communes `disabled`, `ariaLabel`. | — |

Les coordonnées d'un geste sont converties dans le repère du mécanisme (`getScreenCTM`) : un composant reste juste à toutes les tailles d'affichage.

## Contrat d'un mécanisme

Tous les mécanismes suivent le même contrat, ce qui permet d'en ajouter ou d'en remplacer un sans toucher à la plaque ni au reste du panneau.

| Point | Règle |
| --- | --- |
| État | `modelValue` + `update:modelValue` (v-model). Facultatif : sans v-model, le composant garde son propre état. |
| Pendant le geste | `update:modelValue` suit le doigt (valeur provisoire). Rien ne part au serveur. |
| Geste fini | événement `action` avec un objet de données (voir le catalogue). C'est lui qu'on envoie au serveur. |
| Événements en plus | `cancel` (01), `open` (03), `digit` (17), `full` (26), `pick` (33), `complete` (34, 35). |
| Contenu | Couleurs, libellés, nombres d'éléments, zones, délais : toujours des props, avec une valeur par défaut. |
| Communes | `disabled` (grisé, aucune interaction), `ariaLabel` (nom lu par les lecteurs d'écran). |
| Validation | Aucun mécanisme ne décide si c'est bon : le serveur juge l'`action` et renvoie `status` à la plaque. |
| Pointeur | Pointer events (souris et tactile), capture du pointeur pendant un glisser, zones cliquables d'au moins 32 px affichés. |
| Clavier | Chaque zone cliquable est focusable ; Entrée ou Espace = clic ; flèches pour les réglages (potentiomètre, levier, sélecteur, vanne, curseur, molettes, joystick…). |
| Variante | Pour une autre logique de geste : copier le composant le plus proche, garder ce contrat, changer le geste. |

```vue
<MpPlate :label="module.label" :status="module.status">
  <MpVanne v-model="module.state" :max-crans="10" :green-zone="[6, 8]" @action="(p) => ws.send({ type: 'action', module: module.id, payload: p })" />
</MpPlate>
```

## Couleurs

Aucune couleur n'est écrite en dur dans les pièces communes : elles lisent des jetons CSS, et chaque mécanisme reçoit ses couleurs en props.

| Jeton | Valeur | Règle d'usage |
| --- | --- | --- |
| `--mp-ink` | #121829 | contours, encre |
| `--mp-plate-hi` / `--mp-plate` / `--mp-plate-lo` | #eef1f6 / #dfe4ee / #c3cad8 | dégradé de la plaque |
| `--mp-engrave` | #2a3150 | gravure du nom |
| `--mp-ok` | #6ee7b0 | validé : réservé au voyant de la plaque et au halo de réussite que l'écran joueur pose autour d'elle (décision du 28 nov. 2026) |
| `--mp-ko` | #ff5c5c | raté : réservé au voyant de la plaque (rouge depuis le 30 nov. 2026, orange avant) |
| `--mp-busy` | #ffab5e | en cours : geste puis attente du verdict, réservé au voyant de la plaque (30 nov. 2026) |
| `--mp-launch` | #d7202f | boutons de lancement, rien d'autre |
| `--mp-info` | #ffe066 | diodes d'information des mécanismes (crans, bits, ports…) |
| `--mp-screen` / `--mp-screen-text` | #05070e / #7ef0bd | fond et texte des écrans |

- **Couleur en prop** : toute couleur CSS est acceptée (`'#5b8cff'`, `'rgb(220 40 90)'`, `'hsl(…)'`, `'var(--ma-couleur)'`). Les reflets et les ombres d'une pièce sont calculés par le navigateur avec `color-mix()` : changer une couleur à chaud met à jour tout le volume.
- **Palette sur mesure** : à la place d'une couleur, on peut passer `{ light, base, mid, dark, deep }`.
- **Exemples** : couleur de gaine du câble (`cableColor`), couleurs des fils à couper (`wires[].color`), des fils à relier (`colors`), des badges, des disquettes, des pads, des capuchons de la table de mixage, de la zone verte des cadrans.
- **Teintes de départ** (bleu, jaune, vert, violet, orange, turquoise, blanc, gris) : `PALETTES` dans `core/color.ts`, mêmes valeurs que la maquette.

## Tailles, grille et responsive

Le panneau est une grille CSS ; chaque plaque remplit sa case et tout ce qu'elle contient se déduit de sa taille. Aucune position n'est fixée en pixels.

**Grille fixe** (décision du 28 nov. 2026, soir ; `REGLES.md` § 3) : en jeu, toutes les étapes se jouent sur une grille de 5 × 4 (décision du 30 nov. 2026, qui remplace le 6 × 5) et chaque composant prend **1 case** (256 × 129 sur 1366 × 768, zone libre du mécanisme 252 × 100 ; 210 × 100 en 6 × 5), quelle que soit l'emprise du tableau ci-dessous ; les cases sans commande sont des plaques vides. Les emprises « 2 en hauteur » et « bloc 2 × 2 » ne disent plus la place prise : elles ne servent qu'à composer les panneaux, c'est-à-dire à choisir quels composants tirer (`etapes.json`, clé `composition`, lot L1). Sur 1 case, certains composants deviennent petits (disquette, terminal, pavé, cadran, molettes, curseur) : à essayer dans `/bac-a-sable` et à la souris.

**Composants redessinés à plat** (décision du 30 nov. 2026) : la zone libre d'une case fait 207 × 77 px en 1366 × 768, presque trois fois plus large que haute, et chaque dessin s'y agrandit jusqu'à toucher le haut et le bas. Les composants dessinés pour 2 cases en hauteur ou un bloc de 2 × 2 y restaient petits : 14 d'entre eux avaient des zones cliquables de 9 à 29 px, sous les 32 px du contrat (disquette, cadran, molettes, micro-interrupteurs, fils, curseur, pads, terminal, pavé, matrice, collecteurs, badge, mixage, diodes). Leurs pièces sont réarrangées en largeur pour remplir la case. Leurs props, leur v-model, leurs événements, leurs `action`, leurs gestes et leurs noms pour les lecteurs d'écran ne changent pas. Seule exception : `MpDiodes` met 4 diodes par rangée par défaut (prop `columns`, 2 avant). Aucun composant n'est réduit, les 24 autres ne bougent pas.

| Composant | Largeur occupée | Plus petite zone cliquable | Ce qui change |
| --- | --- | --- | --- |
| 30 disquette | 47 → 91 % | 9 → 28 px | lecteur à gauche, disquettes en ligne à sa droite, zone ⏏ agrandie |
| 17 cadran | 38 → 84 % | 11 → 33 px | ⌫ à gauche du disque, ✓ à droite, couronne resserrée |
| 16 molettes | 48 → 85 % | 12 → 17 px | boîtier resserré, ▲ ▼ plus grandes, ✓ à droite |
| 24 micro-interrupteurs | 23 → 86 % | 12 → 20 px | écran en bandeau au-dessus, diodes et interrupteurs sur toute la largeur, valeurs plus grosses |
| 29 fils | 72 → 67 % | 12 → 37 px | fils verticaux, du bornier du fond au bornier de devant, côte à côte |
| 18 curseur | 50 → 90 % | 15 → 35 px | − à gauche de la fente, + à droite, écran au-dessus |
| 26 pads | 48 → 78 % | 15 → 34 px | ⌫ et ✓ en grandes touches à droite des diodes |
| 22 terminal | 44 → 86 % | 15 → 22 px | écran moins haut, deux rangées de touches équilibrées et étirées |
| 21 pavé | 58 → 78 % | 18 → 18 px | touches élargies |
| 27 matrice | 44 → 68 % | 19 → 20 px | colonnes élargies (jusqu'à 1,6 fois le pas) |
| 35 collecteurs | 40 → 87 % | 20 → 22 px | écran en bandeau au-dessus, rangées de touches étirées sur toute la largeur |
| 33 badge | 68 → 88 % | 22 → 25 px | lecteur moins haut, badges plus larges, nom du badge lisible |
| 20 mixage | 43 → 85 % | 27 → 37 px | chaque écran et son nom à gauche de son curseur |
| 25 diodes | 40 → 96 % | 29 → 40 px | une seule rangée de 4 |

Retouches du même jour, après essai dans `/bac-a-sable` :

- 08 levier à crans **couché** : la poignée glisse de gauche (cran 0) à droite, diodes et numéros en ligne sous la fente (26 → 86 % de la largeur). C'est le seul geste qui change : glisser à l'horizontale au lieu de la verticale ; les flèches du clavier marchent dans les deux sens.
- 14 manivelle et 15 vanne : ventilateur et manomètre à la taille de la manivelle et du volant, l'écran en bandeau au-dessus des deux (la poignée peut passer devant).
- 36 dynamo : même disposition que la manivelle, cadran de la taille de la manivelle à sa droite, la lampe en haut entre les deux.
- 17 cadran : ⌫ et ✓ l'une sous l'autre à droite, chiffres agrandis.
- 03 bouton sous capot : remonté, une marge sous les hachures.
- 28 câble : la fiche au repos à gauche, les ports à droite, plus gros, libellés lisibles (50 → 85 %).
- 31 joystick : manche plus court, flèches plus grandes et plus proches (environ +25 %).
- 27 matrice : nouvelle prop `cellColors`, une couleur d'éclairage par case (sinon `color`).
- `MpPlate` : les vis du bas ont la taille et le retrait de celles du haut, au-dessus du rebord sombre (avant : plus petites selon la taille de la case, et posées sur le rebord du coin arrondi). Les marges gauche et droite de la zone du mécanisme laissent 3 px de jour avec elles (au moins 4cqw) : aucun dessin ne touche une vis, en 6 × 5 comme en 6 × 4, 5 × 5 ou 5 × 4. Les dessins qui occupent toute la largeur y perdent environ 4 %.

Mesures dans une case de 211 × 100 px (1366 × 768, l'ancienne grille de 6 × 5), avec les props de `config/catalogue.json`, la variante la plus défavorable de chaque composant. **En 5 × 4** (case de 256 × 129, 30 nov. 2026), avec les retouches ci-dessus : la zone cliquable médiane passe de 56 à 68 px, aucun dessin ne touche une vis, et sept composants restent sous 32 px : molettes 19, pavé 24, micro-interrupteurs 24, matrice 3 × 3 25, terminal 26, collecteurs 26, badge 29 px. Six composants restent sous 32 px, faute de place : leurs touches s'empilent sur 3 ou 4 rangées (pavé, matrice 3 × 3, molettes ▲ chiffre ▼), ou 8 interrupteurs doivent tenir côte à côte (micro-interrupteurs). Le terminal, les collecteurs et le badge sont entre 22 et 25 px. Les molettes se font aussi rouler en glissant sur le chiffre (zone de 30 px). À juger à la souris sur les vrais PC (`RECETTE.md`).

| Emprise au catalogue | Composants | Place en jeu (écran 1366 × 768) |
| --- | --- | --- |
| 1 case | 01 à 12, 19, 23, 25, 31, 32, 38 | 1 case de 256 × 129 |
| 2 en hauteur | 13 à 16, 18, 20, 24, 26 à 30, 33 à 36 | 1 case de 256 × 129 |
| bloc 2 × 2 | 17, 21, 22, 37 | 1 case de 256 × 129 |

- **Plaque** : `MpPlate` est un conteneur (`container-type: size`). Bandeau du nom : `clamp(16px, 20cqh, 64px)` ; voyant : 55 % du bandeau ; mécanisme : tout le reste, avec une petite marge.
- **Nom gravé** : une ligne ; taille = la plus grande qui tient (hauteur du bandeau ou largeur libre divisée par le nombre de lettres).
- **Mécanisme** : SVG avec un `viewBox` cadré sur sa vraie emprise, `preserveAspectRatio="xMidYMid meet"` : il grandit et se centre seul dans la zone libre.
- **D'où viennent les emprises** : elles ont été choisies quand un composant pouvait occuper plusieurs cases (une case de 6×5 est plate, 210 × 100 : deux cases empilées grossissaient le mécanisme d'environ 2 fois). Depuis la grille fixe, elles ne servent qu'à composer les panneaux.
- **Écrans plus grands** : rien à changer, la grille grandit et les plaques suivent. En dessous de 1366 × 768, les cases deviennent trop petites pour certains gestes (molettes, pavé) : à éviter.

## Validation et échanges avec le serveur

Le navigateur envoie chaque `action` au serveur par WebSocket ; le serveur la compare à l'ordre en cours et renvoie le statut du voyant. Le contenu affiché (nom gravé, couleurs, messages des écrans) vient aussi du serveur, sous forme de props.

```json
{ "type": "action", "module": "m-07", "payload": { "crans": 4 }, "seq": 12 }
{ "type": "status", "module": "m-07", "status": "ok" }
{ "type": "props",  "module": "m-31", "props": { "message": "DISQUE PLEIN", "hint": "purge les logs", "tone": "warning" } }
```

| Logique serveur | Composants | Ce que le serveur vérifie |
| --- | --- | --- |
| appui | 01, 02, 03 | un appui pendant que l'ordre est actif |
| maintien | 04 | `completed: true` (charge complète) ; lâché avant la fin (`completed: false`) : rien, ni action ni erreur |
| rafale | 05 | jauge pleine |
| bascule | 06, 07, 09, 10 | la position demandée (`on`, `checked`, `unlocked`) |
| nombre | 08, 12, 14, 15, 18, 19, 24 | la valeur demandée (cran, tours, %, bits…) ; une autre valeur est un cran sur le chemin (touches ±, flèches, bits un par un) : ni coche ni erreur |
| choix | 13, 25, 28, 29, 30, 31 | l'option, le port, le fil, la disquette ou la direction demandés ; un autre port, fil, disquette, diode ou direction est une erreur ; une autre position du sélecteur (13, qui passe par les crans d'à côté), le câble débranché (28, étape obligée pour changer de port) ou le lecteur vidé (30) : ni coche ni erreur |
| multi-réglage | 20, 27 | toutes les valeurs ou toutes les cases demandées ; un réglage en chemin : ni coche ni erreur. Mixage : chaque curseur reçoit un niveau différent de l'actuel. Matrice : 2 ou 3 cases à allumer, toutes éteintes au départ |
| séquence | 16, 17, 21, 22, 26, 32, 35 | le code, le numéro, la commande, la suite ou le tracé exacts ; un autre est une erreur, ✓ sans rien saisi ou sans changer les molettes ne fait rien. Collecteurs (35) : chaque bon appui, ni coche ni erreur ; un mauvais est une erreur et remet à 1 |
| timing | 23 | `hit: true` (aiguille arrêtée dans la zone) ; arrêtée hors de la zone (`hit: false`) : rien |
| vitesse | 33, 36 | le bon badge et `ms` dans la fourchette ; la zone tenue assez longtemps. Badge passé hors de la fourchette : pas lu, rien |
| relier | 34 | chaque essai (`correct`), puis `complete` ; un mauvais essai est une erreur. Les fils restent reliés une fois le but atteint |
| viser | 11 | point recentré (`locked`) |
| affichage | 37, 38 | rien à vérifier : le serveur envoie le message et la consigne |

- **Voyant** : `status: 'ok'` dès qu'une action est validée, gardé jusqu'au panneau suivant ; `'ko'` pendant 3 s après une erreur, puis `'ok'` si le module était déjà validé, `null` sinon (décision du 28 nov. 2026, qui remplace « 3 s puis `null` »). Les règles d'exemple de la page de démonstration (`playground/rules.ts`) montrent un jugement possible pour chaque composant. `MpLed` a aussi un état `'busy'` (orange), qui ne vient pas du serveur : l'écran joueur l'affiche pendant un geste et l'attente du verdict (`REGLES.md` § 4, décision du 30 nov. 2026), et ne montre `'ok'` ou `'ko'` qu'après. Seuls `'ok'` et `'ko'` portent la classe `mp-led--on` ; `'busy'` porte `mp-led--busy`.
- **Ni coche ni erreur** (décisions du 28 nov. 2026, lots L3 et L4) : maintien lâché avant la fin, aiguille arrêtée hors de la zone, badge passé trop vite ou trop lent, valeur intermédiaire d'un nombre ou d'un multi-réglage, autre position du sélecteur, câble débranché, lecteur vidé, bon appui d'un collecteur ou bon fil relié avant le dernier, quand un ordre vise ce module. Le temps perdu suffit comme pénalité ; sans ordre sur le module, c'est le moteur qui décide (« Action demandée par aucun ordre », `REGLES.md` § 4).
- **État final des composants à plusieurs clics** (décision du 30 nov. 2026, `REGLES.md` § 4, « Erreurs ») : 08, 12, 13, 14, 15, 18, 19, 20, 24, 25 et 27 (clé `settle` de `config/catalogue.json`). Le composant émet toujours `action` à chaque geste fini, rien ne change dans la bibliothèque ; c'est l'écran joueur (`lib/attente.ts`) qui garde le dernier état et ne l'envoie au serveur qu'après 1,5 s sans contact avec la plaque (`timings.settleMs`). Pour les diodes (25), il envoie la dernière couleur de chaque diode touchée, une par une. Le serveur ne voit donc plus les valeurs intermédiaires.
- **Geste** (décision du 30 nov. 2026, `REGLES.md` § 3) : chaque composant a un geste dans `config/catalogue.json` (clé `gesture` : appuyer, tourner, taper…), qui sert à composer les panneaux, un même geste au plus une fois par panneau (deux en prod). Le bouton de lancement (02) n'y compte pas. Il ne change rien au composant.
- **Pénalités** : une `action` qui ne correspond à aucun ordre (mauvais badge, mauvais fil, mauvais port…) est une erreur ; c'est le serveur qui ajoute le temps.

## Catalogue des 38 composants

Chaque ligne donne le composant Vue, son emprise au catalogue (pensée pour l'ancienne grille de 6 × 5), ce que porte son v-model, ce qu'il émet quand le geste est fini, et les props de contenu qu'on peut régler. Le détail (types, valeurs par défaut) est en tête de chaque fichier.

| N° | Composant | Emprise | v-model | `action` émis | Props de contenu |
| --- | --- | --- | --- | --- | --- |
| 01 | `MpPoussoir` | 1 case | — | `{ pressed, ms }` (+ `cancel`) | `color`, `glow` |
| 02 | `MpChampignon` | 1 case | — | `{ hits }` | `color`, `collarColor`, `flashColor` |
| 03 | `MpSousCapot` | 1 case | — | `{ pressed }` (+ `open`) | `color`, `lidTint`, `stripeColor`, `closeAfter` |
| 04 | `MpMaintien` | 1 case | progression 0–1 | `{ completed, progress }` | `color`, `ledColor`, `ledCount`, `duration` |
| 05 | `MpPompe` | 1 case | niveau 0–100 | `{ full }` | `color`, `segmentColors`, `step`, `leak`, `resetAfter` |
| 06 | `MpTige` | 1 case | booléen | `{ on }` | `tilt` |
| 07 | `MpBascule` | 1 case | booléen | `{ on }` | `onLabel`, `offLabel`, `glowColor` |
| 08 | `MpLevierCrans` | 1 case | cran | `{ notch }` | `notches`, `handleColor`, `ledColor`, `showNumbers` |
| 09 | `MpCase` | 1 case | booléen | `{ checked }` | `color` |
| 10 | `MpCle` | 1 case | booléen | `{ unlocked }` | `color` |
| 11 | `MpRadar` | 1 case | — | `{ locked }` | `color`, `tolerance`, `drift`, `relockAfter` |
| 12 | `MpPotar` | 1 case | 0–max | `{ value }` | `max`, `ledColors`, `pointerColor` |
| 13 | `MpSelecteur` | 2 en hauteur | index | `{ index, option }` | `options`, `ledColor`, `sweep` |
| 14 | `MpManivelle` | 2 en hauteur | tours | `{ turns }` | `handleColor`, `fanGlow`, `unit`, `allowReverse`, `resetAfter` |
| 15 | `MpVanne` | 2 en hauteur | crans | `{ crans }` | `maxCrans`, `greenZone`, `color`, `zoneColor` |
| 16 | `MpMolettes` | 2 en hauteur | code ('427') | `{ code }` sur ✓ | `wheels`, `okColor`, `okLabel` |
| 17 | `MpCadran` | 2 × 2 | numéro | `{ number }` sur ✓ (+ `digit`) | `digits`, `maxDigits`, `okColor`, `clearColor` |
| 18 | `MpCurseur` | 2 en hauteur | min–max | `{ value }` | `min`, `max`, `step`, `unit`, `color`, `keyStep` |
| 19 | `MpCompteur` | 1 case | min–max | `{ value }` | `min`, `max`, `step`, `pad`, `minusLabel`, `plusLabel` |
| 20 | `MpMixage` | 2 en hauteur | niveaux \[ \] | `{ levels }` | `count`, `max`, `names`, `colors` |
| 21 | `MpPave` | 2 × 2 | saisie | `{ code, complete }` sur ✓ | `keys` (disposition), `length`, `mask`, `clearKey`, `okKey`, couleurs |
| 22 | `MpTerminal` | 2 × 2 | mots \[ \] | `{ command }` sur ⏎ | `words`, `maxLength`, `prompt`, libellés et couleurs |
| 23 | `MpAiguille` | 1 case | — | `{ hit, angle }` | `zone`, `sweep`, `period`, `zoneColor`, `buttonColor` |
| 24 | `MpDip` | 2 en hauteur | bits \[ \] | `{ bits, value }` | `count`, `labels`, `color`, `ledColor`, `showValue` |
| 25 | `MpDiodes` | 1 case | états \[ \] | `{ index, state, states }` | `count`, `columns`, `states` (nom + couleur), `labels` |
| 26 | `MpPads` | 2 en hauteur | suite \[ \] | `{ sequence, symbols }` sur ✓ (+ `full`) | `pads` (forme + couleur), `maxLength`, couleurs |
| 27 | `MpMatrice` | 2 en hauteur | cases \[ \] | `{ cells, lit }` | `rows`, `cols`, `colLabels`, `rowLabels`, `color`, `cellColors` |
| 28 | `MpCable` | 2 en hauteur | port | `{ port, label, value }` | `ports`, `cableColor`, `plugColor`, `ledColor` |
| 29 | `MpFils` | 2 en hauteur | coupés \[ \] | `{ index, name, cut }` | `wires` (couleur + nom), `restoreAfter`, `sparkColor` |
| 30 | `MpDisquette` | 2 en hauteur | disquette | `{ index, label }` | `disks` (étiquette + couleur), `emptyLabel` |
| 31 | `MpJoystick` | 1 case | direction | `{ direction }` | `directions`, `color`, `arrowColor` |
| 32 | `MpSchema` | 1 case | chemin \[ \] | `{ path }` | `rows`, `cols`, `color` |
| 33 | `MpBadge` | 2 en hauteur | — | `{ badge, name, ms }` (+ `pick`) | `badges` (nom + couleur), `message`, `minMs`, `maxMs` |
| 34 | `MpRelier` | 2 en hauteur | liaisons \[ \] | `{ left, right, correct }` (+ `complete`) | `colors`, `rightOrder`, `allowWrong`, `doneColor` |
| 35 | `MpCollecteurs` | 2 en hauteur | prochain nombre | `{ value, correct }` (+ `complete`) | `count`, `order`, `perRow`, `litColor`, `errorColor`, `reshuffle` |
| 36 | `MpDynamo` | 2 en hauteur | niveau | `{ held }` | `maxCrans`, `greenZone`, `decay`, `holdMs`, couleurs |
| 37 | `MpEcran` | 2 × 2 | — | — | `title`, `message`, `hint`, `tone`, `accent`, slot |
| 38 | `MpPetitEcran` | 1 case | — | — | `message`, `hint`, `tone`, `accent`, slot |

Exemple de modularité : `<MpCable :ports="[{ label: 'HDMI' }, { label: 'USB' }]" cable-color="rgb(220 40 90)" />` donne un câble rose à deux prises, sans toucher au code du composant.

## Écrans d'affichage 37 et 38

Les écrans ne se manipulent pas : le serveur y écrit l'erreur courante et, entre parenthèses, la consigne à suivre. Ils n'ont pas de voyant (`showLed: false` sur la plaque, la vis du coin revient).

| Prop | Grand (`MpEcran`) | Petit (`MpPetitEcran`) |
| --- | --- | --- |
| `title` | ligne de titre, ex. « ⚠ INCIDENT EN COURS » | — |
| `message` | message principal, retour à la ligne automatique | mot-clé d'état, ex. « DISQUE PLEIN » |
| `hint` | consigne, affichée entre parenthèses | idem |
| `tone` | `alert` rouge clair, `warning` orange, `ok` vert, `info` bleu : couleur du titre | couleur du message |
| `accent` | couleur libre qui remplace la tonalité | idem |
| slot par défaut | n'importe quel HTML posé à plat sur la vitre (icône, liste, compte à rebours…) | idem |
| Emprise au catalogue | bloc 2 × 2 | 1 case |

- Le texte est en HTML dans un `foreignObject` : il passe à la ligne seul et reste lisible à toutes les tailles.
- L'écran annonce ses changements aux lecteurs d'écran (`role="status"`, `aria-live="polite"`).
- **Ce n'est jamais un affichage à un seul joueur.** Pendant un incident (`REGLES.md` § 8), l'écran (37 ou 38) de **chaque** joueur s'allume en même temps, avec un contenu différent pour chacun selon son rôle dans l'incident (ex. l'un voit le nom de la bonne sauvegarde, un autre doit le choisir parmi plusieurs noms proches) : ils résolvent toujours l'incident ensemble, à la voix. Reste à décider : combien de temps un message reste affiché hors incident (une erreur isolée sur un seul panneau, le cas échéant).

## Tests et critères d'acceptation

Trois vérifications tournent déjà sur le code livré ; les critères ci-dessous valent pour chaque composant ajouté ou modifié.

| Vérification | Commande | Résultat actuel |
| --- | --- | --- |
| Rendu de chaque composant et de ses variantes, sur une plaque | `npm test` | les 38 se rendent, sans erreur ni valeur `NaN` ou `undefined` dans le dessin |
| Types (mode strict) | `npm run typecheck` | aucune erreur |
| Gestes dans un vrai navigateur (Chrome) | page de démonstration, `npm run dev` | 9 composants vérifiés : 01, 07, 08, 12 (au clavier), 17, 21, 22, 26, 29 ; voyant vert reçu à chaque bonne réponse |

Critères d'acceptation d'un composant :

- [ ] Il remplit sa plaque sur 1 case de la grille de 5 × 4 (256 × 129 en 1366 × 768, plus grande au-delà) sans déborder ni être coupé.
- [ ] Toutes ses couleurs, libellés et nombres d'éléments sont des props ; changer une prop met à jour le dessin sans recharger.
- [ ] Il émet `action` une seule fois par geste fini, avec les données listées au catalogue.
- [ ] Il marche avec et sans v-model.
- [ ] Les cas limites tiennent : clics répétés, suite déjà pleine, valeur hors bornes, geste abandonné (doigt sorti de la zone), `disabled`.
- [ ] Il se manipule au tactile et au clavier (Tab, Entrée ou Espace, flèches pour les réglages).
- [ ] Aucune minuterie ne continue après son démontage.
- [ ] Il est ajouté au catalogue avec au moins une variante, et `npm test` passe.

Pas encore testé : les 29 autres composants dans un navigateur, Safari et Firefox, une tablette tactile, et le comportement à 4 joueurs sur le réseau de la salle.

## Reste à faire

Déjà construit : le panneau en grille fixe de 5 × 4 et la liaison WebSocket de l'écran joueur (L5), le jugement des actions par les 12 logiques (L3, L4), les pénalités et le moteur de partie (L6), le serveur du jeu (L7), les polices embarquées (L9), l'arbitre et le classement (L10). Ce qui suit reste à construire ou à décider par l'équipe.

| Tâche | Où | Détail |
| --- | --- | --- |
| Contenu des écrans 37 et 38 | Java | message, consigne et tonalité pour chaque incident (L8) |
| Tests navigateur | Nuxt | les 29 composants pas encore manipulés ; Firefox, Safari, une tablette |
| Performance | Nuxt | 30 plaques animées à la fois (radar, aiguille, dynamo) sur les machines de la salle |

Décisions encore ouvertes :

- Pendant un incident, l'écran de **chaque** joueur s'allume en même temps avec son propre contenu (jamais un seul qui voit, les autres qui attendent) — voir `REGLES.md` § 8 et la note ci-dessus. Reste à fixer la durée d'affichage d'un message hors incident.

Décidé le 28 nov. 2026 :

- Voyant : vert jusqu'au panneau suivant après une action validée ; orange 3 s après une erreur (révisé le 28 nov. 2026, soir). Halo vert de 2 s autour de la plaque validée.
- Sons : aucun dans la V1. Clic, erreur, validation et ambiance pourront venir une fois la V1 validée.
- Taille d'écran : 1366 × 768 est la taille de référence, mais aucune taille n'est imposée ni vérifiée : la grille s'adapte à la fenêtre (révisé le 28 nov. 2026, soir).
