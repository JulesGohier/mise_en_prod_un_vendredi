# Changelog — Mise en prod un vendredi

## 30 nov. 2026

- **Après la première partie** (décisions de Jules, `REGLES.md` § 1 à 5) :
  (1) **variété** : 21 gestes (appuyer, tourner, taper un code…), un même
  geste au plus une fois par panneau, deux en prod ; composition par geste
  et pour l'équipe, la démo passe à 7 commandes par joueur ; le bouton de
  lancement ne compte ni parmi les commandes ni dans la variété : il
  s'ajoute chez son porteur, et « Livrer le site » n'est plus une action des
  ordres de la prod (54 actions en prod, 129 en tout avec les lancements) ; (2) **plus de
  compte à rebours** : ni sur les ordres ni sur le lancement, la limite de
  12 min reste ; (3) **état final** : compteur, potentiomètre, levier,
  vanne, curseur, manivelle, sélecteur, diodes, micro-interrupteurs, matrice
  et mixage n'envoient que leur état final, 1,5 s après le dernier contact,
  et les étapes intermédiaires ne coûtent plus d'erreur ; le digicode et les
  autres saisies gardent ✓. Config (`gesture`, `settle`, `gestureMax`,
  `settleMs`), tirage Java, moteur (lancement sans limite), écran joueur (`lib/attente.ts`, ordre sans secondes), faux
  serveur, tests. Détail dans `SPEC_LOTS.md`, « Révision du 30 nov. 2026
  (soir) ».

- **Grille de 5 × 4** (décision de l'équipe, `REGLES.md` § 2 à 4), au lieu
  du 6 × 5 : cases de 256 × 129 en 1366 × 768, composants environ 25 % plus
  grands, libellés à 12 px. Commandes par joueur : 9, 9, 11, 12, 14, 15, 18
  (surtout des appuis et des bascules en moins) ; la prod passe à 6 ordres de
  3 actions par joueur, 53 actions, 128 en tout avec les lancements (146
  avant). `config/etapes.json`, tests Java (`CatalogueTest`, `DrawTest`,
  `RobotsTest`) et des écrans alignés ; `contrat/panel.json` et
  `contrat/result.json` : valeurs d'exemple seulement. Le test CL-04 du faux
  serveur laisse passer 300 ms après l'arrêt des robots (il échouait par
  moments : une bascule touchée juste avant l'arrêt). Détail dans
  `SPEC_LOTS.md`, « Révision du 30 nov. 2026 ».

- `TYPOLOGIES.md` (proposition, rien de décidé) : typologies d'actions par
  logique, mécaniques de coordination entre panneaux (procédure, information
  croisée, code en morceaux, simultané, prérequis, relais, accord à trois),
  scénarios à trois rôles (vider le cache du stagiaire, tests logiques en
  séquence de couleurs, double clé…),
  cohérence des commandes par étape, classement des 185 commandes et ce
  qu'il manque pour tirer chaque étape dans son thème (9 cases en 5 × 4,
  une vingtaine à une trentaine de commandes à écrire).

- 14 composants redessinés à plat, pour remplir une case de jeu (207 × 77 px
  libres en 1366 × 768) : disquette, cadran, molettes, micro-interrupteurs,
  fils, curseur, pads, terminal, pavé, matrice, collecteurs, badge, mixage,
  diodes. Leurs pièces sont réarrangées en largeur ; props, v-model,
  événements, `action` et gestes inchangés (sauf `MpDiodes` : 4 diodes par
  rangée par défaut). Aucun composant réduit. Mesures avant et après dans
  `SPEC_COMPOSANTS.md` § Tailles : la plus petite zone cliquable passe par
  exemple de 9 à 28 px (disquette), de 11 à 33 px (cadran), de 12 à 37 px
  (fils). Six composants restent sous les 32 px du contrat, faute de place
  en hauteur ou en largeur : à juger à la souris sur les vrais PC.
- Retouches après essai dans le bac à sable (`SPEC_COMPOSANTS.md` § Tailles) :
  levier à crans couché (il glisse de gauche à droite), vanne et manivelle avec
  l'écran en bandeau au-dessus, dynamo sur le modèle de la manivelle (cadran
  agrandi, lampe en haut), cadran avec ⌫ et ✓ à droite, bouton sous capot
  remonté, câble à gauche et ports plus gros, joystick plus grand, couleur par
  case pour la matrice (`cellColors`), vis du bas des plaques alignées sur
  celles du haut, avec des marges qui empêchent tout dessin de les toucher ;
  micro-interrupteurs et collecteurs avec l'écran en bandeau au-dessus et
  leurs touches sur toute la largeur.
