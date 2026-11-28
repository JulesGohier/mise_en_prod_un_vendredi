# Changelog — Mise en prod un vendredi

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

### À faire ensuite (voir `SPEC_LOTS.md`)

Composant panneau (grille Nuxt), liaison WebSocket, moteur Java (12
logiques), contenu des écrans 37/38, catalogue des commandes régénéré pour
les 38 composants, polices embarquées, tests navigateur complets.
