# Recette · essai sur les vrais PC et répétition générale

Ce qu'il faut préparer et vérifier sur les PC de la salle avant la Nuit de l'Info
(lot L11 ; `REGLES.md` § 11 « Matériel par poste » et « Ce qu'il faut mesurer en
test »). L'essai, c'est l'équipe qui le fait. Le déroulé d'une partie côté
arbitre est dans `FICHE_ARBITRE.md`.

**Critère de l'équipe** : trois parties de suite sur les vrais PC, sans
intervention technique (le critère de l'ancien lot 7).

## Ce qui est déjà vérifié sur une seule machine (29 nov. 2026)

- `npm run build` dans `02_code`, sous PowerShell et sous Git Bash ; puis
  `mvn -o package` sans réseau : rien à télécharger une fois les dépendances en
  place.
- `npm run poste` sous Git Bash : `/jouer` et `/arbitre` répondent 200 (plus de
  404 dû à `--contextroot /`).
- `tests/navigateur/partie-complete.test.ts` : trois parties complètes de suite
  dans Chrome contre ce serveur, avec la vraie page `/arbitre` et trois onglets
  `/jouer`, puis les trois résultats dans `/classement` (10 min en tout).
- Les résultats validés sont relus quand le serveur redémarre (CL-23).
- Un essai a été interrompu par une pause CL-21 sans coupure réseau : la
  machine faisait tourner un jeu et un enregistreur vidéo, et le serveur s'est
  figé environ 1,5 s. D'où le PC du serveur dédié, plus bas.

## Une fois, avec internet, sur le PC du serveur de chaque poste

Seul ce PC a besoin du dépôt. Les PC des joueurs n'ont besoin que de Chrome.

- [ ] Java 21 ou plus, Maven, Node 24 ou plus, Chrome
- [ ] `npm install` dans `02_code/frontend/mise-en-prod-ui`, puis dans
      `02_code/frontend/ecrans`
- [ ] `npm run build` dans `02_code`
- [ ] `mvn payara-micro:start` dans `02_code/backend`, une seule fois, pour que
      Maven télécharge Payara Micro ; l'arrêter avec Ctrl+C une fois démarré
- [ ] couper internet, puis relancer `npm run build` : il doit passer sans réseau

Après chaque changement de `02_code/config/`, il faut relancer `npm run build` : les
réglages sont copiés dans le WAR.

## Matériel par poste (`REGLES.md` § 11)

- [ ] 3 PC portables, écran d'au moins 1366 × 768, avec leurs chargeurs
- [ ] 3 souris filaires identiques ; un clavier par PC, pour le prénom
- [ ] 1 PC pour le serveur et la page de l'arbitre, qui ne fait rien d'autre :
      ni jeu, ni capture vidéo, ni mise à jour. Si le serveur se fige 2 s,
      il croit les postes muets et met la partie en pause (CL-21). C'est arrivé
      à l'essai du 29 nov., sur une machine chargée par un jeu et un
      enregistreur vidéo
- [ ] 1 routeur ou switch, des câbles Ethernet (de préférence au Wi-Fi)
- [ ] multiprises
- [ ] 1 PC de secours pour l'ensemble des postes, avec Chrome
- [ ] une clé USB (classement commun, sauvegardes)
- [ ] la fiche arbitre imprimée, avec le code et l'adresse du poste

## Réseau, sur chaque poste

- [ ] Un réseau à lui, sans accès à internet (le câble de sortie du routeur
      débranché)
- [ ] Une adresse fixe pour le PC du serveur, ou réservée dans le routeur. Noter
      celle qu'affiche `npm run poste` sur la fiche arbitre
- [ ] Pare-feu Windows du PC du serveur : au premier lancement, autoriser Java
      sur les réseaux privés. Le réseau du jeu doit être en profil « Privé » ;
      sinon, ajouter une règle entrante TCP 8080
- [ ] Depuis chaque PC joueur, `http://<adresse>:8080/jouer?place=A` s'affiche
- [ ] Rien ne sort vers internet : dans Chrome, F12 > Réseau, sur `/jouer` puis
      `/bac-a-sable`, toutes les requêtes vont vers `<adresse>:8080`. Dans la
      console, `[...document.fonts].map(f => f.family + ' ' + f.status)` donne
      « Barlow Condensed loaded » et « JetBrains Mono loaded »
- [ ] Les postes sont espacés : on s'entend au sein d'une équipe malgré les
      voisins (`REGLES.md` § 11, risques)

## Chaque PC joueur

- [ ] Un marque-page sur la place de ce PC : `http://<adresse>:8080/jouer?place=A`
      (B, C). Une étiquette sur le PC dit sa place
- [ ] Chrome en plein écran (F11), zoom à 100 % (Ctrl+0)
- [ ] Mise à l'échelle de Windows (Paramètres > Affichage) : à 125 %, un écran de
      1366 × 768 n'offre plus que 1093 × 614 à la page, et les gestes deviennent
      petits (`REGLES.md` § 3). Le vérifier dans `/bac-a-sable`, qui mesure la
      taille des cases
- [ ] Mise en veille, économiseur d'écran et notifications coupés ; mises à jour
      de Windows reportées
- [ ] Ne jamais dupliquer un onglet de joueur (limite connue de L7)
- [ ] Les joueurs en triangle, écrans tournés vers l'extérieur (`REGLES.md` § 4)

PC de secours : Chrome, avec les trois marque-pages `place=A`, `B` et `C` de
chaque poste.

## L'essai sur les vrais PC

À faire sur chaque poste, avant la répétition générale :

- [ ] `npm run poste -- --poste poste-N --code <code>` ; `/arbitre` accepte le
      code ; `/classement` s'affiche
- [ ] une partie à trois, jouée par l'équipe, du nom de l'équipe à la validation
- [ ] CL-20 : un joueur appuie sur F5 en pleine étape, et retrouve son panneau
- [ ] CL-21 : on débranche le câble d'un PC joueur 5 s ; la partie se met en
      pause, puis « Reprise » la relance
- [ ] CL-22 : le PC de secours ouvre la place d'un joueur ; « Accepter l'onglet »
      lui donne le panneau ; l'ancien PC affiche « Connexion refusée »
- [ ] CL-36 : « Abandonner la partie », puis « Nouvelle équipe »
- [ ] CL-23 : on arrête le serveur (Ctrl+C), on le relance : les résultats
      validés sont toujours dans `/classement`
- [ ] classement commun : export d'un poste sur la clé, import sur un autre ;
      un second import n'ajoute rien
- [ ] facultatif : la partie automatique depuis un autre PC, pour éprouver le
      réseau (`VRAI_SERVEUR=http://<adresse>:8080 CODE_ARBITRE=<code>
      PARTIES=1 node --test tests/navigateur/partie-complete.test.ts`, depuis
      `02_code/frontend/ecrans`) ; puis supprimer son résultat
      (`FICHE_ARBITRE.md`, « Corriger un résultat »)
- [ ] **trois parties de suite sans intervention technique**

## Répétition générale (jeudi 3 déc., à l'installation)

Une partie à blanc sur chaque poste, chronométrée, avec une équipe qui découvre
le jeu si possible. Noter ce qu'on mesure : c'est l'équipe qui décide ensuite
d'un changement de durée, de quota ou de grille, jamais un essai seul (`REGLES.md`
§ 11).