- Écran joueur : bandeau et zone de l'ordre en aspect terminal (fond d'écran,
  texte phosphore, lignes de balayage, barres en blocs, invite `$` et curseur
  clignotant). Habillage seulement : textes, tailles et mise en page inchangés.
- Attente du verdict (`REGLES.md` § 4) : pour qu'une réussite ne se trouve
  pas en tâtonnant, celui qui agit ne voit le résultat qu'à la fin de son
  geste plus 1,5 s (`timings.verdictMs`, nouveau réglage de
  `config/etapes.json`). En attendant, le voyant de la plaque est orange, et
  voyant, halo, coches, déploiement, pénalités et bulles restent gelés sur son
  écran (`ecrans/app/lib/retenue.ts`). Les coéquipiers voient tout tout de
  suite ; le serveur juge comme avant. Une erreur allume désormais le voyant
  en **rouge** (`--mp-ko`), 3 s pleines même affichée en retard ; l'orange
  devient « en cours » (`--mp-busy`, état `'busy'` de `MpLed`). Même attente
  dans `/bac-a-sable`. `src/core/color.ts` : valeur de repli de `--mp-ko`
  passée au rouge et `--mp-busy` ajouté aux couleurs réservées.
  `tests/navigateur/partie-complete.test.ts` : le robot ne refait pas une
  ligne avant 2 × `verdictMs` + 1,5 s après la fin de son geste, et ne relit
  pas l'ordre d'un écran figé (voyant orange). Trois parties de suite contre
  le vrai serveur : 146 actions chacune, 0 erreur, 0 ordre expiré, en 2:31,
  2:11 et 2:23 au chrono.
