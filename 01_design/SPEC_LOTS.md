# Spécification des lots

Ce que chaque lot doit faire, vu du design, pour le système à 38 composants
(remplace la section 10, dépassée, de `REGLES.md`). Les règles du jeu
restent `REGLES.md` (sections 1 à 5 et 8 à 9, à jour) et `SPEC_COMPOSANTS.md`
(contrat des composants) : ici on les traduit en travail.

Un lot passe à **prêt à coder** quand sa section **À décider** est vide.
**À vérifier à l'essai** contient ce qui se jouera et s'ajustera ensuite
(durées, équilibre) : un lot avec des choses à vérifier reste prêt à coder.

**Révision du 28 nov. 2026 (soir)** : la première version de ce fichier ne
distinguait pas assez les lots. Elle avait un « composant panneau » qui ne
couvrait que la grille (pas tout l'écran joueur), des « logiques des
composants » (contrat d'une plaque isolée) confondues avec un vrai « moteur
de partie » (étapes, ordres, pénalités, score), et aucun lot « socle » ni
« serveur » explicite. Corrigé ci-dessous : 13 lots, en 4 vagues.

---

## Révision du 30 nov. 2026 : grille de 5 × 4

Décidé par l'équipe (`REGLES.md` § 2 à 4) : toutes les étapes passent de 6 × 5
à 5 × 4, pour des cases plus grandes (256 × 129 au lieu de 211 × 100 en
1366 × 768). Commandes par joueur : 9, 9, 11, 12, 14, 15, 18 ; la prod passe à
6 ordres de 3 actions par joueur (53 actions, 128 en tout avec les
lancements). Les journaux des lots ci-dessous parlent encore du 6 × 5 : ils
datent d'avant. Ce qui a changé :

- L1 : `config/etapes.json` (`cols`, `rows`, `composition`, et en prod
  `ordersPerPlayer` et `split`) ; `CatalogueTest` attend le 5 × 4.
- L2 : `DrawTest` lit la grille et le nombre d'ordres dans la config ; le
  tirage lui-même n'a pas changé (1 000 graines, paires pièges comprises).
- L6 : `RobotsTest` attend 128 actions ; le moteur n'a pas changé.
- L5 : tests des écrans et du faux serveur ; le bac à sable propose 6 × 5,
  6 × 4 et 5 × 5 en essai.
- `contrat/panel.json` (5 × 4) et `contrat/result.json` (128 actions) :
  valeurs d'exemple seulement, format inchangé.

---

## Révision du 30 nov. 2026 (soir) : après la première partie

Trois retours de la première partie, tranchés par Jules (`REGLES.md` § 1 à 5) :

1. **Variété** : un même geste (appuyer, tourner, taper un code… 21 gestes)
   au plus une fois par panneau, deux en prod. Composition par geste et pour
   l'équipe ; la démo passe à 7 commandes par joueur. Le bouton de lancement
   ne compte ni parmi les commandes ni dans la variété : il s'ajoute chez son
   porteur, et « Livrer le site » n'est plus une action des ordres de la
   prod (54 actions en prod, 129 en tout avec les lancements, 128 avant).
2. **Plus de compte à rebours** : ni sur les ordres (`orderMs` à null
   partout), ni sur l'ordre de lancement (`timings.launchOrderMs` à null).
   La limite de 12 min de la partie reste.
3. **État final des composants à plusieurs clics** : jugé 1,5 s après le
   dernier contact (`timings.settleMs`) ; le digicode et les autres saisies
   gardent leur touche ✓.

Ce qui a changé, par lot :

- L1 : `config/catalogue.json` (clés `gesture` et `settle` de chaque
  composant) ; `config/etapes.json` (`composition` par geste et pour
  l'équipe, `gestureMax`, `orderMs` et `launchOrderMs` à null, `settleMs`,
  `settleReplyMs`). `CatalogueTest` vérifie les gestes, les compositions et
  qu'aucun geste ne manque de libellés sur deux étapes voisines.
- L2 : `Draw.java` répartit les gestes entre les trois panneaux (au plus
  `gestureMax` chacun ; le bouton de lancement en plus chez son porteur) et
  reprend toute la partie si une étape bute sur la précédente (paires
  pièges de la prod). Les ordres de la prod n'ont plus de place pour
  « Livrer le site ». `DrawTest` : 1 000 graines.
- L5 : `lib/attente.ts` et `useJeu` (état final après `settleMs` sans
  contact) ; zone de l'ordre sans colonne des secondes quand il n'y a pas de
  limite ; le faux serveur compose par geste (`faux-serveur/gestes.ts`), avec
  un seul leurre par étape.
- L6 : ordre de lancement sans limite si `launchOrderMs` est null ;
  `RobotsTest` attend 129 actions. Les tests d'expiration (CL-01, CL-02, CL-14, pause) tournent avec les
  minuteries d'avant (`Partie.MINUTEE`) : le mécanisme reste dans le moteur.
- Rien ne change dans `contrat/` ni dans la bibliothèque `mise-en-prod-ui`.

**À vérifier à l'essai** : la composition par geste (`REGLES.md` § 3) est
une première proposition, à rejouer ; la durée d'une partie sans compte à
rebours (12 min suffisent-elles ?) ; 1,5 s d'attente sur les compteurs.

---

## ⚠ Point à vérifier avant le lot 2 (Tirage)

Le tableau de composition des panneaux de `REGLES.md` § 3 (colonnes
Appuyer/Basculer/Choisir, ex. « 10/10/10 » en prod) a été écrit pour
l'ancien système à 3 logiques, où **chaque commande prenait 1 case**. Les
38 composants actuels ont des emprises différentes (1 case, 2 en hauteur,
2 × 2 — table de `SPEC_COMPOSANTS.md` § Tailles) : un panneau de 6 × 5
(30 cases) ne peut donc plus forcément recevoir 30 commandes individuelles
si certaines en prennent 2 ou 4. **Il faut recalculer, pour chaque étape,
une composition par emprise (pas seulement par logique) qui tienne dans la
grille.** **Décidé le 28 nov.** : l'agent du lot L1 propose cette
composition avec le catalogue, l'équipe la valide, puis elle est écrite dans
`REGLES.md` § 3 avant que L2 la code. **Fait le 28 nov.** : composition par
emprise et par logique, validée, écrite dans `REGLES.md` § 3 et dans la clé
`composition` de `02_code/config/etapes.json` (nouveau format, voir L1). La
prod passe à 24 commandes par joueur et 8 ordres (au lieu de 30 et 10).

---

## Les quatre vagues

```
VAGUE 0  (1 lot)        L0  socle et contrats
                          │
                          ├──────────────┬──────────────┬──────────────┐
VAGUE 1  (5 lots)         L1             L2             L3 + L4         L5
                          catalogue      tirage         logiques des    écran
                          des            équitable      composants      joueur
                          commandes      (Java)         (Java)          (Nuxt)
                          │              │              │               │
                          └──────┬───────┴───────┬──────┘               │
VAGUE 2  (2 lots)                L6              L7                     │
                                  moteur de       serveur                │
                                  partie (Java)   (Jakarta EE)           │
                                  │               │                     │
                      ┌───────────┼───────┬───────┴───────┬─────────────┘
VAGUE 3  (5 lots)     L8          L9      L10             L11
                      écrans      polices arbitre et      intégration,
                      37/38       et sons classement      recette
                      (incidents)                          │
                                                            L12
                                                            défis vocaux
```

Lot 0 bloque tout. Dans la vague 1, L1 à L5 peuvent avancer en même temps
(cinq agents). L5 (écran joueur) peut démarrer contre un faux serveur, sans
attendre L7. La vague 2 attend la fin de la vague 1 qui la concerne
directement (L6 attend L2+L3+L4, L7 attend L0+L6). La vague 3 attend L6/L7
et, pour L11, tout le reste. L8 (incidents) et L12 (défis vocaux) viennent
dans un second temps, une fois la V1 validée par une partie complète à trois
(décision du 28 nov.).

---

## État des lots

| Vague | Lot |                                                 | État                  | Ce qui manque                                                                        |
| ----- | --- | ----------------------------------------------- | --------------------- | ------------------------------------------------------------------------------------ |
| —     | —   | Composants Vue (bibliothèque `mise-en-prod-ui`) | **livré (prototype)** | 14 composants redessinés à plat le 30 nov. ; revue par l'équipe, essai à la souris sur les vrais PC, tests sur les 29 composants restants — voir `SPEC_COMPOSANTS.md` |
| 0     | L0  | Socle et contrats                               | **livré**             | —                                                                                    |
| 1     | L1  | Catalogue des commandes                         | **livré**             | relecture des textes par l'équipe ; 30 nov. (soir) : gestes, composition par geste, plus de compte à rebours |
| 1     | L2  | Tirage équitable (Java)                         | **livré**             | — (pour L6 : voir « Livré » dans L2) ; 30 nov. (soir) : un geste au plus une fois par panneau |
| 1     | L3  | Logiques des composants — simples               | **livré**             | — (pour L6 : voir « Livré » dans L3)                                                 |
| 1     | L4  | Logiques des composants — composées             | **livré**             | — (pour L6 : voir « Livré » dans L3 et L4)                                           |
| 1     | L5  | Écran joueur (Nuxt)                             | **livré**             | — (pour L11 : voir « Branché au vrai serveur » dans L5) ; 30 nov. : attente du verdict, aspect terminal, grilles d'essai du bac à sable ; 30 nov. (soir) : état final après 1,5 s, ordre sans secondes |
| 2     | L6  | Moteur de partie (Java)                         | **livré**             | — (pour L7 : voir « Livré » dans L6) ; 30 nov. (soir) : lancement sans limite, hors des ordres de la prod |
| 2     | L7  | Serveur (Jakarta EE 11 / WebSocket)             | **livré**             | — (pour L10 : voir « Livré » dans L7)                                                |
| 3     | L8  | Incidents : mécanique et écrans 37/38           | plus tard             | après une V1 validée ; mapper les 3 incidents sur des composants précis              |
| 3     | L9  | Polices et sons embarqués                       | **livré**             | pas de son dans la V1 ; pour L7 : voir « Pour L7 » dans L9                           |
| 3     | L10 | Arbitre et classement                           | **livré**             | — (pour L11 : voir « Livré » dans L10)                                               |
| 3     | L11 | Intégration, recette, répétition générale       | **livré** (une machine) | essai sur les vrais PC et répétition générale (`RECETTE.md`) ; tests des 29 composants, 30 plaques animées |
| 3     | L12 | Défis vocaux (priorité 2)                       | plus tard             | après une V1 validée ; test micros non fait (`REGLES.md` § 8)                        |
| —     | L13 | Matrice en séquence (à deux joueurs)            | après la soirée       | décisions du 30 nov. prises ; reste « À décider » (voir L13)                          |

---

## L0 — Socle et contrats

**Ce qu'il livre** :

- Le choix du serveur d'application, qui doit gérer Jakarta EE 11 :
  l'agent vérifie les candidats et en propose un, l'équipe valide avant
  la création du projet Maven (décision du 28 nov.).
- Un projet Maven (Jakarta EE 11, Java 21, JUnit) et un projet Nuxt
  (Vue 3, TypeScript strict, `ssr: false`) qui compilent et démarrent tous
  les deux, vides.
- La bibliothèque `mise-en-prod-ui` (déjà livrée, `02_code/frontend/`)
  intégrée au projet Nuxt comme dépendance ou couche : une page affiche un
  mécanisme au choix pour prouver le branchement.
- `contrat/` : un exemple JSON de chaque message de `REGLES.md` § 9 (`join`,
  `ready`, `input`, `panel`, `order`, `value`, `feedback`, `stage`,
  `progress`, `result`, `snapshot`, `setup`, `openDemo`, `skipToLaunch`,
  `restartDemo`, `resume`, `pause`, `abort`, `penalty`, `validate`,
  `overview`, `ping`/`pong`), plus `action` et `status` du contrat composant
  (`SPEC_COMPOSANTS.md` § Validation).
- Les types TypeScript correspondants, côté Nuxt.
- Le contrat Java des logiques de composant (interface étendue — voir L3),
  vide ou avec juste sa signature : les lots L3/L4 l'implémentent. Il fixe
  la forme des entrées composées (code, suite, tracé) : l'agent le propose,
  l'équipe le valide avant que L3 et L4 démarrent (décision du 28 nov.).
- Le format de `config/etapes.json` (grilles, quotas par étape, durées —
  `REGLES.md` § 2 et § 3) : tous les chiffres de réglage y vont, jamais en
  dur dans le code.
- Les commandes de build et de test des deux projets, ajoutées au
  `CLAUDE.md` de la racine.

**Fini quand** : les deux projets compilent/démarrent, un test Java et un
test TypeScript lisent les mêmes exemples de `contrat/` sans erreur, et la
page de preuve affiche un mécanisme de la bibliothèque dans l'app Nuxt.

**Dépend de** : rien.

**Livré le 28 nov. 2026** (commandes dans le `CLAUDE.md` de la racine) :

- Serveur d'application : Payara Micro 7 (validé par l'équipe).
- `action` remplace `input` (`REGLES.md` § 9) : `{ type, module, payload,
  seq }`, où `payload` est l'objet émis tel quel par le composant.
- Contrat Java validé : `ComponentLogic<C, V, I, G>` et `Verdict`, dans
  `02_code/backend/src/main/java/miseenprod/modules/`. L'entrée est le
  `payload` de l'`action` ; les gestes chronométrés (04, 23, 33, 36) arrivent
  mesurés par le navigateur.
- `02_code/contrat/` (25 exemples, `props` compris), `02_code/config/etapes.json`,
  `02_code/backend/` (Maven, WAR), `02_code/frontend/ecrans/` (Nuxt 4 ; types
  des messages dans `app/types/contrat.ts` ; page de preuve sur `/`).
- Dans l'app Nuxt, `noUncheckedIndexedAccess` est désactivé : la
  bibliothèque ne le respecte pas (option hors `strict`).

## L1 — Catalogue des commandes

**Ce qu'il livre** : un fichier (`config/catalogue.json`) qui donne, pour
chacun des 38 composants, une liste de commandes utilisables — un libellé,
les valeurs ou options possibles, et de quoi construire la phrase d'un
ordre (« Les gars ! Faut activer le pare-feu ! »).

**Pourquoi un nouveau catalogue** : l'ancien (`REGLES.md` § 7, 255
commandes) a été écrit pour 8 apparences et 3 logiques. Les 38 composants
actuels couvrent 12 logiques très différentes : le format d'une entrée doit
être repensé par logique, pas seulement copié.

