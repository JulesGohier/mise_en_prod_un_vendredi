# Mise en prod un vendredi — consignes pour les agents

Jeu coopératif à trois joueurs pour la Nuit de l'Info (3 et 4 déc. 2026).
Gel du code : mercredi 2 déc., 18 h.

## Avant de coder

1. Lis `README.md`, puis `01_design/REGLES.md` (sauf §§ 6, 7 et 10,
   dépassées), `01_design/SPEC_COMPOSANTS.md`, et la section de ton lot dans
   `01_design/SPEC_LOTS.md`.
2. `01_design/` fait foi, `02_code/` applique. Si les specs sont ambiguës ou
   se contredisent, dis-le avant de coder. Ne tranche jamais seul une règle
   du jeu.
3. Un seul lot par session. Ne touche pas au périmètre d'un autre lot.

## Contraintes techniques

- Serveur : Java 21, Jakarta EE 11, Maven, JUnit. `engine/` et `modules/`
  n'importent ni servlet ni WebSocket ; seul `JsonObject` (JSON-P) est permis
  dans le contrat des logiques.
- Écrans : Nuxt (Vue 3) en `ssr: false`, TypeScript strict, Chrome. Les
  composants viennent de `02_code/frontend/mise-en-prod-ui`.
- Rien n'est chargé depuis internet (polices, sons, images) : le jeu tourne
  sur un réseau local.
- Les réglages (durées, quotas, pénalités) vont dans `config/`, jamais en dur.
- Les messages suivent les exemples de `contrat/`. Ne modifie ni `contrat/`
  ni `02_code/frontend/mise-en-prod-ui/src/core/` sans le signaler et
  expliquer pourquoi.

## Commandes

- Build et lancement d'un poste, dans `02_code` (lot L11) : `npm run build`
  (`npm run generate` des écrans, puis `mvn package`) ; `npm run poste --
  --poste poste-1 --code <code>` lance le WAR sur Payara Micro avec le code
  arbitre, le poste, le journal et les résultats (`02_code/backend/journal`,
  `resultats`). Mêmes commandes sous PowerShell et Git Bash.
- Bibliothèque de composants, dans `02_code/frontend/mise-en-prod-ui` :
  `npm install`, `npm test`, `npm run typecheck`, `npm run dev`.
- Serveur Java, dans `02_code/backend` : `mvn test` ; `mvn package
  payara-micro:start` démarre le WAR sur http://localhost:8080/ (Payara
  Micro 7, téléchargé au premier lancement). Le WAR ne sert les écrans que
  si `npm run generate` a tourné avant dans `02_code/frontend/ecrans`. Le
  code arbitre vient de `MISEENPROD_CODE_ARBITRE`, ou il est tiré au
  démarrage et écrit sur la console. Le journal va dans `journal/`, ou dans
  `MISEENPROD_JOURNAL`.
- Écrans Nuxt, dans `02_code/frontend/ecrans` : `npm install`, `npm test`
  (lit `02_code/contrat/`), `npm run typecheck`, `npm run dev`
  (http://localhost:3000/), `npm run generate` (fichiers statiques pour le WAR).
  Faux serveur du jeu : `npm run faux-serveur` (WebSocket sur le port 8081,
  utilisé par `npm run dev` ; page d'arbitre d'essai sur
  http://localhost:8081/faux-arbitre, avec le code écrit sur la console ;
  comme le vrai serveur, la démo attend l'arbitre, sauf avec
  `npm run faux-serveur -- --ouverture-auto` ; options en tête de
  `faux-serveur/serveur.ts`). Test dans Chrome : `npm run test:navigateur`
  (Chrome installé, rien de téléchargé ; l'essai contre le vrai serveur,
  `tests/navigateur/vrai-serveur.test.ts`, est sauté sans `VRAI_SERVEUR`).
- Où sont les contrats : exemples de messages dans `02_code/contrat/<type>.json`,
  leurs types TS dans `02_code/frontend/ecrans/app/types/contrat.ts`, réglages
  dans `02_code/config/`, contrat Java des logiques dans
  `02_code/backend/src/main/java/miseenprod/modules/`.

## Git

- Tu travailles dans ton worktree, sur ta branche.
- Pour livrer : `git fetch origin`, `git rebase origin/main`, relance les
  tests de tous les projets touchés, puis `git push origin HEAD:main`.
  Jamais de `--force`.
- Si le push est refusé parce que `main` a bougé : rebase, retests, repousse.
- Ne commite jamais `node_modules/`, un build ou un secret : le dépôt est
  public.
- À la livraison : mets l'état du lot à jour dans `01_design/SPEC_LOTS.md` et
  ajoute une ligne datée dans `01_design/CHANGELOG.md`.

## Fin de session

Dis ce qui est fait, ce qui ne l'est pas, et comment le vérifier.