- Nouveau lot L13, après la soirée : matrice en séquence à deux joueurs (l'un
  voit la séquence sur sa matrice et la dicte, l'autre refait les cases dans
  l'ordre ; une erreur rejoue le circuit). Décisions et questions ouvertes dans
  `SPEC_LOTS.md`.
- `/bac-a-sable` : grilles d'essai (`?grille=6x5`, `6x4`, `5x5`), pour
  comparer avec celle du jeu, 5 × 4 depuis la même journée (voir plus haut).
  Bac à sable seulement. Sur une grille d'essai, la prod garde le plus grand
  multiple de 3 qui tient, et les autres étapes suivent la même proportion,
  en croissant du cahier à la prod.

## 29 nov. 2026

- L11 livré sur une seule machine : intégration et recette. Reste l'essai sur
  les vrais PC et la répétition générale, par l'équipe (`RECETTE.md`).
  - Une commande de build et une de lancement, dans `02_code` :
    `npm run build` (écrans puis WAR) et `npm run poste -- --poste poste-1
    --code <code>`. Cette dernière fixe le code, le poste, le journal et les
    résultats, et marche sous PowerShell comme sous Git Bash, sans
    `MSYS_NO_PATHCONV`.
  - `tests/navigateur/partie-complete.test.ts` : trois parties complètes de
    suite dans Chrome contre le vrai serveur, de la vraie page `/arbitre` au
    classement. Il est sauté sans `VRAI_SERVEUR`. Les trois parties sont
    livrées en 146 actions, sans erreur.
  - `FICHE_ARBITRE.md` (à imprimer) et `RECETTE.md` (check-list des vrais
    PC, mesures de la répétition, ce qui n'a pas pu être vérifié).
  - Le critère de L11 est écrit. La référence « § 7 » de L11 est corrigée :
    elle visait l'ancien lot 7 de § 10.
  - Constats pour l'équipe :
    - 9 composants n'ont aucun geste au clavier ;
    - le PC du serveur doit être dédié (pause CL-21 sur une machine
      chargée) ;
    - le nom de l'équipe reste dans le champ de `/arbitre` après une
      validation ;
    - CL-31 n'est pas tranché.

- Point de cohérence de `main` (L0 à L7, L9, L10, revue de L5). Tous les
  tests passent, et un essai de bout en bout (vrai serveur, trois onglets
  Chrome, arbitre en WebSocket) joue l'accueil, la démo, le lancement,
  l'étape 1, une erreur, CL-20 et l'abandon.
  - « Nouvelle équipe » : `validate` à l'accueil efface l'équipe et les
    prénoms (moteur, bouton de `/arbitre`). Avant, après un abandon,
    l'équipe suivante héritait des prénoms sans pouvoir les changer.
  - Icône vide dans `nuxt.config.ts` : Chrome ne demande plus
    `/favicon.ico` (404 et erreur dans la console sur le vrai serveur) ; le
    test contre le vrai serveur n'a plus d'exception pour lui.
  - Docs remises à l'état du code : `REGLES.md` § 1 (panneaux, première
    version), § 2 (remise à zéro), § 3 (maquette), § 9 (messages `referee`,
    `admit`, `waiting`, `validate`, arborescence) et risques ;
    `SPEC_COMPOSANTS.md` (grille fixe partout, L7 et L10 construits).
- L5 branché au vrai serveur (L7).
  - Écran « En attente de l'arbitre » pour l'onglet qui demande une place
    déjà tenue en cours de partie (CL-22, CL-24), puis son panneau quand
    l'arbitre l'accepte.
  - Contrat : nouveau message `waiting` (serveur → joueur,
    `contrat/waiting.json`), envoyé par `web/Serveur.java` quand il met
    l'onglet en attente. `waiting` devient obligatoire dans les places de
    l'`overview` côté TypeScript.
  - Faux serveur aligné sur L6 (CL-04 sur tous les modules, voyant vert
    éteint quand un ordre expire) et sur L7 (code arbitre, onglet en attente
    et `admit`, `waiting` dans l'`overview`, ni reprise ni ouverture de la
    démo automatiques ; `--ouverture-auto` pour les essais rapides).
    `/faux-arbitre` demande le code et accepte les onglets en attente.
  - Tests : `npm test` et `mvn test` couvrent l'attente ; essai dans Chrome
    contre le vrai serveur dans `tests/navigateur/vrai-serveur.test.ts`
    (sauté sans `VRAI_SERVEUR`), passé sur Payara Micro.
  - Ce qui reste pour L11 : `SPEC_LOTS.md`, L5, « Pour L11 ».
- L10 livré : pages `/arbitre` et `/classement`, résultats validés dans un
  fichier JSON (`miseenprod.results.Resultats`, route `/resultats` du WAR).
  - Ce qu'il fait :
    - `/arbitre` : code d'accès, équipe, démo, pause, reprise, pénalité,
      abandon, onglets en attente, état des places, validation ;
    - à la validation, le résultat va dans `resultats.json`
      (`MISEENPROD_RESULTATS`, sinon `resultats/`), relu au démarrage (CL-23) ;
    - `/classement` : classement du § 4 (ex aequo : même rang), lisible sans
      code ; import des fichiers des autres postes et export, avec le code ;
      un résultat importé deux fois ne compte qu'une fois.
  - Décisions de l'équipe : une partie abandonnée ne laisse aucun résultat ;
    hors classement seulement pour un volontaire (CL-30, CL-32), coché à la
    validation ; CL-31 reste aux organisateurs, hors logiciel ; « au calme »
    (CL-34) noté au classement ; « sur 146 » vérifié, toujours juste.
  - Contrat : `validate` porte `unranked` et `calm` ; l'exemple
    `result.json` passe de 164 actions (ancienne prod) à 146.
  - Réglage : `importMaxBytes` dans `config/serveur.json`.
  - Pour L11 (fiche arbitre, fichiers de résultats) : `SPEC_LOTS.md`, section
    « Livré » de L10.
- L7 livré : le serveur Jakarta EE (`miseenprod.web`, `miseenprod.results`).
  - Ce qu'il fait :
    - WebSocket sur `/ws` ;
    - places et jetons ;
    - arbitre identifié par un code que le serveur vérifie (fermeture 4003
      si le code est faux) ;
    - filtrage et limite de fréquence des messages (CL-26) ;
    - `ping` chaque seconde, et pause après 2 s de silence (CL-21) ;
    - un seul fil pour les messages et le tic de 100 ms (CL-11) ;
    - une file d'envoi par connexion ;
    - un journal JSON Lines par démarrage, que `Journal.rejouer` rejoue ;
    - l'application Nuxt servie par le WAR, avec renvoi vers l'application
      pour `/jouer`, `/arbitre`, `/classement` et `/bac-a-sable`, et les
      polices en `font/woff2`.
  - Décisions de l'équipe :
    - CL-22 réécrite dans `REGLES.md` : le PC de secours est accepté par
      l'arbitre, comme un deuxième onglet (CL-24), sans code à taper ;
    - le code arbitre reste hors du dépôt (`REGLES.md` § 9).
  - Contrat : nouveaux messages `referee` et `admit`, et `waiting` dans
    `overview`. Leurs types sont ajoutés dans `ecrans/app/types/contrat.ts`.
  - Nouveau fichier de réglages : `config/serveur.json`.
  - Tests : CL-20 à CL-24, CL-26, et une partie complète à trois robots à
    travers le serveur, sans fuite d'un poste à l'autre.
  - Ce que L10 utilise : `SPEC_LOTS.md`, section « Livré » de L7.
- L9 livré : Barlow Condensed (700) et JetBrains Mono (variable) embarquées
  dans `mise-en-prod-ui/src/styles/polices/` (woff2 du jeu latin, licence
  OFL jointe) et chargées par `tokens.css`. Plus aucun lien Google Fonts,
  ni dans les écrans ni dans les outils de la bibliothèque. Un test vérifie
  les sources et la sortie de `generate` ; un test Chrome vérifie le
  chargement avec le réseau externe coupé. Pas de son en V1.
- L6 livré : le moteur de partie, `Engine.step(GameState, GameEvent,
  GameConfig)` dans `miseenprod.engine`. Pur, rejouable (graine et journal),
  messages au format de `contrat/`. Il gère la démo, les six étapes, les
  ordres, la réserve de la prod, les pénalités, la limite de 12:00 et le
  classement (`Engine.RANKING`). Quatre décisions de l'équipe écrites dans
  `REGLES.md` : CL-04 sur tous les modules ; voyant éteint quand un ordre
  expire ; commande épuisée remise à neuf en prod ; lancement expiré hors des
  ordres expirés. Tests : CL-01 à CL-15, et 10 parties complètes à trois
  robots. Interface pour L7 dans `SPEC_LOTS.md`, L6.
- Point de cohérence de `main` après L6 et L9. Tous les tests passent
  (Java, bibliothèque, écrans, Chrome). Les props et les valeurs que le
  moteur envoie pour les 233 entrées du catalogue se rendent sans
  avertissement dans les composants Vue, et les composants émettent les
  payloads que lisent les logiques Java. Docs remises à jour : `README.md`,
  `SPEC_COMPOSANTS.md` § Reste à faire, `REGLES.md` § 9 (polices),
  convention du voyant dans L5. Écart noté dans L5 : le faux serveur ne
  suit pas encore CL-04 sur tous les modules ni l'extinction du voyant à
  l'expiration d'un ordre.

## 28 nov. 2026

- Tri complet de l'atelier des 38 composants (36 mécanismes + 2 écrans) :
  style encastré validé, voyant de validation unique par plaque, gravure du
  nom sur la plaque, mécanismes mesurés et agrandis, cas d'erreur revus un à
  un, nouveaux composants 33 (badge), 34 (câbles à relier), 35 (collecteurs),
  36 (dynamo), 37 (écran d'incident), 38 (petit écran). Détail dans
  l'historique de `../../claude/mise-en-prod-decisions.md` (projet claude.ai
  « Jeux PCI »).
- Écriture des 38 composants en Vue 3 / TypeScript, ultra-modulables (tout
  contenu affiché passe en props ou en slots). Bibliothèque `mise-en-prod-ui`
  ajoutée à `02_code/frontend/` : rendu SSR de chaque composant et de ses
  variantes vérifié, types stricts passés, 9 composants manipulés dans
  Chrome (01, 07, 08, 12, 17, 21, 22, 26, 29).
- `SPEC_COMPOSANTS.md` écrit : contrat, couleurs, tailles et grille,
  validation serveur, catalogue des 38 composants, écrans 37/38, tests,
  reste à faire.
- Dossier `01_design/` créé dans ce dépôt (à côté de celui du *PC en panne*) :
  `REGLES.md` repris de la version en ligne du 28 nov., avec une note sur
  ses sections 6, 7 et 10 (système de composants dépassé). `SPEC_LOTS.md`
  (brouillon) écrit pour planifier la suite.

### Correction (28 nov. 2026, soir)

- Les écrans 37/38 pendant un incident ne sont pas réservés à un seul joueur : les trois écrans s'allument en même temps, un par joueur, chacun avec son propre contenu (voir `REGLES.md` § 8). Corrigé dans `SPEC_COMPOSANTS.md` et `SPEC_LOTS.md` (lot L6), où une question posée à tort laissait entendre un affichage à un seul.

### Révision des lots et décisions (28 nov. 2026)

- `SPEC_LOTS.md` refait : 13 lots (L0 à L12) en 4 vagues, avec socle,
  tirage, moteur de partie, serveur et écran joueur.
- Décisions : Java 21 ; un agent pousse sur `main` après rebase et tests ;
  serveur d'application et contrat des gestes composés proposés par L0,
  validés par l'équipe ; composition des panneaux par emprise proposée par
  L1, validée par l'équipe ; textes du catalogue en premier jet par un
  agent, relus par l'équipe ; paires pièges gardées ; répliques franches
  par défaut ; voyant allumé 3 s ; écran de 1366 × 768 au minimum, qui
  s'adapte au-delà ; pas de son en V1 ; incidents (L8) et défis vocaux
  (L12) après une V1 validée.
- Compléments à `SPEC_LOTS.md` : mécanique des incidents dans L8, bouton de
  lancement et commandes de démo dans L1, client WebSocket dans L5, liste
  des composants de L3 corrigée (le 11 est dans L4 ; 08, 15 et 25
  ajoutés), choix du serveur d'application dans L0, code de la page arbitre
  dans L10, tests navigateur restants dans L11.
- `CLAUDE.md` (consignes communes aux agents) et `.gitignore` ajoutés à la
  racine.

### Lot L0 livré (28 nov. 2026)

- Décisions validées par l'équipe : serveur Payara Micro 7 ; `action`
  remplace `input` dans `REGLES.md` § 9 (avec `seq`, le numéro d'envoi) ;
  contrat Java `ComponentLogic` (entrée = payload du composant, gestes
  chronométrés mesurés par le navigateur).
- Ajoutés : `02_code/contrat/` (25 exemples de messages, `status` et `props`
  compris), `02_code/config/etapes.json` (composition par emprise
  provisoire, à remplacer par L1), `02_code/backend/` (Maven, test des
  exemples), `02_code/frontend/ecrans/` (Nuxt 4, types des messages, test des
  exemples, page de preuve avec `MpVanne`). Commandes dans `CLAUDE.md`.

### Lot L1 livré (28 nov. 2026)

- Décisions validées par l'équipe : prod à 24 commandes par joueur (20 d'une
  case, 3 hautes, un bloc 2 × 2) et 8 ordres, soit 140 actions hors démo au
  lieu de 158 (`REGLES.md` § 1 à 4 et § 11 corrigés) ; composition par
  emprise et par logique (`REGLES.md` § 3, clé `composition` de
  `etapes.json`, nouveau format) ; bouton de lancement sur 02
  `MpChampignon` ; couleurs : fils désignés par leur numéro, diodes à deux
  états, exception pour les câbles à relier (CL-33) ; démo en trois familles.
- Ajoutés : `02_code/config/catalogue.json` (185 commandes, 12 paires
  pièges, 41 commandes de démo, 7 boutons de lancement, exclamations) et son
  contrôle `CatalogueTest` (`mvn test`). Format dans `SPEC_LOTS.md`, lot L1.
- `contrat/panel.json` : le bouton de lancement de l'exemple passe de
  `MpPoussoir` à `MpChampignon`, pour suivre la décision.

### Lot L2 livré (28 nov. 2026)

- Décisions validées par l'équipe : scénario des ordres en tourniquet
  (`REGLES.md` § 4, avec son tableau) ; le serveur tire avec la graine quelle
  place tient chaque lettre de la rotation du lancement (`REGLES.md` § 2).
- Ajoutés : `miseenprod.engine.Draw` (rôles, panneaux, places des plaques,
  scénario des ordres) et son test `DrawTest` sur 1 000 graines. Interface
  dans `SPEC_LOTS.md`, lot L2.

### Lot L5 livré (28 nov. 2026)

- Décisions de l'équipe : libellés gravés par la bibliothèque telle quelle
  (une ligne, à la taille qui tient), ce qui remplace « 2 lignes, 14 px » dans
  `REGLES.md` § 3 ; place du poste dans l'adresse (`/jouer?place=A`) ; flash
  vert = voyant et bref halo `--mp-ok` (`REGLES.md` § 4, `SPEC_COMPOSANTS.md`).
- Ajoutés dans `02_code/frontend/ecrans/` : l'écran joueur `/jouer` (accueil,
  démo, bandeau, ordre, panneau, voiles, résultat, CL-25, CL-27), la page
  `/bac-a-sable`, le client WebSocket, le faux serveur (`npm run
  faux-serveur`), des tests Node (`npm test`) et un test dans Chrome (`npm run
  test:navigateur`). La page de preuve de L0 est remplacée par un sommaire.