**Ce qu'il livre aussi** :

- Le bouton de lancement : quel composant le porte (couleur `--mp-launch`),
  les 7 boutons, de « Initialiser le projet » à « Livrer le site », et les
  gros boutons leurres comme `DEPLOY` ou `SHIP IT` (`REGLES.md` § 2).
- Les commandes de la démo, à part et très simples (`REGLES.md` § 2
  « La démo »).
- La composition des panneaux par emprise, à faire valider (point ⚠). Elle
  remplace la composition provisoire « tout en 1 case » de
  `02_code/config/etapes.json` (clé `composition` de chaque étape).
- Un script de contrôle réécrit pour ce format : pas de doublon, 22
  caractères au plus, quotas par emprise.

**Décidé le 28 nov.** :

- Textes : l'agent écrit un premier jet dans l'esprit de l'ancien catalogue
  (`REGLES.md` § 7), l'équipe relit et coupe ce qui ne la fait pas rire.
- Paires pièges : gardées (`REGLES.md` § 3).
- Répliques : version franche par défaut (`REGLES.md` § 8).

**Dépend de** : rien pour démarrer (contenu), le format exact pour finir
dépend de L0.

**Livré le 28 nov. 2026** :

- Décisions validées par l'équipe : prod à 24 commandes par joueur (20 d'une
  case, 3 hautes, un bloc 2 × 2), 8 ordres, 71 actions et un lancement ; ~~en
  4 × 3 toutes les plaques tiennent sur 1 case, ailleurs chacune prend son
  emprise du 6 × 5~~ (remplacé par la grille fixe, voir plus bas) ; bouton de lancement porté par 02 `MpChampignon` ;
  fils (29) désignés par leur numéro, diodes (25) à deux états, câbles à
  relier (34) admis malgré leurs couleurs (CL-33) ; démo en trois familles
  (appuyer, basculer, régler) ; écrans 37/38 hors composition en V1.
- `02_code/config/catalogue.json` : 185 commandes (12 paires pièges), 41
  commandes de démo, 7 boutons de lancement, 10 exclamations (avec leur
  version soft). Contrôle : `CatalogueTest` (`mvn test` dans
  `02_code/backend`), à relancer après chaque retouche des textes.
- Format du catalogue. `components` donne la logique et l'emprise des 38
  composants (même contenu que `catalogue.ts`, vérifié par le test). Une
  entrée de `commands` ou `demo` :

  | Champ | Rôle |
  | --- | --- |
  | `component` | composant Vue ; la logique et l'emprise en découlent |
  | `label` | nom gravé, 22 caractères au plus, unique dans tout le fichier (casse ignorée) |
  | `props` | facultatif : props Vue fixes, renvoyées par `props()` |
  | `phrase` | à l'infinitif, contient le libellé ; `{v}` = le but, `{d}` = le nom de la diode (25) |
  | `values` | buts possibles : valeur brute dite telle quelle, ou `{ "value", "say" }` ; absent = tous les buts que permettent les props |
  | `trap` | nom de la paire piège : exactement 2 entrées du même composant |

  `describe()` remplace `{v}` par le `say` du but, ou par sa valeur ; le
  moteur ajoute « Faut … ! » et une exclamation. `launch.buttons` donne le
  libellé de chaque étape, qui est aussi sa phrase (« Faut livrer le
  site ! »). Ce que dit `{v}`, par composant :

  | Composants | `{v}` | `values` |
  | --- | --- | --- |
  | 01-05, 11, 23, 34, 35, 36 | aucun (un seul but) | aucun |
  | 06, 07, 09, 10 | le `say` (le verbe) | obligatoire : `true` et `false` |
  | 08, 12, 15, 18, 19, 24 | le nombre | facultatif (défaut : la plage des props) |
  | 14 | le nombre de tours | obligatoire (pas de maximum) |
  | 13, 28, 30 | l'option, le port, l'étiquette | facultatif (défaut : toutes) |
  | 29 | numéro imprimé et nom : « 2 (bleu) » | facultatif (défaut : tous les fils) |
  | 25 | le `say` de l'état ; `{d}` = libellé de la diode | obligatoire |
  | 31 | le `say` de la direction | obligatoire |
  | 16, 17, 21, 22 | le code, le numéro, la commande | obligatoire |
  | 26 | noms des pads, séparés par « , » | obligatoire (suites de noms) |
  | 32 | le `say` du tracé (« un L ») | obligatoire (`value` = chemin) |
  | 20 | « nom niveau » séparés par « , » | aucun : tiré par L4 |
  | 27 | repères allumés : « A1, B2 et C3 » | aucun : tiré par L4 |
  | 33 | le nom du badge | facultatif (défaut : tous) |
  | 37, 38 | pas de phrase : `props` = affichage au repos | — |

- Nouveau format de la clé `composition` de `etapes.json` (pour L2) :
  `{ "<emprise>": { "<logique>": n } }`, par panneau de joueur ; l'emprise est
  celle du composant au catalogue, chaque plaque prend 1 case (voir plus
  bas) ; le bouton de lancement prend une place « 1 / appui » de son
  porteur ; la démo pioche dans `demo`. Prod : `ordersPerPlayer` 8, `split`
  8/8/8.
- Pour L3/L4 : 29 Fils ne remet pas un fil coupé, un panneau peut donc
  épuiser ses buts avant la prod ; 14 Manivelle est réglée en
  `allowReverse` pour que le nombre de tours soit une valeur absolue.

**Grille fixe, livrée le 28 nov. 2026 (soir)** (`REGLES.md` § 3 « Grille
fixe ») : toutes les étapes se jouent sur une grille de 6 × 5, chaque
commande sur 1 case, les cases libres en plaques vides ; les nombres de
commandes par étape ne changent pas (12, 12, 14, 15, 18, 19, 24).

- `etapes.json` : `cols` 6 et `rows` 5 à toutes les étapes ; `singleCell`
  retiré.
