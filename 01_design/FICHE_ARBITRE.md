# Fiche arbitre · Mise en prod un vendredi

Une fiche par poste, à imprimer. Un poste, c'est un PC qui fait tourner le serveur
et la page de l'arbitre, trois PC joueurs et un réseau à lui seul (`REGLES.md` § 9
et § 11). Ce qui est vérifié avant la soirée est dans `RECETTE.md`.

Poste : ________ · Code de l'arbitre : ________ · Adresse : http://____________:8080/

Le code se choisit pour la soirée et s'écrit ici, jamais dans le dépôt, qui est
public.

## Avant la première équipe

1. Sur le PC du serveur, dans `02_code` :

   ```
   npm run poste -- --poste poste-1 --code 135790
   ```

   Mets le nom du poste et le code de ce poste. La console affiche les adresses du
   PC : note celle du réseau du jeu (`http://192.168.…:8080/`). Laisse cette
   fenêtre ouverte : la fermer arrête le jeu. Ce PC ne fait rien d'autre
   pendant la soirée : s'il se fige 2 s, la partie se met en pause.
2. Sur le même PC, ouvre `/arbitre`, tape le code, puis ouvre `/classement` dans
   un autre onglet.
3. Sur chaque PC joueur, ouvre le marque-page de sa place
   (`…/jouer?place=A`, `B` ou `C`), passe en plein écran (F11) et vérifie le zoom
   à 100 % (Ctrl+0).

## Une partie (environ 20 min par équipe)

1. **Accueil.** Tape le nom de l'équipe, puis « Enregistrer ». Le champ garde le
   nom de l'équipe précédente : efface-le d'abord. Chaque joueur entre
   son prénom et clique sur « Prêt ». Dans la carte « Places », les trois lignes
   passent à « Prête : oui ».
2. **Démo (3 min au plus).** Clique sur « Ouvrir la démo » : le bouton reste grisé
   tant qu'il manque le nom ou une place prête. La démo dure 60 s en libre, puis
   devient guidée. « Passer au lancement » la raccourcit, « Recommencer la démo »
   la reprend du début. L'équipe la termine avec « Initialiser le projet » : un
   compte à rebours de 3 s, puis le chrono démarre.
3. **Les six étapes.** Surveille : personne ne regarde ni ne photographie l'écran
   d'un autre, personne ne touche au matériel d'un autre. Un écran montré à un
   coéquipier coûte 15 s : bouton « Pénalité 15 s (écran montré) ». Les
   raccourcis du système (Alt+Tab, F12…) ne sont pas bloqués : c'est à toi de
   les surveiller.
4. **Fin.** L'écran affiche « Site en ligne » ou « Déploiement annulé ». Dans la
   carte « Résultat », coche si besoin :
   - « Hors classement » : un volontaire a complété l'équipe (CL-30, CL-32) ;
   - « Jouée au calme » (CL-34).

   Clique ensuite sur « Valider le résultat » et confirme. Le poste revient à
   l'accueil, sans nom ni prénoms, prêt pour l'équipe suivante.

## Quand quelque chose ne va pas

| Situation | Ce que tu fais |
| --- | --- |
| Un joueur rafraîchit la page (CL-20) | Rien : il retrouve sa place et son panneau |
| Un PC se déconnecte plus de 2 s (CL-21) | La partie se met en pause toute seule. Quand la carte « Places » remontre « Connectée : oui », clique sur « Reprise » : un compte à rebours de 3 s, et ça repart |
| Un PC joueur tombe en panne (CL-22) | Sur le PC de secours, ouvre le marque-page de la même place. Il affiche « En attente de l'arbitre ». Dans « Places », clique sur « Accepter l'onglet » sur sa ligne : il reçoit le panneau, et l'ancien affiche « Connexion refusée » |
| Deux onglets sur la même place (CL-24) | Pareil : « Accepter l'onglet » pour celui qu'on garde. Ne jamais dupliquer un onglet de joueur : la copie prend la place sans ton accord (limite connue) |
| Le serveur s'arrête (CL-23) | Relance la même commande `npm run poste`. La partie en cours est perdue : l'équipe la rejoue. Les résultats déjà validés sont gardés |
| Une panne du jeu gêne l'équipe (CL-36) | « Abandonner la partie », puis confirme : aucun résultat n'est gardé. La même équipe rejoue depuis l'accueil, avec ses prénoms et un nouveau tirage. Si elle s'en va, clique sur « Nouvelle équipe » : le nom et les prénoms sont effacés |
| La page de l'arbitre est fermée | Rouvre `/arbitre` et tape le code. La partie continue sans elle. Après un code faux, attends une seconde avant de réessayer |