- Conventions proposées pour L7 (WebSocket sur `/ws`, battement de cœur, codes
  de fermeture 4000 à 4999, `value` renvoyée après chaque action) : voir L5
  dans `SPEC_LOTS.md`.
- Suit les décisions de L1 : panneau à 1 case par plaque dans les étapes
  `singleCell` (4 × 3) ; faux serveur sur la composition de `etapes.json`, bouton
  de lancement sur 02 `MpChampignon`.

### Révision de L5 (28 nov. 2026, soir)

- Décisions de l'équipe : le voyant vert d'une action validée reste allumé
  jusqu'au panneau suivant, prod comprise (« Pas de marquage » retiré de
  `REGLES.md` § 4) ; halo vert de 2 s ; plus aucune taille d'écran imposée
  (vérification au lancement et CL-25 retirées de `REGLES.md` § 3 et § 5).
- Écran joueur, faux serveur et tests mis à jour. Les tests navigateur
  ferment leurs onglets même en cas d'échec, et `VISIBLE=1` les montre dans
  une vraie fenêtre Chrome.
- Décision de l'équipe : **grille fixe de 6 × 5 à toutes les étapes**, chaque
  commande sur 1 case (même taille de module partout), les cases libres en
  plaques vides ; nouveau tirage à chaque étape, avec les nombres de
  commandes de L1 (`REGLES.md` § 1 à 3, `SPEC_COMPOSANTS.md` § Tailles).