| Mesure | Repère de départ | Mesuré | Si ce n'est pas le cas |
| --- | --- | --- | --- |
| Durée de la démo | 3 min au maximum | | Réduire la partie libre |
| Durée des six étapes | 6 à 10 min | | Réduire d'abord la prod, grille et quotas ensemble |
| Durée de la prod seule | Pas de moment où l'équipe se lasse | | Réduire encore la prod (15 commandes par joueur, 5 ordres) en gardant « tout sert », avec des quotas recalculés |
| Ordres expirés en prod, équipe débutante | Sans objet depuis le 30 nov. 2026 (aucun ordre n'expire) | | — |
| Équipes débutantes qui livrent le site | La grande majorité | | Réduire la prod ou relever la limite de 12 min |
| Lisibilité en 5 × 4 | Personne ne se plaint de la taille du texte | | Passer en 4 × 4 (prod à 15 commandes par joueur) |
| Ressenti de chacun | Les trois disent avoir parlé et agi | | Chercher ce qui a mis un joueur de côté |
| Créneau complet par équipe | Environ 20 min (`REGLES.md` § 2) | | Revoir le nombre d'équipes par heure |
| Composants injouables sur 1 case | Aucun | | Retirer leurs entrées du catalogue (`REGLES.md` § 3) |

Après la répétition, avant la soirée :

- [ ] sauvegarder puis vider `02_code/backend/resultats/` et
      `02_code/backend/journal/` sur chaque poste, pour que le classement de la
      soirée parte de zéro
- [ ] choisir le code de l'arbitre de chaque poste et l'écrire sur sa fiche

## Ce qui n'a pas pu être vérifié (29 nov. 2026)

- Plusieurs PC sur un vrai réseau : adresse du serveur, pare-feu Windows, câble
  ou Wi-Fi, et le temps de réponse d'une action (`REGLES.md` § 9 « Ressenti
  immédiat »).
- Les PC de la salle eux-mêmes : taille d'écran, mise à l'échelle, et la tenue de
  30 plaques animées à la fois (radar, aiguille, dynamo : `SPEC_COMPOSANTS.md`,
  reste à faire).
- Les gestes à la souris. Neuf composants n'ont pas de geste au clavier (badge,
  câble, cadran, disquette, dynamo, manivelle, radar, relier, schéma). La partie
  automatique leur envoie l'action par la connexion de l'onglet : leur geste à
  la souris n'a pas été joué dans une vraie partie.
- La durée d'une vraie partie : la partie automatique joue sans hésiter ni
  parler, son temps ne dit rien du temps d'une équipe.
- Une coupure réseau réelle (CL-21) et le PC de secours sur une autre machine
  (CL-22) : vérifiés seulement dans des onglets d'une même machine.
- macOS et Linux : les commandes devraient y marcher, mais n'y ont pas été
  essayées.

## À décider par l'équipe

- CL-31 : quand un joueur rejoue avec une autre équipe, seul son premier passage
  compte. Que devient le résultat de la seconde équipe (hors classement, ou
  classé quand même) ? Ni les règles ni le logiciel ne le disent.
- Restent ouverts (`REGLES.md` § 11, « À décider ensemble ») : nombre d'équipes,
  de postes et de créneaux ; salle ou coin au calme ; relecture du catalogue.