## Cas humains (`REGLES.md` § 5)

| N° | Situation | Ce que tu fais |
| --- | --- | --- |
| CL-30 | L'équipe n'a que 2 joueurs | Un volontaire complète l'équipe. À la validation, coche « Hors classement ». Le jeu à 2 n'existe pas |
| CL-31 | Un joueur rejoue avec une autre équipe | Seul son premier passage compte. Le logiciel ne le voit pas : note les prénoms de chaque équipe passée. Ce qu'on fait du résultat de la seconde équipe n'est pas écrit dans les règles : demande aux organisateurs |
| CL-32 | Le volontaire a déjà joué | L'équipe passe hors classement : coche « Hors classement » |
| CL-33 | Un joueur distingue mal les couleurs | Aucun ordre ne dépend des couleurs, sauf les câbles à relier (34). Un coéquipier peut l'aider à voix haute : on a le droit de tout dire |
| CL-34 | Un joueur ne peut pas parler fort, ou n'entend pas dans le bruit | L'équipe joue au calme : coche « Jouée au calme » à la validation. Il n'y a pas de défi vocal dans cette version, donc rien d'autre à couper |
| CL-35 | L'équipe conteste son résultat | Lis le journal de la partie (voir plus bas). Ta décision est finale |
| CL-36 | Une panne du jeu a gêné l'équipe | « Abandonner la partie », puis la même équipe rejoue (voir plus haut) |

**Journal (CL-35).** Le serveur écrit tout dans `02_code/backend/journal/`, un
fichier `.jsonl` par démarrage : une ligne par événement, de `openDemo` (début de
la partie) à `result` (fin). Chaque résultat validé porte le nom de son fichier
de journal et la graine du tirage (`journal`, `seed`). Un développeur peut
rejouer la partie à l'identique (`Journal.rejouer`).

## Classement commun (plusieurs postes)

Chaque poste a son serveur et son fichier de résultats.

1. Sur chaque poste, ouvre `/classement`, tape le code de ce poste, clique sur
   « Exporter ce poste » et copie le fichier `resultats-<poste>.json` sur une clé
   USB.
2. Sur le poste qui affiche le classement commun, ouvre `/classement`, tape le
   code de ce poste, clique sur « Importer des fichiers… » et choisis tous les
   fichiers de la clé.

Réimporter ne crée pas de doublon : on peut le refaire autant de fois qu'on veut
dans la soirée. `/classement` ne se met pas à jour tout seul : clique sur
« Rafraîchir ».

## Corriger un résultat déjà validé

1. Arrête le serveur : Ctrl+C dans sa fenêtre.
2. Fais une copie de `02_code/backend/resultats/resultats.json`.
3. Ouvre le fichier dans un éditeur de texte. Il contient une entrée par partie
   validée (`team`, `unranked`, `calm`, `result`…). Corrige ou supprime l'entrée,
   sans toucher à son `id`.
4. Relance `npm run poste`. Si le fichier est abîmé, le serveur ne démarre pas et
   sa console dit pourquoi : corrige-le, ou remets la copie.

Un résultat déjà importé sur le poste du classement commun ne change pas quand on
le réimporte (même `id`) : corrige-le aussi dans le `resultats.json` de ce poste.

## Fin de soirée

Sur chaque poste, arrête le serveur, puis copie sur la clé USB les dossiers
`02_code/backend/resultats/` et `02_code/backend/journal/`. Ils contiennent les
prénoms des joueurs : ne les publie pas, ils ne vont pas dans le dépôt.

## Mémo des règles

Valeurs de `02_code/config/etapes.json` au 29 nov. 2026 : si l'équipe les
change, mettre ce mémo à jour.

- Temps final : chrono des six étapes plus les pénalités. La démo ne compte pas.
- Pénalités : erreur 2 s, bouton de lancement pressé trop tôt 10 s, écran
  montré 15 s. Aucun ordre n'a de compte à rebours (30 nov. 2026) : rien
  n'expire.
- À 12:00 au chrono, pénalités non comprises, la partie s'arrête sur
  « Déploiement annulé ». L'équipe est classée après tous les sites livrés.
- Classement des sites livrés : le meilleur temps final, puis le moins
  d'erreurs, puis le moins d'ordres expirés.