- L5 suit (panneau avec plaques vides, bac à sable par étape, faux serveur).
  L1 et L2 repassent à « à compléter » : `etapes.json`, `composition`,
  `Draw` (voir leurs sections dans `SPEC_LOTS.md`).
- Faux serveur : page d'arbitre d'essai `/faux-arbitre` (messages d'arbitre
  du contrat, vue `overview`), en attendant la page `/arbitre` de L10.

### Lot L3 livré (28 nov. 2026)

- Décisions de l'équipe, écrites dans `SPEC_COMPOSANTS.md` § Validation :
  ni coche ni erreur pour une valeur intermédiaire d'un nombre ou du
  sélecteur 13, pour le câble débranché (28) et le lecteur vidé (30) ; un
  maintien lâché avant la fin ne fait rien.
- Ajoutés dans `miseenprod.modules` : `Geste` (appui, maintien, rafale),
  `Bascule`, `Nombre`, `Choix` et `Commande` (lecture d'une entrée du
  catalogue), et la série de tests commune `LogiqueTest`, que L4 réutilise.
  Interface et conventions dans `SPEC_LOTS.md`, lot L3.

### Lot L4 livré (28 nov. 2026)

- Décisions de l'équipe, écrites dans `SPEC_COMPOSANTS.md` § Validation :
  aiguille hors de la zone et badge hors de la fourchette ne font rien ;
  mixage, tous les curseurs changent ; matrice, 2 ou 3 cases, départ éteint ;
  fils à relier gardés reliés une fois le but atteint.
