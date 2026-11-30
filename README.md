# Mise en prod un vendredi — défi bonus PCI, Nuit de l'Info 2026

Jeu coopératif à trois joueurs de même rôle, en local sur trois machines. Une
équipe mène un projet web du cahier des charges à la mise en prod, à coups
d'appuis, de bascules et de choix lus à voix haute sur le panneau d'un
coéquipier — chacun lit des ordres que l'équipe doit exécuter, et personne ne
voit le panneau ni les ordres d'un autre. Le meilleur temps gagne.

Dates : Nuit de l'Info, 3 et 4 décembre 2026. Le jeu doit tourner le soir même.

C'est le second défi bonus du dépôt, à côté de *Le PC en panne*
(`../01_design`, `../02_code` à la racine). Les deux jeux sont indépendants ;
rien ici ne dépend de l'autre.

## Où va quoi

```
01_design/
  REGLES.md           les règles du jeu : parcours, ordres, pénalités,
                       architecture, cas limites. Document de référence,
                       mais ses sections 6, 7 et 10 sont dépassées (voir
                       la note en tête du fichier) : le système de
                       composants a changé depuis leur écriture.
  SPEC_COMPOSANTS.md   le contrat à jour des 38 composants Vue : props,
                       événements, couleurs, tailles, validation serveur,
                       catalogue des composants, tests. C'est le document
                       qui fait foi pour tout ce qui touche aux composants.
  SPEC_LOTS.md         ce qui reste à construire, en lots, et ce qui
                       manque encore comme décision avant de coder.
  CHANGELOG.md         ce qui change, daté.
  FICHE_ARBITRE.md     la fiche de l'arbitre d'un poste, à imprimer :
                       lancement, déroulé, incidents, cas humains,
                       classement commun, correction, sauvegarde.
  RECETTE.md           la check-list de l'essai sur les vrais PC et de la
                       répétition générale, avec ce qui reste à vérifier.
  TYPOLOGIES.md        proposition : typologies d'actions, coordination
                       entre composants, cohérence des commandes par étape
                       (rien de décidé).
  maquette/            pointeurs vers l'atelier des composants (démo
                       interactive hébergée sur claude.ai, hors dépôt).

02_code/
  package.json         npm run build (écrans puis WAR) et npm run poste
                       (lance un poste) : voir FICHE_ARBITRE.md
  contrat/             un exemple JSON de chaque message WebSocket, lu par
                       les tests Java et TypeScript
  config/              etapes.json (grilles, quotas, durées, pénalités) et
                       catalogue.json (commandes, démo, boutons de lancement)
  backend/             serveur Java 21 / Jakarta EE 11 (Maven, WAR, Payara
                       Micro 7) : les 12 logiques de composant (modules/),
                       le tirage et le moteur de partie (engine/), le
                       serveur WebSocket /ws et les écrans (web/), le
                       journal des parties (results/).
  frontend/
    ecrans/            application Nuxt 4 (ssr: false) : l'écran joueur
                       (/jouer), l'arbitre (/arbitre), le classement
                       (/classement), le bac à sable (/bac-a-sable) et un
                       faux serveur du jeu pour les essais.
    mise-en-prod-ui/   bibliothèque Vue 3 des 38 composants + plaque,
                       gravure, voyant, et les deux polices embarquées.
                       Prototype testé (rendu SSR de chaque composant et
                       ses variantes, types stricts, 9 composants
                       manipulés dans Chrome), pas encore revu par
                       l'équipe.
```

Reste à faire : l'essai sur les vrais PC et la répétition générale
(`01_design/RECETTE.md`, L11) ; voir `SPEC_LOTS.md`. Les commandes de build et de test sont dans `CLAUDE.md`.

## La règle de tenue du dossier

Comme pour *Le PC en panne* : `01_design/` fait foi, `02_code/` applique.
Une décision de jeu s'écrit dans `REGLES.md` ou `SPEC_COMPOSANTS.md` avant
d'être codée, se traduit dans le lot concerné de `SPEC_LOTS.md`, et laisse
une ligne dans `CHANGELOG.md`.

## Pour qui arrive sur ce jeu

1. `01_design/REGLES.md` — de quoi il s'agit (en sautant les sections 6, 7
   et 10, remplacées).
2. `01_design/SPEC_COMPOSANTS.md` — le système de composants actuel.
3. `01_design/SPEC_LOTS.md` — l'état du travail et ce qu'il reste à
   trancher avant de coder un lot.
