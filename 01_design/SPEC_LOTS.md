# Spécification des lots

Ce que chaque lot doit faire, vu du design, pour le système à 38 composants
(remplace la section 10, dépassée, de `REGLES.md`). Les règles du jeu
restent `REGLES.md` (sections 1 à 5 et 8 à 9, à jour) et `SPEC_COMPOSANTS.md`
(contrat des composants) : ici on les traduit en travail.

Un lot passe à **prêt à coder** quand sa section **À décider** est vide.
**À vérifier à l'essai** contient ce qui se jouera et s'ajustera ensuite
(durées, équilibre) : un lot avec des choses à vérifier reste prêt à coder.

---

## État des lots

| Lot | | État | Ce qui manque |
| --- | --- | --- | --- |
| L0 | Composants Vue (bibliothèque `mise-en-prod-ui`) | **livré (prototype)** | revue par l'équipe, tests sur les 29 composants restants |
| L1 | Catalogue des commandes (38 composants) | à compléter | qui écrit les textes, combien par composant, ton de l'humour |
| L2 | Composant panneau (grille Nuxt) | prêt à coder | — |
| L3 | Liaison WebSocket (écrans) | prêt à coder | — |
| L4 | Moteur Java — socle et 6 logiques simples | à compléter | contrat à écrire pour les entrées composées (tableaux, plages) |
| L5 | Moteur Java — 6 logiques composées (séquence, multi-réglage, relier, viser, vitesse, timing) | à compléter | dépend de L4 |
| L6 | Écrans 37/38 (contenu des incidents) | à compléter | mapper les 3 incidents de `REGLES.md` § 8 sur des composants précis |
| L7 | Polices et sons embarqués | prêt à coder | sons : aucun prévu pour l'instant (voir « décisions ouvertes » de `SPEC_COMPOSANTS.md`) |
| L8 | Arbitre et classement | prêt à coder | reprend `REGLES.md` § 9, à confirmer que rien n'y dépend du catalogue |
| L9 | Intégration, recette, répétition générale | à compléter | dépend de tous les lots au-dessus |
| L10 | Défis vocaux (priorité 2) | à compléter | dépend du test micros de `REGLES.md` § 8, non fait |

---

## L0 — Composants Vue

**Livré** (archive `mise-en-prod-ui.zip`, dans `02_code/frontend/`) :
les 38 composants, la plaque, la gravure, le voyant, une page de
démonstration, un test de rendu. Détail complet dans
`SPEC_COMPOSANTS.md`.