- Ajoutés dans `miseenprod.modules` : `Geste.VISER`, `Geste.TIMING`,
  `Vitesse`, `Relier`, `MultiReglage`, `Sequence`, et leurs tests. La série
  commune `LogiqueTest` accepte un but atteint en plusieurs actions (relier,
  collecteurs). Détail dans `SPEC_LOTS.md`, lot L4.

### Lots L1 et L2 livrés : grille fixe de 6 × 5 (28 nov. 2026, soir)

- Décision de l'équipe : les clés `1`, `2v` et `2x2` de `composition`
  restent, avec les mêmes chiffres. Elles disent quels composants tirer
  (emprise au catalogue), et tous prennent 1 case. Tableaux de `REGLES.md`
  § 3 revus ; `SPEC_COMPOSANTS.md` § Tailles précisé.
- `etapes.json` : 6 × 5 à toutes les étapes, `singleCell` retiré. `Draw`
  place chaque plaque sur 1 case tirée parmi les 30 ; l'interface de
  `Draw.of` ne change pas. `CatalogueTest` et `DrawTest` ne demandent plus
  une grille pleine.
- Contrat : `contrat/panel.json` passe de 4 × 3 à 6 × 5 (accord de
  l'équipe), avec la ligne de `ecrans/tests/etat.test.ts` qui le lit.

### À faire ensuite (voir `SPEC_LOTS.md`)

Vague 1 : L1 à L5, en parallèle.