- `composition` (décision de l'équipe) : les clés `1`, `2v` et `2x2` restent
  et gardent leurs chiffres. Elles désignent l'emprise du composant au
  catalogue et servent à choisir quels composants tirer, pour que toutes les
  équipes aient le même mélange. Tous sont dessinés sur 1 case ; un composant
  injouable en petit se retire du catalogue, sans toucher au code. Tableaux
  de `REGLES.md` § 3 revus (colonnes renommées, plaques vides ajoutées).
- `CatalogueTest` : la grille n'a plus à être remplie ; il vérifie le 6 × 5
  à chaque étape et au plus 30 commandes par panneau.
- `contrat/panel.json` passe à `cols` 6 et `rows` 5 (avec l'accord de
  l'équipe), et la ligne qui le lit dans `ecrans/tests/etat.test.ts` aussi.

## L2 — Tirage équitable (Java)

**Ce qu'il livre** : lecture du catalogue, composition des panneaux par
étape (quotas, paires pièges), scénario des ordres (répartition par joueur
de `REGLES.md` § 4), rotation du bouton de lancement (`REGLES.md` § 2),
tirage reproductible par graine (rejouabilité, `REGLES.md` § 3).

**Fini quand** : 1 000 tirages respectent les quotas par emprise (voir le
point ⚠), aucun libellé en double dans une étape ni entre deux étapes
consécutives, chaque paire piège reste groupée, et la rotation
annonceur/porteur du bouton suit le tableau de `REGLES.md` § 2.

**Dépend de** : L0 (contrats), le format de L1 (peut démarrer contre un
catalogue factice en attendant le contenu définitif).

**Livré le 28 nov. 2026** :

- Décisions validées par l'équipe : scénario des ordres en tourniquet
  (`REGLES.md` § 4, avec son tableau) ; le serveur tire avec la graine quelle
  place tient chaque lettre de la rotation du lancement (`REGLES.md` § 2).
- `miseenprod.engine.Draw.of(catalogue, etapes, graine)` reçoit les
  `JsonObject` déjà lus de `config/` ; pur, `java.util.Random` à graine. Il
  renvoie `roles` (lettre de la rotation → place `A`, `B` ou `C` du contrat)
  et `stages` : la démo puis les six étapes, chacune avec `announcer` et
  `holder` (des places), `panels` (place → plaques rangées ligne par ligne :
  entrée du catalogue, `launch`, `col` et `row` de sa case, à partir de 1
  comme dans `panel.json`) et `orders` (place lectrice → ses
  ordres dans l'ordre, chacun la liste des places qui exécutent ses
  actions ; le lancement n'y est pas, il suit le dernier ordre).
- Méthode : exactement `trapPairs` paires pièges entières, puis des
  commandes hors piège jusqu'aux quotas de `composition` ; le bouton de
  lancement (composant et props de `launch`, libellé de `launch.buttons`)
  prend une place « 1 / appui » du porteur ; chaque plaque sur 1 case tirée
  parmi les `cols` × `rows`. Si le hasard mène à une impasse (paires pièges,
  quotas), l'étape est retirée avec la même graine (100 essais, puis une
  erreur).
- Pour L6 : restent à tirer les identifiants des modules (`m-01`…), les
  valeurs de départ et les buts. En démo, « une action de chaque famille par
  joueur » (`REGLES.md` § 2) se règle au choix des modules visés : le
  scénario ne le garantit pas seul. Les maps sont rangées par place, leur
  parcours ne dépend pas de la JVM.
- Contrôle : `DrawTest` (`mvn test`), 1 000 graines.

**Grille fixe, livrée le 28 nov. 2026 (soir)** (`REGLES.md` § 3 « Grille
fixe ») : `Draw` place chaque plaque sur 1 case de la grille de 6 × 5 à
toutes les étapes, au hasard parmi les 30 cases ; les cases restantes ne
reçoivent rien (l'écran y met des plaques vides). L'interface de `Draw.of`
ne change pas ; seuls les tirages d'une même graine diffèrent d'avant.
`DrawTest`, sur 1 000 graines : exactement les commandes de `composition`,
1 case chacune, sans chevauchement, dans le 6 × 5 ; plus de grille pleine.
Pour L6 : le message `panel` envoie `cols` 6 et `rows` 5 (ceux de l'étape).

## L3 — Logiques des composants : simples (Java)

**Ce qu'il livre** : le contrat étendu d'une logique de composant (succède
à `ModuleDefinition` de `REGLES.md` § 6, écrit dans L0 et validé le
28 nov. : `ComponentLogic` dans `02_code/backend/src/main/java/miseenprod/modules/`, pour couvrir des
entrées composées et pas seulement une valeur scalaire), et une
implémentation pour les 6 logiques à entrée simple : appui, maintien,
rafale, bascule, choix, nombre (composants 01-03 appui, 04 maintien,
05 rafale, 06-07/09-10 bascule, 08/12/14/15/18/19/24 nombre, 13/25/28-31
choix ; le 11, radar, est la logique « viser » de L4).

**Fini quand** : chaque logique passe la même série de tests (but différent
de la valeur, but atteignable, entrée invalide refusée, phrase non vide —
`REGLES.md` § 6), et vérifie exactement ce que décrit
`SPEC_COMPOSANTS.md` § Validation pour ses composants.

**Dépend de** : L0 (le contrat étendu).

**Livré le 28 nov. 2026** (dans `02_code/backend/src/main/java/miseenprod/modules/`) :

- Décisions de l'équipe, écrites dans `SPEC_COMPOSANTS.md` § Validation : une
  valeur intermédiaire d'un nombre ou du sélecteur 13, le câble débranché (28)
  et le lecteur vidé (30) donnent `EN_COURS` (ni coche ni erreur) ; un
  maintien lâché avant la fin (`completed: false`) est sans effet
  (`hasEffect` faux). Un autre port, fil, disquette, diode ou direction, ou la
  mauvaise position d'une bascule, donne `RATE`.
- Six logiques : `Geste.APPUI`, `Geste.MAINTIEN`, `Geste.RAFALE` (une classe :
  pas de valeur, un seul but, aller au bout du geste), `new Bascule()`,
  `new Nombre()`, `new Choix()`. `logic()` donne le nom de `catalogue.json` ;
  le moteur choisit la logique par `components[component].logic`. `config()`
  lit une entrée de `commands` ou `demo`, et aussi l'entrée du bouton de
  lancement fabriquée par `Draw` (sans phrase : le libellé, initiale en
  minuscule, en tient lieu). `Commande` porte ce que toutes lisent de l'entrée.
- Valeurs (`valueJson`, le v-model du composant) : `null` pour 01-05 et le
  joystick 31 (le manche revient au centre) ; un booléen (bascules) ; un
  nombre, ou pour le DIP 24 ses bits, poids fort en premier ; un index pour
  13, 28 et 30 (−1 = au repos) ; l'état de chaque diode (25) ; « coupé » par
  fil (29). Valeur de départ tirée parmi les buts possibles, sauf le câble au
  repos, le lecteur vide et les fils intacts.
- Choix faits sans règle écrite (à revoir si besoin) : appui, maintien, rafale
  et joystick ne sont jamais `isSatisfied` (geste à refaire, comme un bouton,
  `REGLES.md` § 4) ; les champs redondants du payload (`option`, `label`,
  `name`) doivent correspondre à l'index, les tableaux (`bits`, `cut`,
  `states`) ne sont pas relus ; les listes en props (`options`, `ports`,
  `wires`, `disks`, `states`, `labels`, `directions`) n'ont pas de valeur par
  défaut : l'entrée doit les donner (elles le font toutes).
- Pour L6 : `randomGoal` des fils (29) lève `IllegalStateException` quand tous
  sont coupés (un fil ne revient pas, voir L1) : ne pas y créer d'ordre.
  `hasEffect` faux : ne rien faire du tout (ni `apply`, ni `judge`). Les
  `Map` de `config()` gardent l'ordre du catalogue : même graine, même but.
- Contrôle : `mvn test`. `LogiqueTest` (série commune, sur chaque commande du
  catalogue de la logique, 200 graines) : but différent de la valeur, but
  atteignable (payload du composant Vue → `ATTEINT`), entrée invalide
  refusée, phrase non vide et sans `{`. Une classe par logique (`AppuiTest`…
  `ChoixTest`) l'hérite et ajoute les cas de § Validation. Pour une nouvelle
  logique : hériter de `LogiqueTest<C, V, I, G>`, donner `logique()`,
  `gagnant()` (les payloads qui atteignent le but, chacun `EN_COURS` sauf le
  dernier), `invalides()`, `garde()` à faux si la valeur ne garde pas le but
  une fois atteint, et `ordresDeSuite()` à 1 si un but atteint épuise le
  module.

## L4 — Logiques des composants : composées (Java)

**Ce qu'il livre** : les 6 logiques à entrée composée : multi-réglage (20,
27), séquence (16, 17, 21, 22, 26, 32, 35), timing (23), vitesse (33, 36),
relier (34), viser (11).

**Fini quand** : même critère que L3, pour ces six logiques.

**Dépend de** : L0 (le contrat étendu). Peut avancer en parallèle de L3.

**Livré le 28 nov. 2026** (dans `02_code/backend/src/main/java/miseenprod/modules/`) :

- Décisions de l'équipe, écrites dans `SPEC_COMPOSANTS.md` § Validation :
  aiguille arrêtée hors de la zone et badge passé hors de la fourchette ne
  font rien ; un réglage en chemin d'un multi-réglage, un bon appui d'un
  collecteur et un bon fil relié avant le dernier donnent `EN_COURS` ; un
  mauvais badge, un mauvais fil, un mauvais appui ou une saisie fausse
  donnent `RATE`. Mixage : chaque curseur change de niveau à chaque but.
  Matrice : 2 ou 3 cases à allumer, toute éteinte au départ. Les fils à relier
  restent reliés une fois le but atteint.
- Six logiques : `Geste.VISER` et `Geste.TIMING` (même classe que l'appui),
  `new Vitesse()`, `new Relier()`, `new MultiReglage()`, `new Sequence()`.
  Avec L3, les 36 mécanismes ont leur logique ; 37 et 38 (affichage) n'en ont
  pas besoin.
- Valeurs (`valueJson`) : `null` pour 11, 23, 33 et 36 ; la borne de chaque
  fil (34, −1 = libre) ; les niveaux (20) ; un booléen par case (27) ; le code
  des molettes (16) ; le prochain nombre attendu (35) ; `null` pour les autres
  séquences, que le composant vide après l'envoi. `Sequence` garde entrée,
  but et valeur en JSON, dans la forme du payload (`"427"`,
  `["triangle","rond"]`, `[0,3,6]`).
- Choix faits sans règle écrite (à revoir si besoin) : le serveur refait
  lui-même `correct` (34, 35) ; ✓ sans rien saisi, ou molettes envoyées sans
  changement (CL-05), ne fait rien ; le tracé (32) doit être exact, sens
  compris (un L à l'envers est un autre tracé) ; seules les molettes gardent
  leur code et sont `isSatisfied` (validées toutes seules en prod). Le serveur
  n'envoie pas de `message` au badge : le composant affiche lui-même « Trop
  vite » ou « Trop lent ». Les bornes des fils à relier suivent `rightOrder`
  (par défaut celui du composant, le même à chaque partie : `props()` ne
  reçoit pas la graine) ; `allowWrong` est refusé par `config()`. La longueur
  maximale du terminal (`maxLength`) n'est pas vérifiée.
- Pour L6 : `randomGoal` de 34 lève `IllegalStateException` une fois tout
  relié, comme 29 quand tous les fils sont coupés : ne pas y créer d'ordre.
  Relier (34) et collecteurs (35) atteignent le but en plusieurs actions :
  `EN_COURS` jusqu'à la dernière.
- Contrôle : `mvn test` (75 tests). La série commune de L3 sert telle quelle ;
  `gagnant()` y donne désormais une liste de payloads, et `ordresDeSuite()`
  passe à 1 pour 34.

## L5 — Écran joueur (Nuxt)

**Ce qu'il livre** : l'écran complet d'un joueur — accueil (prénom, « Prêt »
— `REGLES.md` § 3 « Déroulé à un poste »), démo (`REGLES.md` § 2 « La
démo »), bandeau (étape, progression, chrono — `REGLES.md` § 3 « L'écran
d'un joueur »), affichage de l'ordre en cours avec son compte à rebours,
composant panneau (grille qui place les plaques selon leur emprise, à
partir de la liste envoyée par le serveur), retours visuels (flash vert sur
une action réussie — `REGLES.md` § 4), transitions entre étapes (écran
« Nouveau panneau », 5 s), vérification de la taille d'écran au lancement,
page `/bac-a-sable` (chaque composant à sa vraie taille, sans serveur),
et le client WebSocket : connexion, `ping`/`pong`, reconnexion toutes les
0,5 s avec le jeton de l'onglet (CL-20), application du `snapshot`, envoi
des `action` et application des `status`/`props` reçus (`REGLES.md` § 9,
`SPEC_COMPOSANTS.md` § Validation).

**Fini quand** : la grille 6 × 5 tient en 1366 × 768 avec les libellés les
plus longs, sans défilement ; trois onglets, contre un faux serveur
(un WebSocket simulé, écrit dans ce lot),
jouent une démo et une étape complètes ; CL-25 et CL-27 (`REGLES.md` § 5)
sont couverts.

**Dépend de** : L0 (socle Nuxt + bibliothèque intégrée). Ne dépend pas de
L7 (serveur) pour démarrer : avance contre un faux serveur, se branche au
vrai une fois prêt.

**Livré le 28 nov. 2026** (dans `02_code/frontend/ecrans/`) :

- Décisions de l'équipe, reportées dans `REGLES.md` § 3, § 4 et § 5 et dans
  `SPEC_COMPOSANTS.md` : libellés gravés par `MpEngraving` tel quel (une
  ligne, environ 10 px pour 22 caractères en 6 × 5), place du poste dans
  l'adresse (`/jouer?place=A`), flash vert = halo `--mp-ok` de 2 s et voyant
  vert gardé jusqu'au panneau suivant, prod comprise (« Pas de marquage »
  retiré) ; aucune taille d'écran imposée (vérification au lancement et
  CL-25 retirées, donc hors du critère « Fini quand » ci-dessus).
- `/jouer?place=A|B|C` : accueil (prénom, « Prêt »), démo libre et guidée,
  bandeau (étape, progression, chrono, pénalités), ordre et compte à rebours
  (actions numérotées en prod, « Reste à l'écoute »), composant panneau,
  voyants et halo, bulles (« Pas encore ! », « Pipeline cassé »), gel,
  voiles « Nouveau panneau », compte à rebours, pause, connexion perdue,
  résultat. CL-27 : menu, sélection et glisser bloqués.
- `/bac-a-sable` : la grille fixe de 6 × 5 avec, pour chaque étape, son
  nombre de commandes (le reste en plaques vides), ou pleine (« 30 ») ; les
  38 composants y passent par planches, à leur vraie taille, avec des
  libellés de 22 caractères, sans serveur. La page mesure elle-même la taille
  des cases, le défilement et les libellés tronqués.
- Client WebSocket (`app/lib/connexion.ts`) et état (`app/lib/etat.ts`) :
  logique pure, testée sous Node.
- Faux serveur (`faux-serveur/`, `npm run faux-serveur`) : il parle le format
  de `02_code/contrat/`, joue tout le déroulé avec les durées, pénalités et
  grilles de `config/etapes.json`, mais avec ses propres panneaux, ordres et
  jugement. En attendant L10, il sert une page d'arbitre d'essai,
  `/faux-arbitre` : elle envoie les messages d'arbitre du contrat (`setup`,
  `openDemo`, `pause`, `penalty`…) et affiche l'`overview` que le faux serveur
  pousse à toute connexion sans place. Le clavier du terminal marche aussi.
- Tests : `npm test` (état, client, grille, CL-27, trois robots qui
  jouent contre le faux serveur, CL-20, CL-21, CL-12, CL-15, gel, voyants) ;
  `npm run test:navigateur` (Chrome installé, piloté par puppeteer-core :
  grille fixe en 1366 × 768 avec des cases de même taille à chaque étape,
  petite fenêtre jouable, trois onglets qui jouent la
  démo et l'étape 1 au clavier, voyant vert gardé, écran de prod, CL-20,
  CL-27 ; `VISIBLE=1` pour le regarder dans une vraie fenêtre).

**Conventions que le vrai serveur (L7) doit suivre** (choisies par L5, pas
écrites ailleurs ; à valider par l'équipe quand L7 démarre) :

- WebSocket sur `/ws`, à la même adresse que les écrans (réglage `wsUrl` de
  `nuxt.config.ts`, surchargé par `NUXT_PUBLIC_WS_URL`).
- Battement de cœur : l'écran répond `pong` à chaque `ping` et envoie lui-même
  un `ping` par seconde ; tout message reçu compte comme signe de vie. Sans
  rien du serveur pendant 3 s (`pauseAfterMs` + `pingMs`), l'écran rouvre la
  connexion.
- Une fermeture avec un code de 4000 à 4999 est un refus définitif : l'écran
  affiche la raison et ne se reconnecte plus. Le faux serveur utilise 4001
  (place ouverte dans un autre onglet, CL-24) et 4002 (place inconnue).
- Réponse à `join` et à `ready` : un `snapshot`. L'écran considère le joueur
  prêt quand `name` n'est plus `null`.
- Après chaque `action`, le serveur renvoie la `value` du module (même si
  elle n'a pas changé) : l'écran affiche la valeur provisoire du geste, et le
  `value` la recale.
- Voyant : le serveur envoie `status: ok` à chaque action validée et ne
  l'éteint plus avant le panneau suivant, sauf si l'ordre qui l'a cochée
  expire (`null`, décision du 29 nov. 2026, L6) ; après une erreur, `ko`, puis 3 s
  plus tard `ok` si le module était déjà validé dans l'étape, `null` sinon.
  Le `snapshot` ne porte pas les voyants : après chaque `snapshot`, le
  serveur renvoie un `status: ok` pour chaque module déjà validé de l'étape.
- Démo → étape 1 : phase `countdown` portant l'étape 1 (panneau de l'étape 1
  envoyé au début du compte à rebours). Entre deux étapes : phase
  `transition`, avec le nouveau panneau envoyé au début. Reprise après une
  pause : `countdown`, et l'écran affiche « Reprise ».
- Un `order` dont `lines` est vide affiche « Reste à l'écoute ».

**À vérifier** :

- Grille fixe (décision du 28 nov. 2026, soir) : le panneau affiche la grille
  `cols` × `rows` du message `panel`, chaque plaque sur 1 case, et met une
  plaque vide dans chaque case libre. L1 et L2 ont suivi le 28 nov. au soir :
  `etapes.json` et `Draw` sont en 6 × 5 à toutes les étapes.
- Le faux serveur suit déjà la grille fixe : la grille de la prod (6 × 5) à
  toutes les étapes, le nombre de commandes de la `composition` de
  `etapes.json`, le bouton de lancement sur 02 `MpChampignon`. Ses
  composants, libellés et ordres restent factices : il ne lit pas
  `catalogue.json`.
- ~~Le faux serveur ne suit pas encore deux décisions prises par L6 le 29 nov.
  (CL-04 sur tous les modules, voyant vert éteint quand un ordre expire).~~
  Fait le 29 nov. 2026, voir « Branché au vrai serveur » ci-dessous.
- `REGLES.md` § 3 « État visible » (chaque module affiche sa valeur en texte)
  n'est pas tenu par tous les composants de la bibliothèque (tige, case, clé,
  potentiomètre…). Ce n'est pas du ressort de L5.
- Les hauteurs du bandeau et de l'ordre et la durée du halo (2 s) sont dans
  `app/app.config.ts` : `02_code/config/` était réservé à L1 pendant ce lot.

**Branché au vrai serveur le 29 nov. 2026** (après L7) :

- Écran « En attente de l'arbitre » (CL-22, CL-24) : un onglet qui demande
  une place déjà tenue, en cours de partie, le reçoit à la place de l'accueil,
  puis son panneau quand l'arbitre l'accepte (`admit`). L'ancien onglet
  affiche « Connexion refusée » (4001).
- Contrat : nouveau message serveur → joueur `{ "type": "waiting" }`
  (`contrat/waiting.json`). `web/Serveur.java` l'envoie dans `rejoindre`,
  quand il met l'onglet en attente ; la fin de l'attente est le `snapshot`
  qui suit `admit`. Un onglet en attente qui se reconnecte le reçoit de
  nouveau. `waiting` devient obligatoire dans les places de l'`overview`
  (`app/types/contrat.ts`), puisque les deux serveurs l'envoient.
- Faux serveur aligné :
  - sur L6 : CL-04 sur tous les modules (le geste ignoré ne relance pas les
    300 ms, l'écran est recalé par `value`) ; un ordre qui expire éteint le
    voyant vert de ses actions cochées, sauf module déjà servi par un ordre
    réussi de l'étape ;
  - sur L7, chaque point de « Différences avec le faux serveur » : l'`overview`
    ne part qu'après `referee {code}` (code faux : 4003 ; code de
    `MISEENPROD_CODE_ARBITRE`, sinon 6 chiffres tirés et écrits sur la
    console) ; pas de reprise automatique (option `repriseAuto` retirée) ;
    pas d'ouverture automatique de la démo (`--ouverture-auto` la remet, pour
    les essais rapides et les tests) ; un nouvel onglet en jeu attend
    `admit`, et `waiting` est dans l'`overview` ; `ping` vers toutes les
    connexions.
  - `/faux-arbitre` demande le code (gardé dans l'onglet) et a un bouton
    « Accepter » par place en attente.
- Tests : `npm test` (attente puis acceptation, code faux, CL-21 reprise par
  l'arbitre, CL-04 sur une bascule, voyant éteint à l'expiration) ;
  `mvn test` (`ServeurTest` et `FuiteTest` : l'onglet en attente reçoit
  `waiting`, et rien du jeu). Dans Chrome contre le vrai serveur :
  `tests/navigateur/vrai-serveur.test.ts`, sauté sans `VRAI_SERVEUR` (mode
  d'emploi en tête du fichier) : connexion, rafraîchissement (CL-20), onglet
  en attente puis accepté, ancien onglet refusé.

**Pour L11** :

- L'essai contre le vrai serveur ne couvre que la connexion, le
  rafraîchissement et l'onglet en attente : aucune partie complète à trois
  n'a été jouée dans Chrome contre le serveur Java (seuls les robots de
  `FuiteTest` l'ont fait). L'arbitre y est simulé par une connexion
  WebSocket du test, pas par la page `/arbitre` de L10.
- Il faut le relancer sur les vrais PC et le vrai réseau, après la commande
  unique de build (`npm run generate` puis `mvn package`). Fait le 29 nov.
  sur une seule machine, Payara Micro sur le port 8180 : il passe en 5 s.
  Sous Git Bash, Payara se lance avec `MSYS_NO_PATHCONV=1` et le chemin
  Windows du jar, sinon `--contextroot /` est converti en chemin et `/jouer`
  répond 404.
- Limite de L7 toujours là : Chrome copie le sessionStorage quand on
  duplique un onglet, donc un onglet dupliqué remplace l'autre sans
  validation.
- Ce que le faux serveur ne suit toujours pas (hors de la liste de L7) : le
  blocage d'une seconde après un code arbitre faux, le `result` envoyé à
  l'arbitre, et `openDemo` qui attend trois joueurs prêts. Ses panneaux,
  ordres et jugement restent factices.

## L6 — Moteur de partie (Java)

**Ce qu'il livre** : la machine d'état pure du jeu — vie d'un ordre
(création, réservation, exécution, réussite, expiration — `REGLES.md` § 4),
progression des étapes et de la démo (`REGLES.md` § 2), bouton de
lancement et sa rotation, réserve de la prod (« tout sert », `REGLES.md`
§ 4), pénalités (`REGLES.md` § 4, tableau), score et classement, limite de
12 minutes. Fonction pure `StepResult step(GameState, GameEvent,
GameConfig)` (`REGLES.md` § 9 « Le moteur ») : ni réseau, ni horloge, ni
hasard non reproductible (tick 100 ms, graine).

**Fini quand** : les cas limites CL-01 à CL-15 (`REGLES.md` § 5) sont
testés par JUnit, et un test automatique (trois « robots ») rejoue une
partie complète — démo, six étapes, lancements, avec des ordres qui expirent
en prod — sans blocage, jusqu'au site livré ou au chrono épuisé.

**Dépend de** : L2 (tirage, au moins son interface — peut démarrer contre
un tirage factice), L3 + L4 (logiques des composants, au moins leur
contrat).

**Livré le 29 nov. 2026** (dans `02_code/backend/src/main/java/miseenprod/engine/`) :

- Décisions de l'équipe, écrites dans `REGLES.md` § 4 et § 5 : CL-04 vaut
  pour tous les modules, bascules et compteurs compris ; quand un ordre
  expire, le voyant vert de ses actions déjà cochées s'éteint ; en prod, une
  commande sans but possible (fils 29 tous coupés, câbles 34 tous reliés) est
  remise à sa valeur de départ quand on la demande ; un ordre de lancement
  expiré (CL-14) ne compte pas parmi les ordres expirés.
- Interface pour L7 :

  ```java
  GameConfig config = new GameConfig(catalogue, etapes);  // JsonObject lus dans config/
  GameState state = GameState.initial();
  StepResult r = Engine.step(state, event, config);      // r.state() : le nouvel état
  for (Outgoing o : r.out()) envoyer(o.seat(), o.message());  // dans l'ordre
  ```

  `step` ne modifie jamais l'état reçu : il travaille sur une copie. Si
  `step` lève une exception (un bug), l'ancien état reste valable. Un tic,
  une action ou une commande, tout passe par la même file (CL-11), et les
  messages sont des `JsonObject` aux clés de `contrat/<type>.json`.
- Événements (`GameEvent`, tous des records) :

  | Événement | Qui l'envoie |
  | --- | --- |
  | `Tick()` | L7, toutes les `timings.tickMs` (100 ms) ; il vaut 100 ms de jeu, sans argument |
  | `Join(seat)` | L7, une fois le `join` accepté (jeton vérifié, CL-20, CL-24) |
  | `Ready(seat, name)`, `Action(seat, module, payload, seq)` | le joueur, après le `join` |
  | `Setup(team)`, `OpenDemo(seed)`, `SkipToLaunch()`, `RestartDemo()`, `Pause()`, `Resume()`, `Abort()`, `Validate()`, `Penalty(ms, reason)` | l'arbitre ; L7 tire la graine d'`OpenDemo` et la garde au journal |

  `Pause()` vient aussi de L7 quand un poste se tait plus de 2 s (CL-21) ;
  la reprise reste une commande de l'arbitre. Le moteur ignore ce qui
  arrive au mauvais moment (`OpenDemo` sans trois joueurs prêts, `Setup`
  hors de l'accueil…).
- Ce qui reste à L7 : `ping`/`pong`, places et jetons, fermetures 4001 et
  4002, battement de cœur, limite de fréquence, journal. **L7 ajoute
  `token` à chaque `snapshot`** que sort le moteur (le moteur n'a pas les
  jetons). L'`overview` n'est pas poussé par `step` : L7 l'obtient par
  `state.overview(connected)` quand il veut (après chaque pas, ou chaque
  seconde). Le moteur vérifie lui-même le module (de ce panneau), la valeur
  (`parseInput`) et le moment (la phase) de chaque action (CL-26).
- Ce que le moteur envoie : `Join`, `Ready`, `Abort`, `Validate` →
  `snapshot` (avec, après un `Join`, un `status: ok` par module déjà validé
  et le `result` si la partie est finie) ; `OpenDemo` et chaque lancement →
  `panel` et `progress` aux trois places, puis `stage` ; `Action` → `value`
  (sauf module sans valeur), `status`, `order` au lecteur dont une ligne se
  coche, `progress`, `feedback` (gel, « Pipeline cassé », « Pas encore ! ») ;
  `Tick` → ce qui arrive à échéance (fin de démo libre, de compte à
  rebours ou de transition, ordre suivant 1 s après une réussite, ordre
  expiré, voyant orange éteint, 12:00 et `result`).
- Lecture pour L7 et L10 : `phase()`, `stage()`, `team()`, `names()`,
  `seed()` (à ne pas montrer avant la fin), `result()` (le message `result`
  de la partie finie, sinon null), et `Engine.RANKING`, le comparateur du
  classement sur des messages `result` (`REGLES.md` § 4).
- Choix faits avec l'accord de l'équipe : le temps du moteur avance au
  tic près (les 300 ms de CL-04 valent 3 tics) ; `OpenDemo` attend trois
  joueurs prêts ; en démo guidée, le k-ième ordre de chaque lecteur vise une
  famille tirée par la graine (appuyer, basculer, régler), donc chacun en
  exécute une de chaque ; un ordre prend d'abord des modules pas encore
  validés dans l'étape, et l'ordre qui remplace un ordre expiré évite ses
  commandes quand il peut ; pas de pénalité d'arbitre à l'accueil, en démo ni
  après la fin ; bulles affichées `launchLockMs` (« Pipeline cassé »),
  `ledMs` (« Pas encore ! ») et `spam.freezeMs` (gel) ; vert bref à chaque
  geste de la démo libre ; exclamations franches seulement (pas de réglage
  « soft » dans `config/`, il viendra avec L8) ; identifiants `m-01`, `m-02`…
  jamais réutilisés dans une partie ; `Abort` garde l'équipe et les
  prénoms, `Validate` les efface. Le chrono n'est pas renvoyé toutes les
  5 s : l'écran le prolonge lui-même depuis le dernier `progress`.
- Contrôle : `mvn test` dans `02_code/backend`. `EngineTest` : CL-01 à
  CL-15 (CL-07 par les robots), commande épuisée en prod, pause et reprise,
  abandon, validation, reconnexion, pénalité d'arbitre, état reçu inchangé,
  classement. `RobotsTest` : 10 parties complètes à trois robots (démo
  guidée, six étapes, lancements, 3 ordres expirés en prod), livrées en
  146 actions, sans erreur. À chaque tic : au plus 9 modules réservés avant
  la prod, et en prod la réserve égale exactement ce qu'il reste à demander
  (CL-07). Les robots vérifient aussi qu'en démo, chacun fait une action de
  chaque famille, que chaque message a les clés de son exemple de
  `contrat/`, qu'une place ne reçoit que ses modules et qu'un ordre n'en
  nomme aucun. Enfin, le journal rejoue la partie à l'identique. Les robots
  reprennent les `gagnant()` des tests de L3 et L4 par
  `src/test/java/miseenprod/modules/Gagnants.java` (test seulement ;
  `main/modules` n'a pas changé).

## L7 — Serveur (Jakarta EE 11 / WebSocket)

**Ce qu'il livre** : endpoint WebSocket Jakarta (`REGLES.md` § 9), places et
jetons par poste, filtrage de chaque message (place, module, valeur,
moment — CL-26), battement de cœur (`ping` 1 s, pause après 2 s de
silence), pause et reprise, reconnexion avec `snapshot`, journal de la
partie (fichiers JSON, pas de base de données), service des fichiers
statiques Nuxt (`nuxt generate` → WAR) pour `/jouer`, `/arbitre`,
`/classement`, `/bac-a-sable`.

**Fini quand** : CL-20 à CL-24 et CL-26 (`REGLES.md` § 5 « Technique ») sont
testés, et un test prouve que rien du panneau ou des ordres d'un autre
joueur ne fuite dans les messages envoyés à un poste.

**Dépend de** : L0 (contrats), L6 (le moteur, au moins son interface pure).

**Livré le 29 nov. 2026** (dans `02_code/backend/src/main/java/miseenprod/web/`
et `results/`) :

- Décisions de l'équipe :
  - CL-22 réécrite dans `REGLES.md` § 5 : le PC de secours n'a pas de code à
    taper, l'arbitre l'accepte depuis sa page. C'est le même mécanisme que
    CL-24.
  - Le code de la page arbitre est vérifié par le serveur (`REGLES.md` § 9).
  - Le journal est au format JSON Lines, un fichier par démarrage.
  - Les réglages du serveur sont dans `config/serveur.json`.
  - Les conventions de L5 sont gardées toutes ; 4003 s'y ajoute.
- Fichiers :

  | Fichier | Rôle |
  | --- | --- |
  | `web/Serveur.java` | le cœur, sans conteneur : places et jetons, arbitre, filtrage, limite de fréquence, battement de cœur, pas du moteur, journal |
  | `web/PointWs.java` | `@ServerEndpoint("/ws")` : passe chaque message à la file de la partie ; envois asynchrones, un à la fois (`web/Envois.java`) |
  | `web/Demarrage.java` | `@WebListener` : lit `config/` dans le WAR, ouvre le journal, crée le serveur et sa file (un seul fil, un `Tick` toutes les `tickMs`) |
  | `web/Application.java` | `/jouer`, `/arbitre`, `/classement`, `/bac-a-sable` renvoient `index.html` ; rien d'autre (`/_nuxt/` intact, 404 ailleurs) |
  | `results/Journal.java` | écriture du journal et `Journal.rejouer(fichier, sortie)` |
  | `webapp/WEB-INF/web.xml` | `woff2` servi en `font/woff2` (L9) |

- Comment une connexion devient joueur ou arbitre :
  - **Joueur** : `join {seat, token}`.
    - Place inconnue : fermeture 4002.
    - Place sans jeton, ou bon jeton (CL-20) : la connexion prend la place.
      Le moteur reçoit `Join`, et son `snapshot` part avec le `token`.
      L'ancienne connexion de la place est fermée en 4001.
    - Jeton absent ou faux : à l'accueil, le nouvel onglet remplace l'ancien
      (nouveau jeton, l'ancien est fermé en 4001). Hors de l'accueil, il
      attend et ne reçoit que des `ping`, jusqu'à ce que l'arbitre l'accepte
      (CL-22, CL-24).
  - **Arbitre** : `referee {code}`.
    - Bon code : la connexion reçoit l'`overview` après chaque événement et
      chaque seconde, puis le `result` quand la partie finit (et dès la
      connexion si elle est déjà finie).
    - Code faux : fermeture 4003, et plus aucun essai pendant
      `refereeRetryMs`, pour tout le serveur.
    - Le code vient de `MISEENPROD_CODE_ARBITRE`. Sans cette variable,
      6 chiffres sont tirés au démarrage et écrits sur la console de Payara.
      Il n'est jamais écrit dans le dépôt ni dans le journal.
- Pour L10, ce que la page arbitre envoie :
  - d'abord `referee {code}` ;
  - puis les messages d'arbitre du contrat : `setup`, `openDemo`,
    `skipToLaunch`, `restartDemo`, `pause`, `resume`, `abort`, `validate`,
    `penalty {ms > 0, reason}` ;
  - et `admit {seat}`, qui accepte le dernier onglet en attente sur cette
    place ; les autres onglets en attente sont fermés en 4001.

  Le serveur tire lui-même la graine d'`openDemo`.
- Pour L10, ce que la page arbitre reçoit :
  - **`overview`** : celui du moteur, avec `waiting` en plus dans chaque
    place (`contrat/overview.json`). `connected` vaut vrai si la place a une
    connexion entendue depuis moins de `pauseAfterMs`.
  - **`result`** : le message du moteur (`contrat/result.json`).
- Pour L10, ce qui sert à valider un résultat : le Java de L10 peut lire
  dans `Serveur.state()` l'équipe, les prénoms, `result()` et `seed()`
  (la graine, montrable une fois la partie finie). C'est à faire avant de
  passer `Validate` au moteur, dans `Serveur.arbitrer`, qui efface tout.
  Rien n'est écrit dans un fichier de résultats : c'est L10.
- Filtrage (CL-26) :
  - le message doit être un objet JSON avec un `type` texte ;
  - un joueur peut envoyer `ping`, `pong`, `ready {name: texte}` et
    `action {module: texte, payload: objet, seq: entier}`. La place vient
    de la connexion, jamais du message ;
  - l'arbitre peut envoyer ses messages ;
  - tout le reste est ignoré sans réponse ;
  - au plus `rate.messages` messages par `rate.windowMs` et par connexion,
    l'excédent est ignoré ; un message de plus de `maxMessageBytes` est
    ignoré ;
  - le moteur vérifie ensuite le module, la valeur et le moment.
- Battement de cœur et pause (CL-21) : un `ping` part chaque `pingMs` vers
  toutes les connexions, et un `pong` répond à chaque `ping`. En jeu, une
  place muette plus de `pauseAfterMs` envoie `Pause()` au moteur, une seule
  fois. La reprise reste une commande de l'arbitre.
- Envois : chaque connexion a sa file, un message à la fois. Au-delà de
  `sendQueueMax` messages en attente, la connexion est fermée en 1013 ;
  l'écran se reconnecte et reçoit un snapshot. Les fermetures ne passent
  jamais par le fil de la partie.
- Journal :
  - **Emplacement** : `MISEENPROD_JOURNAL`, sinon `journal/` dans le dossier
    où tourne Payara (ignoré par git). Un fichier par démarrage,
    `2026-12-03T20-15-02.jsonl`.
  - **Lignes** :
    - l'en-tête `{type: "journal", at, etapes, catalogue}` ;
    - puis chaque événement remis au moteur, `{n, at, type, …}`, aux noms du
      contrat. `n` est le nombre de tics passés avant lui, `seat` est ajouté
      aux événements des joueurs, et `openDemo` porte la `seed` ;
    - `{n, at, type: "result", …}` à la fin d'une partie ;
    - `{n, at, type: "log", text}` pour les connexions, les refus, les
      pauses et les erreurs du moteur.
  - **Pourquoi par démarrage et non par partie** : après `Abort` ou
    `Validate`, le moteur garde la numérotation des modules, que seule une
    relecture depuis le démarrage redonne. Les lignes `openDemo` et
    `result` délimitent les parties (CL-35).
  - **Relecture** : `Journal.rejouer(fichier, sortie)` rend l'état final.
- Si `step` lève une exception, l'état reste l'ancien et une ligne `log` est
  écrite ; l'horloge continue.
- WAR :
  - Maven copie `02_code/config/*.json` dans `WEB-INF/classes/config/`.
    Changer un réglage demande donc `mvn package`.
  - Maven prend `02_code/frontend/ecrans/.output/public` s'il existe : lancer
    `npm run generate` avant `mvn package`. La commande unique est le travail
    de L11.
- Contrat :
  - nouveaux exemples `contrat/referee.json` et `contrat/admit.json` ;
  - `waiting` ajouté aux places d'`overview.json` ;
  - types ajoutés dans `frontend/ecrans/app/types/contrat.ts` (types
    seulement ; `waiting` y est devenu obligatoire avec L5, le faux serveur
    l'envoie aussi).
- Différences avec le faux serveur de L5 (alignées par L5 le 29 nov. 2026,
  voir « Branché au vrai serveur » dans L5) :
  - l'`overview` ne part qu'aux arbitres qui ont donné le code ;
  - pas de reprise automatique après une pause de déconnexion ;
  - pas d'ouverture automatique de la démo ;
  - un nouvel onglet en jeu attend l'arbitre.
- Limites connues :
  - ~~Un onglet en attente affiche l'accueil, car L5 n'a pas d'écran
    « En attente de l'arbitre ».~~ Réglé par L5 le 29 nov. 2026 : le serveur
    lui envoie `waiting`, l'écran affiche « En attente de l'arbitre ». Son
    `ready` reste ignoré.
  - Chrome copie le sessionStorage quand on duplique un onglet. Un onglet
    dupliqué porte le même jeton, passe pour un rafraîchissement et
    remplace l'autre sans validation.
- Contrôle :
  - `mvn test` : 111 tests. `ServeurTest` couvre CL-20 à CL-24, CL-26 (forme,
    place, fréquence, taille, code arbitre), le battement de cœur, le
    journal, une erreur du moteur et la file d'envoi. `FuiteTest` fait jouer
    à trois robots une partie complète à travers le serveur, avec un
    rafraîchissement et un onglet en attente. Il vérifie que chaque place
    reçoit exactement les messages du moteur pour elle (comparés au journal
    rejoué), qu'aucun module d'un autre panneau ne lui parvient, qu'un ordre
    n'en nomme aucun, que l'arbitre ne reçoit que l'`overview` et le
    `result`, et que la graine ne sort jamais.
  - Les robots passent par `src/test/java/miseenprod/engine/Robots.java`,
    côté test seulement.
  - Essayé à la main sur `mvn package payara-micro:start`, après
    `npm run generate` :
    - les quatre pages répondent 200 en `text/html`, `/inconnu` répond 404 ;
    - les deux `/_nuxt/*.woff2` répondent 200 en `font/woff2` ;
    - `/ws` répond `snapshot` avec jeton, `overview` à l'arbitre, 4003 et
      4002 ;
    - dans Chrome, `/jouer?place=B` charge les deux polices, se connecte et
      garde son jeton au rafraîchissement, sans aucune requête vers une
      autre machine.

## L8 — Incidents : mécanique et écrans 37/38

**Quand** : dans un second temps, après une V1 validée par une partie
complète à trois (décision du 28 nov.).

**Ce qu'il livre** : la mécanique des 3 incidents de `REGLES.md` § 8, qu'aucun
autre lot ne prévoit (déclenchement après la moitié des ordres de
l'étape, ordres masqués et comptes à rebours arrêtés, 20 s pour réussir,
10 s de pénalité, réussite et échec propres à chacun, désactivation par la
configuration), et les textes (`title`/`message`/`hint`/`tone`) affichés
sur les composants 37 et 38 pendant un incident.

**Un incident n'est jamais vu par un seul joueur.** Pendant les 3 incidents
de `REGLES.md` § 8 (conflit de merge au développement, rollback aux tests,
restauration en prod), l'écran de **chaque** joueur s'allume en même temps,
avec un contenu différent selon son rôle — ils résolvent toujours
l'incident à trois, à la voix. Ce lot doit donc prévoir, pour chaque
incident, un écran 37 ou 38 actif **simultanément chez les trois joueurs**,
chacun avec son propre `title`/`message`/`hint`.

**À faire** : les 3 incidents sont déjà écrits dans l'esprit du jeu ; il
reste à les rattacher à des composants précis du nouveau catalogue (ex. le
rollback à trois mains correspond exactement au maintien du composant 04
`MpMaintien`, tenu en même temps sur les trois panneaux) et à écrire le
contenu des trois écrans de chaque incident (un par joueur).

**À décider** : combien de temps un message reste affiché hors incident
(une erreur isolée sur un seul panneau, le cas échéant).

**Dépend de** : L6 (le moteur sait détecter le milieu d'une étape), L5
(écran joueur, pour y brancher les écrans 37/38).

## L9 — Polices et sons embarqués

**Ce qu'il livre** : Barlow Condensed et JetBrains Mono servies par le
serveur Java (pas de Google Fonts, réseau sans internet le jour J —
`REGLES.md` § 9).

**Décidé le 28 nov.** : pas de son dans la V1. Des sons (clic, erreur,
validation) et une ambiance pourront venir une fois la V1 validée ; ce lot
les embarquera alors.

**Dépend de** : L5 (écran joueur, pour vérifier le rendu avec les polices
embarquées).

**Livré le 29 nov. 2026** (dans `02_code/frontend/`) :

- Les deux polices sont embarquées dans la bibliothèque, dans
  `mise-en-prod-ui/src/styles/polices/` : Barlow Condensed 700 (seule
  graisse utilisée) et JetBrains Mono variable (100 à 800 en un seul
  fichier ; les écrans utilisent 400, 600, 700 et 800). Seul le jeu latin
  est embarqué : il couvre tout le français, et un caractère hors de ce jeu
  s'affiche dans la police de repli. Les fichiers sont repris de
  `@fontsource/barlow-condensed` et `@fontsource-variable/jetbrains-mono`
  5.3.0, sans dépendance npm ajoutée. La licence OFL-1.1 est jointe
  (`OFL-*.txt`) et figure aussi dans les métadonnées des woff2 (copyright et
  adresse de la licence) : elle suit donc les fichiers jusque dans le WAR.
- Chargement : deux `@font-face` en tête de `src/styles/tokens.css`, déjà
  chargé par l'app Nuxt, le terrain d'essai de la bibliothèque et sa planche
  statique. `src/core/` n'a pas changé. `nuxt generate` copie les woff2 dans
  `.output/public/_nuxt/` (nom haché), et le CSS les appelle par un chemin
  relatif.
- Les liens Google Fonts sont retirés des outils de développement
  (`playground/index.html`, `tests/sheet.ts`, README de la bibliothèque) ;
  la police d'habillage du terrain d'essai (Baloo 2) devient `system-ui`.
- Tests :
  - `ecrans/tests/polices.test.ts` (`npm test`) : aucune adresse externe de
    police ni de feuille de style dans les sources des deux projets ni dans
    la sortie de `generate` ; les `@font-face` pointent vers des fichiers
    présents ; les licences sont jointes.
  - `tests/navigateur/ecran.test.ts` (`npm run test:navigateur`) : `/jouer`
    et `/bac-a-sable` chargent les deux polices alors que toute requête vers
    une autre machine est refusée.
  - Vérifié à la main dans Chrome : même résultat en `npm run dev`, pour
    Nuxt comme pour le terrain d'essai.
  - Le test de L5 (rien de tronqué en 1366 × 768) passe avec les vraies
    polices.
- Pas de son (décision du 28 nov.).

**Pour L7**, une fois l'application dans le WAR :

- les `/_nuxt/*.woff2` doivent répondre 200, de préférence en `font/woff2`
  (sinon, ajouter dans `web.xml` un `mime-mapping` de `woff2` vers
  `font/woff2`) ;
- le renvoi vers l'application pour `/jouer`, `/arbitre`, `/classement` et
  `/bac-a-sable` ne doit pas s'appliquer aux fichiers de `/_nuxt/`. Une
  police remplacée par `index.html` ne déclenche aucune erreur visible : la
  page s'affiche simplement dans la police de repli ;
- dans Chrome, réseau externe coupé (ou câble débranché), onglet Réseau :
  `/jouer` et `/bac-a-sable` affichent les deux polices et aucune requête ne
  sort. Dans la console, `[...document.fonts].map(f => f.family + ' ' +
  f.status)` doit donner « Barlow Condensed loaded » et « JetBrains Mono
  loaded ». Le test Chrome de L9 peut servir de modèle contre le vrai
  serveur.

## L10 — Arbitre et classement

**Ce qu'il livre** : les pages `/arbitre` et `/classement` de `REGLES.md`
§ 9, inchangées par le nouveau système de composants (elles ne connaissent
que l'état de la partie, pas le détail d'un composant) : validation d'une
équipe, export et import des résultats, reprise après redémarrage du
serveur. La page `/arbitre` demande un code (`REGLES.md` § 9).

**Dépend de** : L7 (serveur).

**Pour démarrer** : la page d'essai `/faux-arbitre` du faux serveur (L5,
`02_code/frontend/ecrans/faux-serveur/arbitre.html`) parle déjà les messages
d'arbitre du contrat et lit l'`overview` ; elle n'a ni code d'accès, ni
export des résultats.

**Livré le 29 nov. 2026** (`miseenprod.results.Resultats`, `web/ResultatsHttp`,
le crochet de `Serveur.arbitrer`, `ecrans/app/pages/arbitre.vue` et
`classement.vue`) :

- Décisions de l'équipe :
  - une partie abandonnée (`abort`) ne laisse aucun résultat ; une partie non
    livrée (12:00) se valide et passe après les sites livrés (`REGLES.md` § 4) ;
  - ex aequo (tous les critères du § 4 égaux) : même rang, le suivant saute
    (1, 2, 2, 4) ;
  - hors classement : seulement le volontaire (CL-30, CL-32), coché par
    l'arbitre à la validation. CL-31 (un joueur qui rejoue avec une autre
    équipe) n'est pas dans le logiciel : les organisateurs s'en occupent ;
  - « joué au calme » (CL-34) : coché à la validation, montré au classement,
    l'équipe reste classée ;
  - `/classement` se lit sans code ; l'import et l'export demandent le code
    de l'arbitre ;
  - « sur 146 » (`REGLES.md` § 4) reste juste avec la prod à 24 commandes et
    8 ordres : 3 × 47 actions lues − 1 (« Livrer le site ») + 6 lancements.
- Contrat :
  - `validate` porte `unranked` (hors classement) et `calm` (au calme),
    deux booléens ; absents, ils valent faux (le faux arbitre de L5 marche
    encore) ; une autre valeur, et le message est ignoré.
    `contrat/validate.json` et `ValidateMessage` (`contrat.ts`) suivent ;
  - `contrat/result.json` : `actions` passe de 164 (l'ancienne prod) à 146 ;
  - aucun autre message WebSocket.
- Le fichier des résultats :
  - **Emplacement** : `resultats.json` dans `MISEENPROD_RESULTATS`, sinon
    `resultats/` dans le dossier où tourne Payara (ignoré par git : il
    contient les prénoms). `MISEENPROD_POSTE` donne le nom du poste (sinon le
    nom de la machine). La console de Payara écrit au démarrage le code, le
    poste, le journal et le fichier des résultats.
  - **Format** : un tableau JSON, une entrée par partie validée :

    ```json
    { "id": "0f6c2a8e-…", "poste": "poste-2", "validatedAt": "2026-12-03T20:31:12Z",
      "team": "Les Vendredis", "names": { "A": "Lya", "B": "Jules", "C": "Sam" },
      "seed": 7654321987, "journal": "2026-12-03T20-15-02.jsonl",
      "unranked": false, "calm": false,
      "result": { "type": "result", "delivered": true, "timeMs": 512300, "penaltyMs": 41000,
                  "finalMs": 553300, "errors": 9, "expired": 3, "actions": 146 } }
    ```

    `id` est tiré à la validation : c'est lui qui évite les doublons à
    l'import. `result` est le message du moteur, tel quel. `seed` et
    `journal` retrouvent la partie en cas de contestation (CL-35 :
    `Journal.rejouer`).
  - **Écriture** : dans `Serveur.arbitrer`, avant de passer `Validate` au
    moteur (qui efface tout). Le fichier est réécrit en entier dans
    `resultats.json.tmp`, écrit jusqu'au disque, puis renommé à la place de
    l'ancien : un arrêt brutal laisse l'ancien ou le nouveau. Si l'écriture
    échoue, la partie reste finie à l'écran de l'arbitre (une ligne `log` au
    journal) et il revalide.
  - **Relecture** (CL-23) : au démarrage. Un fichier illisible arrête le
    démarrage (message dans la console) plutôt que d'être écrasé.
- Route HTTP `/resultats` (servlet du WAR, par la file de la partie, comme
  une validation) :
  - `GET` sans code : le classement public, trié par le serveur
    (`Resultats.classer`, sur `Engine.RANKING`), chaque entrée avec `rank`
    (null hors classement), sans `names` ni `seed` ;
  - `GET` avec l'en-tête `X-Code-Arbitre` : l'export complet,
    `resultats-<poste>.json` (résultats importés compris) ;
  - `POST` avec le code : importe un fichier exporté (au plus
    `importMaxBytes`, nouveau dans `config/serveur.json`). Tout est vérifié
    avant d'écrire : un objet invalide, et rien n'est importé (400). Réponse
    `{added, known}` ; un `id` déjà connu est ignoré, donc importer deux fois
    le même fichier, ou un export qui contient déjà des résultats importés,
    n'ajoute rien ;
  - code faux : 403, avec le même délai d'une seconde que la page arbitre
    (un seul compteur pour le serveur).
- `/arbitre` : code (gardé dans l'onglet, refusé : formulaire et message),
  nom de l'équipe (à l'accueil), ouvrir, passer au lancement, recommencer la
  démo, pause, reprise, pénalité « écran montré » (`penalties.screenShownMs`),
  abandon (confirmé), accepter un onglet en attente, état des trois places,
  étape, chrono, pénalités, déploiement, rôles du lancement ; à la fin, le
  résultat, les deux cases et « Valider » (confirmé). « Ouvrir la démo » est
  grisé tant que l'équipe n'a pas de nom et que les trois places ne sont pas
  prêtes. Client WebSocket à part, `app/lib/arbitre.ts` (`connexion.ts`, du
  lot L5, n'a pas changé).
- `/classement` : le tableau (rang, équipe, « au calme », site livré ou non,
  temps final, actions, erreurs, ordres expirés, poste), les équipes hors
  classement à la fin, sans rang ; import de plusieurs fichiers à la fois et
  export, avec le code. Pas de rafraîchissement automatique : bouton
  « Rafraîchir », et après chaque import. En `npm run dev`, `/resultats` est
  renvoyé vers `http://localhost:8080` (Payara) : le faux serveur n'en a pas.
- Contrôle :
  - `mvn test` (119 tests) : `ResultatsTest` (classement du § 4 avec
    ex aequo et hors classement, import de deux postes sans doublon, fichier
    invalide refusé en entier, relecture, fichier illisible, vue publique) ;
    `ValidationTest` (une partie des robots se valide, survit au redémarrage
    et apparaît au classement ; valeur invalide et écriture impossible : la
    partie reste finie ; abandon sans résultat ; import et export avec le
    code et son délai). `ServeurTest` ne compte plus que les `.jsonl` du
    dossier du journal.
  - `npm test` : `tests/arbitre.test.ts` (code envoyé, 4003 définitif,
    reconnexion) ; le contrat de `validate`.
  - Essayé à la main sur `npm run generate` puis `mvn package
    payara-micro:start`, avec trois faux joueurs en WebSocket : code refusé
    puis accepté, équipe, démo, pause, reprise, pénalité (15 s à l'étape 1),
    onglet accepté (l'ancien fermé en 4001), abandon (aucun résultat) ;
    `/classement` : import de deux fichiers avec un résultat commun
    (« 3 ajoutés, 1 déjà connu »), ex aequo, hors classement, « au calme »,
    export, résultats relus après redémarrage.

**Nouvelle équipe, ajoutée le 29 nov. 2026 (point de cohérence de `main`)** :

- Après un abandon, le moteur garde l'équipe et les prénoms pour que la même
  équipe rejoue (CL-36). Si elle s'en va, l'arbitre clique sur « Nouvelle
  équipe » (carte « Équipe » de `/arbitre`, à l'accueil, avec confirmation) :
  `validate` envoyé à l'accueil efface l'équipe et les prénoms (`Engine`,
  `REGLES.md` § 2 et § 9). Aucun résultat n'est écrit : `Serveur.arbitrer`
  n'enregistre que si la partie est finie.
- Contrôle : `EngineTest` (abandon puis nouvelle équipe) et `ValidationTest`
  (abandon sans résultat, puis nouvelle équipe, toujours sans résultat).

**Pour L11** :

- Fiche arbitre :
  - noter le code de l'arbitre de chaque poste : fixé par
    `MISEENPROD_CODE_ARBITRE`, sinon tiré au démarrage et lu dans la console ;
  - déroulé : nom de l'équipe, trois places prêtes, « Ouvrir la démo »… ; à
    la fin, cocher « hors classement » (volontaire) ou « au calme » si
    besoin, puis « Valider » ;
  - partie annulée (CL-36) : « Abandonner la partie » ; la même équipe
    rejoue, ou, si elle s'en va, « Nouvelle équipe » ;
  - CL-31 : vérifier soi-même qu'un joueur ne rejoue pas avec une autre
    équipe (le logiciel ne le voit pas) ;
  - corriger un résultat validé : arrêter le serveur, modifier
    `resultats.json` (une clé par ligne), redémarrer. Un fichier abîmé
    empêche le démarrage : le message de la console dit lequel ;
  - classement commun : sur chaque poste, `/classement` → « Exporter ce
    poste » (clé USB) ; sur le poste du classement, « Importer des
    fichiers… ». On peut réimporter autant de fois qu'on veut.
- Fixer `MISEENPROD_POSTE` (poste-1, poste-2…) sur chaque poste. Les
  dossiers `resultats/` et `journal/` sont relatifs au dossier d'où l'on
  lance Payara : le lancer toujours du même endroit, ou fixer
  `MISEENPROD_RESULTATS` et `MISEENPROD_JOURNAL`.
- Sauvegarder `resultats.json` de chaque poste à la fin de la soirée.

## L11 — Intégration, recette, répétition générale

**Ce qu'il livre** : build unique, essai sur les vrais PC, fiche arbitre,
une partie complète à trois de bout en bout. Reprend l'ancien lot 7
« Intégration » de `REGLES.md` § 10, et § 11. ~~Reprend `REGLES.md` § 7 et
§ 11.~~ La § 7 est l'ancien catalogue : la référence visait l'ancien lot 7
(corrigé le 29 nov. 2026). Aussi : les tests navigateur des 29 composants
pas encore manipulés, et la tenue de 30 plaques animées à la fois sur les PC
de la salle (`SPEC_COMPOSANTS.md` § Reste à faire).

**Fini quand** (décidé le 29 nov. 2026, en reprenant l'ancien lot 7) :
`npm run build` puis `npm run poste` marchent sous PowerShell et Git Bash ;
trois parties de suite, sans intervention, dans Chrome contre le serveur
lancé ainsi, vont du nom de l'équipe à « Site en ligne », à la validation et
au classement ; `mvn test`, `npm test`, `npm run typecheck` et `npm run
test:navigateur` passent. Pour l'équipe, sur les vrais PC : trois parties de
suite sans intervention technique (`RECETTE.md`).

**Dépend de** : tous les lots au-dessus (L0 à L10).

**Livré le 29 nov. 2026, sur une seule machine** :

- Build et lancement, dans `02_code` (`package.json` sans dépendance,
  mêmes commandes sous PowerShell et Git Bash, npm passant ses scripts à
  cmd.exe sous Windows) :
  - `npm run build` : `npm run generate` dans `frontend/ecrans`, puis
    `mvn package` dans `backend` (tests Java compris). Sans réseau une fois
    les dépendances en place (`mvn -o package` passe).
  - `npm run poste -- --poste poste-1 --code <code> [--port 8080]`
    (`poste.ts`) : fixe `MISEENPROD_CODE_ARBITRE`, `MISEENPROD_POSTE`,
    `MISEENPROD_JOURNAL` et `MISEENPROD_RESULTATS` (dans
    `02_code/backend/journal` et `resultats`, quel que soit le dossier de
    lancement, sauf si ces deux-là sont déjà fixés), écrit les adresses du
    poste pour les marque-pages, puis lance `java -jar` sur le jar de Payara
    Micro de `~/.m2` (version du `pom.xml`). Node passe les arguments tels
    quels : sous Git Bash, plus besoin de `MSYS_NO_PATHCONV`. Refuse de
    démarrer sans code, sans WAR ou sans jar, et dit quoi faire.
- Partie de bout en bout : `frontend/ecrans/tests/navigateur/partie-complete.test.ts`,
  sauté sans `VRAI_SERVEUR` (mode d'emploi en tête du fichier). La vraie
  page `/arbitre` et trois onglets `/jouer` : code, nom de l'équipe,
  prénoms, « Ouvrir la démo », la partie, « Valider le résultat », puis
  `/classement`. Trois parties de suite (`PARTIES`) : la 1re joue toute la
  démo, les suivantes « Passer au lancement », la 3e est validée « au
  calme ». Chaque onglet lit ses ordres à l'écran ; la commande est cherchée
  par son libellé et la valeur se retrouve par la phrase de
  `config/catalogue.json`. Le geste se fait au clavier, par l'écran, pour
  les composants qui en ont un ; les 9 qui ne se jouent qu'à la souris
  reçoivent par la connexion de l'onglet l'action que le composant
  émettrait (voir plus bas).
- `01_design/FICHE_ARBITRE.md` (à imprimer, une par poste) et
  `01_design/RECETTE.md` (check-list de l'essai sur les vrais PC et de la
  répétition générale, mesures de `REGLES.md` § 11 à remplir, ce qui n'a pas
  pu être vérifié).
- Rien de changé dans `engine/`, `modules/`, `contrat/`, `config/` ni
  `src/core/`.

**Essayé le 29 nov. 2026, sur une seule machine (Windows 11, Chrome)** :

- `npm run build` sous PowerShell et sous Git Bash (1 min 10, 119 tests
  Java) ; `mvn -o package` passe sans réseau.
- `npm run poste` sous Git Bash puis sous PowerShell : `/jouer`, `/arbitre`
  et `/classement` répondent 200 ; les résultats validés sont relus au
  redémarrage (CL-23).
- `partie-complete.test.ts` contre ce serveur : trois parties de suite,
  sans redémarrage ni geste à la main, en 10 min 11. Chacune est livrée en
  146 actions, sans erreur ni ordre expiré, en 2:16, 2:33 et 2:38 au chrono
  (de 3 à 4 min de bout en bout, démo comprise). Les trois sont au
  classement, rangées par temps, la 3e « au calme ». Deux essais ont échoué
  avant : le test tapait le nom de l'équipe à la suite de l'ancien (voir
  plus bas), puis une pause CL-21 due à la charge de la machine (voir plus
  bas). Le test s'arrête maintenant tout de suite sur une pause.

**Constats pour l'équipe** :

- Neuf composants n'ont aucun geste au clavier : 33 badge, 28 câble,
  17 cadran (les chiffres), 30 disquette (l'insertion), 36 dynamo,
  14 manivelle, 11 radar, 34 relier, 32 schéma. Cela contredit le critère
  « se manipule au clavier » de `SPEC_COMPOSANTS.md` ; à voir avec les tests
  navigateur des 29 composants. Leur geste à la souris n'a donc pas été joué
  dans une partie.
- Pause CL-21 sans coupure réseau : à un essai, sur une machine chargée
  (un jeu et un enregistreur vidéo en même temps), le fil de la partie a
  pris environ 1,5 s de retard ; le serveur a cru les places A et B muettes
  plus de 2 s (`pauseAfterMs`) et a mis la partie en pause. Le PC du serveur
  doit donc être dédié au jeu (`RECETTE.md`). Si cela arrive sur les vrais
  PC, `pauseAfterMs` est un réglage à revoir par l'équipe (pas touché).
- `/arbitre` (L10) : après « Valider le résultat », le champ « Nom de
  l'équipe » garde le nom de l'équipe précédente ; ce qu'on tape s'y
  ajoute. Seul « Nouvelle équipe » le vide. Noté dans la fiche arbitre ; le
  vider aussi à la validation tiendrait en une ligne d'`arbitre.vue`, à
  décider par l'équipe (pas fait : périmètre de L10).
- CL-31 (un joueur qui rejoue avec une autre équipe) : les règles ne disent
  pas ce que devient le résultat de la seconde équipe. Noté dans la fiche
  arbitre et dans `RECETTE.md`, à trancher.
- La partie automatique n'hésite pas et ne parle pas : son temps ne dit
  rien de la durée d'une vraie partie (`REGLES.md` § 11, risque principal).

**Reste à faire par l'équipe, sur les vrais PC** (`RECETTE.md`) : réseau sans
internet, adresse du serveur et pare-feu Windows, marque-pages, plein écran
et zoom, mise à l'échelle de Windows, CL-20 à CL-23 et le PC de secours
pour de vrai, classement commun par clé USB, trois parties de suite sans
intervention technique, puis la répétition générale avec ses mesures. Et,
sur demande à un agent : les tests navigateur des 29 composants et la tenue
de 30 plaques animées.

## L12 — Défis vocaux (priorité 2)

**Ce qu'il livre** : `REGLES.md` § 8 « Défis vocaux », inchangé par le
nouveau système de composants.

**À décider** : le test préalable des micros (trois PC, voix qui se
distinguent ou non) n'a pas été fait — voir `REGLES.md` § 8.

**Quand** : dans un second temps, après une V1 validée (décision du
28 nov.).

**Dépend de** : L11 (intégration), et le test micros ci-dessus.

## L13 — Matrice en séquence, à deux joueurs (après la soirée)

**Quand** : après la soirée (décision du 30 nov. 2026), comme les incidents.

**L'idée** : une variante de la matrice lumineuse (27). Un joueur appuie sur
Start : des cases de **sa** matrice s'allument l'une après l'autre, chacune dans
une couleur (A1 en rouge, puis B3 en vert…). Il dicte la suite à un
coéquipier, qui la refait sur **sa** propre matrice, de mêmes repères. Trois
circuits de suite ; le module est réussi après le troisième.

**Décidé le 30 nov. 2026** :

- deux joueurs : celui qui voit la séquence n'est pas celui qui la refait (on
  se parle, personne ne voit le panneau d'un autre) ;
- on refait **les cases, dans l'ordre** ; les couleurs aident à mémoriser mais
  ne portent jamais seules l'information (`REGLES.md` § 3) ;
- une erreur rejoue le circuit en cours et compte comme une erreur normale
  (`REGLES.md` § 4) ;
- déjà construit : la matrice accepte une couleur par case (`cellColors`,
  `SPEC_COMPOSANTS.md`).

**Proposé le 30 nov. 2026** (`TYPOLOGIES.md`, scénario « Tests logiques ») :
un troisième rôle, le bouton « Lancer les tests logiques » chez un autre
joueur, qui déclenche chaque circuit quand les deux autres sont prêts.

**À décider** : le troisième rôle ci-dessus ; nombre de cases par circuit (par exemple 2, 3 puis 4) ; durée
d'allumage de chaque case ; Start rejoue-t-il la séquence à volonté ; phrase de
l'ordre ; quelles étapes et quelle composition (`REGLES.md` § 3) ; comment le
serveur relie les deux matrices (moteur, L6) et ce qu'émet chaque côté.

**Dépend de** : une V1 validée par une vraie partie, L6 (le moteur relie deux
modules), L3 ou L4 (nouvelle logique), L1 (catalogue).

---

## Notes de méthode

- Si une décision de design change un lot déjà livré, repasser son état à
  `à compléter` et écrire ce qui change dans son journal, ici.
- Une décision de jeu s'écrit dans `REGLES.md` ou `SPEC_COMPOSANTS.md`
  **avant** d'être codée, puis reportée ici.
- Prompt à copier pour un lot : reprendre celui de `REGLES.md` § 10
  (toujours valable), en remplaçant la référence à `SPECS.md` par
  `01_design/REGLES.md` + `01_design/SPEC_COMPOSANTS.md` + le lot visé
  dans ce fichier.