**Reste** : tests Firefox/Safari/tactile, et les 29 composants pas encore
manipulés à la main (seuls 01, 07, 08, 12, 17, 21, 22, 26, 29 l'ont été).

## L1 — Catalogue des commandes

**Ce qu'il livre** : un fichier (`config/catalogue.json` ou équivalent) qui
donne, pour chacun des 38 composants, une liste de commandes utilisables
dans le jeu — un libellé, les valeurs ou options possibles, et de quoi
construire la phrase d'un ordre (« Les gars ! Faut activer le pare-feu ! »).

**Pourquoi un nouveau catalogue** : l'ancien (`REGLES.md` § 7, 255
commandes) a été écrit pour 8 apparences et 3 logiques. Les 38 composants
actuels couvrent 12 logiques très différentes (certaines prennent une
simple valeur, d'autres une séquence, un trajet, une paire à relier…) : le
format d'une entrée doit être repensé par logique, pas seulement copié.

**À décider avant de coder** :
- Qui écrit les ~250-300 textes (humour de l'équipe, référence au monde du
  dev comme l'ancien catalogue) : l'équipe, ou une génération assistée
  suivie d'une relecture ?
- Faut-il garder la mécanique des « paires pièges » (`REGLES.md` § 3) ?
- Un script de contrôle (pas de doublon, longueur des libellés, quotas par
  étape) est-il repris de l'ancien système ou à récrire pour le nouveau ?

## L2 — Composant panneau

**Ce qu'il livre** : un composant Nuxt qui place les plaques dans la grille
de l'étape (4×3 à 6×5) selon l'emprise de chaque composant (1 case, 2 en
hauteur, 2×2 — table dans `SPEC_COMPOSANTS.md` § Tailles), à partir d'une
liste envoyée par le serveur.

**Fini quand** : la grille 6×5 tient en 1366×768 avec les 38 composants en
exemple, sans défilement, et la page `/bac-a-sable` de `REGLES.md` § 6 (ou
son équivalent) affiche chacun à sa vraie taille.

**À décider** : rien — les emprises et la grille sont figées dans
`SPEC_COMPOSANTS.md` et `REGLES.md` § 3.

## L3 — Liaison WebSocket

**Ce qu'il livre** : l'envoi de chaque `action` au serveur, l'application de
`status` et de props reçues (nom, couleurs, messages des écrans), au format
du contrat de `SPEC_COMPOSANTS.md` § Validation. Le contrat réseau général
(connexion, battement de cœur, reconnexion, `snapshot`) est déjà dans
`REGLES.md` § 9 et reste valable.

**Fini quand** : un faux serveur (ou les règles d'exemple de
`playground/rules.ts`) peut piloter une plaque de bout en bout : action
envoyée, statut reçu, voyant mis à jour.

## L4 — Moteur Java : socle et logiques simples

**Ce qu'il livre** : le contrat des logiques serveur (remplace
`ModuleDefinition` de `REGLES.md` § 6, à étendre pour couvrir des entrées
composées, pas seulement une valeur scalaire), et une implémentation pour
les 6 logiques simples : appui, maintien, rafale, bascule, choix, nombre.

**À décider avant de coder** : la forme du contrat pour une entrée qui n'est
pas une simple valeur (ex. nombre avec plage, maintien avec progression) —
proposer une extension du contrat de `REGLES.md` § 6 plutôt que table rase,
et la faire valider.

## L5 — Moteur Java : logiques composées

**Ce qu'il livre** : les 6 logiques restantes, à entrée composée :
multi-réglage (20, 27), séquence (16, 17, 21, 22, 26, 32, 35), timing (23),
vitesse (33, 36), relier (34), viser (11). Chacune vérifie l'exactitude
indiquée dans `SPEC_COMPOSANTS.md` § Validation.

**Dépend de** : L4 (le contrat étendu).

## L6 — Écrans 37/38 : contenu des incidents

**Ce qu'il livre** : les textes (`title`/`message`/`hint`/`tone`) affichés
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

## L7 — Polices et sons embarqués

**Ce qu'il livre** : Barlow Condensed et JetBrains Mono servies par le
serveur Java (pas de Google Fonts, réseau sans internet le jour J —
`REGLES.md` § 9).

**À vérifier à l'essai** : aucun son n'est prévu dans les composants pour
l'instant (décision ouverte de `SPEC_COMPOSANTS.md`). Si des sons sont
ajoutés (clic, erreur, validation), ce lot les embarque aussi.

## L8 — Arbitre et classement

**Ce qu'il livre** : les pages `/arbitre` et `/classement` de `REGLES.md`
§ 9, inchangées par le nouveau système de composants (elles ne connaissent
que l'état de la partie, pas le détail d'un composant).

## L9 — Intégration, recette, répétition générale

**Ce qu'il livre** : build unique, essai sur les vrais PC, fiche arbitre,
une partie complète à trois de bout en bout. Reprend `REGLES.md` § 7 et § 11.

## L10 — Défis vocaux

**Ce qu'il livre** : `REGLES.md` § 8 « Défis vocaux », inchangé par le
nouveau système de composants.

**À décider** : le test préalable des micros (trois PC, voix qui se
distinguent ou non) n'a pas été fait — voir `REGLES.md` § 8.

---

## Notes de méthode

- Si une décision de design change un lot déjà livré (L0), repasser son
  état à `à compléter` et écrire ce qui change dans son journal, ici.
- Une décision de jeu s'écrit dans `REGLES.md` ou `SPEC_COMPOSANTS.md`
  **avant** d'être codée, puis reportée ici.
- Prompt à copier pour un lot : reprendre celui de `REGLES.md` § 10
  (toujours valable), en remplaçant la référence à `SPECS.md` par
  `01_design/REGLES.md` + `01_design/SPEC_COMPOSANTS.md` + le lot visé
  dans ce fichier.
