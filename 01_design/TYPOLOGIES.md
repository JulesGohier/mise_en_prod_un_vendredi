# Typologies d'actions et cohérence des étapes

Nov 30, 2026 · proposition à discuter en équipe

Ce document recense les types d'actions qu'une équipe de trois peut réaliser,
les façons de faire travailler les composants les uns avec les autres, et ce
qui rendrait chaque étape cohérente : qu'on ne déploie pas pendant le cahier
des charges, et qu'on n'exporte pas un PDF de specs pendant le build ou les
tests.

**Statut : proposition, rien n'est décidé ni codé.** Les règles restent
`REGLES.md` et `SPEC_COMPOSANTS.md`. Ce qui sera retenu s'y écrira avant
d'être codé, puis passera dans les lots de `SPEC_LOTS.md`. Le classement des
185 commandes (annexe A) est une première passe, à relire.

---

## 1. Ce que le jeu fait déjà

- **Un ordre** : une exclamation, puis une à trois actions à l'infinitif
  (« Les gars ! Faut activer le pare-feu ! »). Le lecteur l'annonce, celui
  qui a la commande agit, personne ne voit le panneau des autres
  (`REGLES.md` § 4).
- **La forme des ordres change avec l'étape** : une action jusqu'au
  développement, deux au build et aux tests, trois en préprod et en prod, et
  en prod les trois sont numérotées et imposées.
- **La répartition** : en développement, tout passe par la parole (aucune
  action sur son propre panneau). En prod, un même ordre vise toujours au
  moins deux joueurs.
- **Les lancements** sont déjà dans le thème : « Valider les specs »,
  « Lancer le build », « Lancer les tests », « Envoyer en préprod »,
  « Déployer en prod », « Livrer le site ».
- **Les incidents** (L8, après la V1) sont déjà rattachés à leur étape :
  conflit de merge au développement, push sur main aux tests, base supprimée
  en prod. Les défis vocaux (L12) tombent au cahier des charges, au build et
  en préprod.
- **Ce qui manque** : les 185 commandes du catalogue n'ont aucune étape. Un
  tirage peut donc mettre « DROP TABLE », « GO LIVE » ou « HOTFIX » au cahier
  des charges, et « signature du client » ou « maquette du site » en prod.

---

## 2. Les typologies d'actions

Les 12 logiques des composants (`SPEC_COMPOSANTS.md`) donnent autant de
façons d'agir. Ce qui change d'une logique à l'autre, c'est ce que le
lecteur doit transmettre et ce que l'exécutant doit faire.

| Logique | Composants | Ce que dit le lecteur | Ce que fait l'exécutant | Ce que ça demande à l'équipe |
| --- | --- | --- | --- | --- |
| appui | poussoir, champignon, sous capot | un nom (« lancer git blame ») | trouver la plaque, appuyer | trouver vite ; les gros boutons leurres sèment le doute |
| maintien | bouton à maintenir | un nom | tenir jusqu'au bout | patience ; lâcher trop tôt ne compte pas |
| rafale | pompe | un nom | marteler jusqu'à la jauge pleine | effort physique, bruyant : on s'entend moins |
| bascule | tige, bascule, case, clé | un nom et un sens (activer, désactiver…) | mettre dans le bon sens | piège du sens : « activer » ou « désactiver » ? |
| nombre | levier, potentiomètre, compteur, manivelle, vanne, curseur, micro-interrupteurs | un nom et une valeur | régler la valeur exacte | transmettre un chiffre sans erreur |
| choix | diodes, joystick, sélecteur, câble, fils, disquette | un nom et une option | choisir la bonne option parmi plusieurs | options proches : « 443 » ou « 8080 » ? |
| multi-réglage | mixage, matrice | plusieurs valeurs ou cases | tout régler | dicter une liste, la répéter |
| séquence | schéma, molettes, cadran, pavé, terminal, pads, collecteurs | un code, un tracé ou une commande | saisir la suite exacte, puis valider | dicter lentement, relire ensemble |
| timing | aiguille | un nom | arrêter l'aiguille dans la zone | adresse, seul |
| vitesse | badge, dynamo | un nom (et un badge) | geste régulier, ni trop vite ni trop lent | adresse, seul |
| relier | câbles à relier | un nom | relier les couleurs | observation, seul |
| viser | radar | un nom | recentrer le point | adresse, seul |
| affichage | écrans 37 et 38 | — | lire à voix haute ce qui s'affiche | réservé aux incidents (L8) |

Trois familles en ressortent, utiles pour doser une étape :

- **Trouver** (appui, maintien, rafale, bascule) : le plus rapide, le cœur
  des premières étapes.
- **Transmettre** (nombre, choix, multi-réglage, séquence) : la parole
  compte, les erreurs de compréhension aussi. C'est là que naît le « hein ?
  tu as dit 4 ou 14 ? ».
- **Réussir seul** (timing, vitesse, relier, viser) : une épreuve
  d'adresse pour celui qui a la commande, pendant que les autres attendent.
  À doser : trop, et deux joueurs regardent le troisième.

---

## 3. Faire travailler les composants ensemble

Aujourd'hui, chaque action vit sur une seule plaque. Les mécaniques
ci-dessous lient deux ou trois plaques, sur des panneaux différents, pour
que l'équipe doive se coordonner et pas seulement se passer des noms. Toutes
sauf la première demandent du travail au moteur (L6) et souvent une nouvelle
logique (L3 ou L4) : elles sont pour **après la soirée**, comme le lot L13.

| Mécanique | Principe | Exemple dans le thème | Composants | Étapes qui s'y prêtent | Existe ? |
| --- | --- | --- | --- | --- | --- |
| **Procédure** | les 3 actions d'un ordre racontent une petite procédure, dans un ordre qui a du sens | « 1. activer le mode maintenance, 2. lancer git revert, 3. désactiver le mode maintenance » | tous | prod (ordres numérotés), préprod | en partie : les ordres de prod sont déjà ordonnés, mais leurs actions sont tirées au hasard |
| **Information croisée** | la valeur à régler s'affiche chez un autre joueur, qui la lit à voix haute | « régler le TTL du DNS sur la valeur de la météo du serveur » : la valeur est sur le petit écran (38) de B, le potentiomètre chez C | petit écran 38, écrans à cristaux, cadrans, diodes | préprod, prod, cahier (« le client a dit… ») | non |
| **Code en morceaux** | chacun voit un morceau d'un code ; un seul le saisit | le mot de passe admin : un chiffre sur l'écran de chacun, la saisie sur le pavé de A | petits écrans 38 + pavé, molettes ou terminal | préprod, build (numéro de version en trois morceaux sur les molettes) | non |
| **Simultané** | deux ou trois joueurs agissent ensemble, à une seconde près | la double clé : deux joueurs tournent leur clé « prod » en même temps pour déployer | clé, maintien, bouton | prod, préprod ; déjà prévu pour l'incident « rollback » (L8) | non (prévu en L8) |
| **Séquence dictée** | une séquence s'allume chez l'un, l'autre la refait chez lui | la matrice en séquence (décidée, lot L13) | matrice | tests, préprod | décidé, après la soirée (L13) |
| **Prérequis** | une action chez A débloque une commande chez B ; agir avant est une erreur | A ouvre « accès root » avant que C lance « DROP TABLE » ; A branche le câble réseau avant que B lance le terminal de prod | clé, câble, capot + n'importe quelle commande | préprod, prod, build | non |
| **Relais** | l'un entretient une condition pendant que l'autre agit | B garde le groupe électrogène (dynamo) dans le vert pendant que A relie la baie de brassage | dynamo, manivelle, maintien + commande longue | prod, build | non |
| **Accord à trois** | les trois mettent la même valeur, chacun sur son panneau | les trois sélecteurs « environnement » sur « préprod » | même composant sur les trois panneaux | préprod, tests | non (la composition actuelle ne garantit pas trois composants identiques) |
| **Paire piège** | deux libellés proches, toujours présents ensemble | git push / git pull, prod / préprod | même composant | toutes | oui (`REGLES.md` § 3) |

Deux garde-fous pour toutes ces mécaniques :

- **Personne ne regarde le panneau d'un autre.** L'information passe par la
  voix, jamais par l'écran du voisin (`REGLES.md` § 1).
- **Les couleurs ne portent jamais seules une information** (`REGLES.md`
  § 3) : un code en morceaux se lit en chiffres, une séquence en repères A1,
  B3.

## 4. Scénarios à trois

Une variante des ordres : de temps en temps, une situation demande les
trois joueurs **en même temps**, chacun avec un rôle différent. L'un reçoit
le problème, les deux autres ont chacun une partie de la solution sur leur
panneau, et il faut se coordonner à la voix. C'est intense : **pas tout le
temps**, une fois de temps en temps, pour que tout le monde soit impliqué
sans épuiser l'équipe.

Dans chaque scénario, A, B et C sont des rôles, tirés au sort parmi les trois
places. Personne ne voit le panneau d'un autre ; tout passe par la voix.

### 4.1 « Vider le cache du stagiaire » (développement ou build)

| | Ce qu'il voit | Ce qu'il fait |
| --- | --- | --- |
| **A**, le lecteur | l'ordre « Faut vider le cache de la branche du stagiaire ! » | il coordonne : il dit à B quelle branche prendre, puis à C de vider |
| **B**, les branches | un sélecteur « branche » : lead, dev A, dev B, stagiaire (sa position actuelle est affichée) | il passe sur la branche du stagiaire |
| **C**, le cache | un bouton « vider le cache de la branche actuelle » | il appuie, **une fois que B a changé de branche** |

- **Réussite** : le cache est vidé alors que le sélecteur de B est sur
  « stagiaire ».
- **Erreur** : C appuie trop tôt, sur la mauvaise branche (« t'as vidé le
  cache du lead ! ») : une erreur, et B doit repartir de la branche actuelle.
- **Variantes** : « fusionner la branche de dev A dans main » (B choisit la
  branche, C lance MERGE), « supprimer la branche du stagiaire » (sous
  capot chez C).
- **Mécaniques** : prérequis entre panneaux + bouton qui dépend de l'état
  d'une autre plaque (son effet change selon la position du sélecteur de B).
- **Composants** : sélecteur (13) ou joystick (31) chez B, poussoir (01) ou
  sous capot (03) chez C.

### 4.2 « Tests logiques », la séquence de couleurs (tests)

| | Ce qu'il voit | Ce qu'il fait |
| --- | --- | --- |
| **A**, le testeur | un bouton « Lancer les tests logiques » | il lance chaque circuit, quand B et C sont prêts |
| **B**, l'observateur | sa matrice lumineuse : à chaque lancement, des cases s'allument l'une après l'autre, chacune dans une couleur (A1 en rouge, puis B3 en vert…) | il dicte la séquence : « A1, puis B3 » |
| **C**, le répondeur | sa propre matrice, mêmes repères | il refait la séquence, dans l'ordre |

- **Déroulé** : trois circuits de suite, de plus en plus longs (par exemple
  2, 3 puis 4 cases). Chaque circuit est validé ou non ; validé, on passe
  au suivant.
- **Erreur** : une mauvaise case rejoue le circuit en cours et compte comme
  une erreur normale (décision du 30 nov., lot L13).
- **Mécaniques** : séquence dictée + déclenchement chez un troisième joueur.
- **Composants** : champignon (02) ou poussoir (01) chez A, matrice (27) chez
  B et C (couleur par case : `cellColors`, déjà construit).
- **Lien avec L13** : L13 a décidé la version à deux (l'un voit et dicte,
  l'autre refait). Ce scénario ajoute un troisième rôle, le bouton de
  lancement. À confirmer dans L13.

### 4.3 « Valider la maquette avec le client » (cahier des charges)

| | Ce qu'il voit | Ce qu'il fait |
| --- | --- | --- |
| **A**, le client | son petit écran : les demandes du client (« marges à 3, logo en haut, police 14 ») | il lit les demandes, une par une |
| **B**, le designer | potentiomètre « taille des marges », joystick « position du logo » | il règle ce que A demande |
| **C**, le chef de projet | schéma « signature du client » | il trace la signature quand A dit « c'est bon pour moi » |

- **Réussite** : les réglages de B sont justes au moment où C signe.
- **Erreur** : signer avant que tout soit réglé.
- **Mécaniques** : information croisée + prérequis.

### 4.4 « Numéro de version » (build)

| | Ce qu'il voit | Ce qu'il fait |
| --- | --- | --- |
| **A**, **B**, **C** | chacun un chiffre de la version sur son petit écran (1, 4, 2) | chacun dit son chiffre, dans l'ordre majeur, mineur, correctif |
| **C**, en plus | les molettes « version du build » | il compose 1.4.2 et valide |

- **Réussite** : le bon numéro validé.
- **Erreur** : un mauvais numéro ; les chiffres changent.
- **Mécaniques** : code en morceaux.

### 4.5 « Migration de la base » (préprod)

| | Ce qu'il voit | Ce qu'il fait |
| --- | --- | --- |
| **A**, l'admin | clé « accès root » | il ouvre l'accès en premier |
| **B**, le DBA | petit écran : la version cible du schéma ; molettes « version du schéma » | il compose la version |
| **C**, l'ops | sous capot « lancer la migration » | il lance, quand A et B ont fini |

- **Réussite** : dans l'ordre A, B, C.
- **Erreur** : lancer sans l'accès root, ou sur la mauvaise version.
- **Mécaniques** : prérequis en chaîne + information croisée.

### 4.6 « Déploiement à double clé » (prod, pour « Déployer en prod » ou « Livrer le site »)

| | Ce qu'il voit | Ce qu'il fait |
| --- | --- | --- |
| **A**, le release manager | l'ordre de lancement | il compte « 3, 2, 1, maintenant ! » |
| **B** et **C** | chacun une clé « prod » | ils tournent leur clé **en même temps**, à une seconde près |

- **Réussite** : les deux clés tournées dans la même seconde.
- **Erreur** : un écart de plus d'une seconde ; on recommence.
- **Mécaniques** : simultané.

### 4.7 « Bascule sur le groupe électrogène » (prod)

| | Ce qu'il voit | Ce qu'il fait |
| --- | --- | --- |
| **A**, l'astreinte | l'ordre « Faut basculer la baie sur le groupe électrogène ! » | il coordonne |
| **B**, l'électricien | dynamo « groupe électrogène » | il la tient dans le vert tout le long |
| **C**, le réseau | câbles à relier « baie de brassage » | il relie, pendant que B tient |

- **Réussite** : C finit pendant que le cadran de B est dans le vert.
- **Erreur** : si B sort du vert, les liaisons de C sautent.
- **Mécaniques** : relais.

### Règles communes proposées

- **Fréquence** : au plus un scénario par étape, et pas dans toutes. Par
  exemple le développement, les tests et la prod, ou bien les étapes sans
  incident (cahier, build, préprod) pour ne pas cumuler. À décider.
- **Place dans la partie** : un scénario remplace un ordre de chaque joueur,
  pour garder le même nombre d'actions.
- **Temps** : plus long qu'un ordre (40 à 60 s), avec une pénalité en cas
  d'échec, comme un ordre expiré (5 s).
- **Équité** : les mêmes scénarios, au même moment, pour toutes les équipes ;
  seuls les rôles A, B, C sont tirés au sort.
- **Le moteur (L6)** doit savoir relier plusieurs plaques de panneaux
  différents (un bouton dont l'effet dépend d'un sélecteur ailleurs, une
  séquence vue d'un côté et refaite de l'autre). C'est du travail pour après
  la soirée, comme L13.

---

## 5. Cohérence par étape

Chaque étape a son vocabulaire, ses problèmes et ses mécaniques. Une
commande qui n'a rien à faire dans une étape n'y est pas tirée. Les
commandes de la vie d'équipe (café, stagiaire, pizzas, Wi-Fi, frigo de
l'asso…) vont **partout** : elles font l'humour du jeu et gardent assez de
commandes par étape.

| Étape | Ce qui s'y passe | Vocabulaire qui va | À proscrire | Gros boutons leurres | Événements prévus | Mécaniques qui s'y prêtent |
| --- | --- | --- | --- | --- | --- | --- |
| Démo | premier jour, prise en main | bonjour, badge visiteur, café gratuit, hello world (sa liste actuelle convient) | tout ce qui est technique et stressant | — | aucun | ordre simple |
| 1. Cahier des charges | le client, les réunions, les specs, le budget | specs, user stories, maquette, CGU, cookies, budget, signature du client, export PDF, tableau blanc, PO | git, CI, déploiement, serveurs, bases de données | SIGNER, ENVOYER, IMPRIMER (à créer) | défi vocal « Le chef de projet rôde » | information croisée (« le client a dit… »), ordre simple |
| 2. Développement | le code, git, l'IDE | git, npm, CSS, Stack Overflow, linter, console.log, dark mode, dette technique, centrer une div | PDF, signature, recette client, prod, DROP TABLE | MERGE, LGTM | incident « conflit de merge » | ordre simple (tout passe par la parole), paires pièges git |
| 3. Build | la CI, la compilation, les dépendances | pipeline, runners, docker, cache, versions de Node et npm, node_modules, SKIP TESTS | specs, maquettes, client | SKIP TESTS, MERGE | défi vocal | code en morceaux (numéro de version), relais |
| 4. Tests | la recette, les bugs, la couverture | tests unitaires, couverture, bugs connus, gravité du bug, recette, QA, bug fantôme | specs, PDF, déploiement en prod | SKIP TESTS, LGTM | incident « push sur main » (rollback à trois) | séquence dictée (parcours de recette), accord à trois |
| 5. Préprod | les environnements, la configuration | DNS, certificats, VPN, migrations, cache Redis, accès root, environnement, débit réseau | specs, maquettes, linter | DEPLOY / DESTROY, SHIP IT / SKIP IT | défi vocal | prérequis, code en morceaux (mot de passe admin), double clé |
| 6. Prod | le déploiement, le vendredi soir | serveur de prod, monitoring, alertes, hotfix, rollback, astreinte, groupe électrogène, pizzas | specs, maquettes, PDF, linter | GO LIVE, HOTFIX, DEPLOY | incident « base supprimée » | procédures, simultané (double clé pour livrer), relais |

**Exclamations par étape** (aujourd'hui, 10 exclamations valent partout) :
on peut garder celles-ci partout et en ajouter qui datent l'étape, par
exemple « Le client appelle ! » au cahier des charges, « Ça compile
pas ! » au build, « La recette commence ! » aux tests, « Ça brûle en
prod ! » en prod.

---

## 6. Ce que donne le catalogue actuel

Première passe de classement (annexe A) : chaque commande reçoit une ou
plusieurs étapes, ou « partout ».

| Étape | Cahier | Dév. | Build | Tests | Préprod | Prod | Partout |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Commandes qui y vont | 27 | 37 | 24 | 27 | 33 | 50 (dont les 2 écrans) | 64 |

Le catalogue penche vers le développement et la prod. Le cahier des charges
est le plus pauvre : **une seule commande « appui » lui est propre** (Ctrl+S),
les 5 autres seraient des transversales.

**Est-ce que ça tient ?** Pour chaque étape, chaque emprise et chaque
logique, j'ai compté les commandes disponibles (celles de l'étape + les
transversales) face aux besoins de l'équipe (3 × la composition de
`REGLES.md` § 3, grille de 5 × 4). Il manque des commandes dans 9 cases ; ce
sont toutes des composants qui n'ont que deux ou trois entrées au catalogue.

| Étape | Emprise et logique | Il faut | De l'étape | Partout | Manque | Pistes de nouvelles commandes |
| --- | --- | --- | --- | --- | --- | --- |
| Cahier | 1 case, choix | 6 | 3 | 2 | 1 | diodes « avis des parties prenantes » (client, PO, dev, UX) ; joystick « slides du kick-off » |
| Build | 1 case, séquence | 3 | 0 | 2 | 1 | schéma « graphe des dépendances », « schéma du pipeline » |
| Build | 2 en hauteur, multi-réglage | 3 | 0 | 2 | 1 | matrice « matrice de build » (OS × versions) ; mixage « ressources du runner » (CPU, RAM, disque) |
| Tests | 1 case, séquence | 3 | 0 | 2 | 1 | schéma « parcours utilisateur », « scénario de recette » |
| Tests | 2 en hauteur, vitesse | 3 | 0 | 2 | 1 | badge « badge du testeur » (QA, DEV, PO) ; dynamo « banc de test » |
| Tests | 2 en hauteur, relier | 3 | 0 | 2 | 1 | relier « tests et exigences » |
| Préprod | 1 case, séquence | 3 | 0 | 2 | 1 | schéma « plan de migration » |
| Préprod | 2 en hauteur, multi-réglage | 3 | 0 | 2 | 1 | mixage « poids du load balancer » (srv1, srv2, srv3) ; matrice « variables d'environnement » |
| Prod | 1 case, séquence | 3 | 0 | 2 | 1 | schéma « plan de rollback », « runbook » |

À cela s'ajoutent deux tensions :

- **Les transversales sont partagées entre étapes qui se suivent.** Un même
  libellé ne revient pas dans deux étapes consécutives (`REGLES.md` § 3) :
  une transversale tirée au build n'est plus disponible aux tests. Il faut
  donc de la marge, et pas seulement le compte juste.
- **Certaines étapes reposent surtout sur les transversales** : le cahier
  pour les appuis (1 commande à lui sur 6), le développement et les tests
  pour les bascules. Pour qu'on sente l'étape, viser au moins la moitié de
  chaque quota en commandes de l'étape. Pistes pour le cahier, côté appui :
  poussoir « export PDF », « envoyer le devis », « partager l'écran »,
  « nouvelle user story » ; sous capot « supprimer le cahier des charges » ;
  champignons leurres « SIGNER », « IMPRIMER ».

En tout, une vingtaine à une trentaine de nouvelles commandes suffiraient :
une ou deux par case manquante, et une dizaine pour donner du corps au cahier
des charges. Pistes en plus, pour varier les choix : diodes « résultats des
tests » (unitaires, intégration, e2e, perf) et « alertes de l'astreinte »,
joystick « navigation de la recette » et « trafic à basculer ».

---

## 7. Mise en œuvre proposée

Si l'équipe retient la cohérence par étape :

1. **Catalogue (L1)** : une clé facultative `stages` sur chaque commande
   (`["cahier", "dev"]`) ; sans elle, la commande va partout. Même chose,
   si on le veut, pour les exclamations et les leurres. Relire le classement
   de l'annexe A, écrire la trentaine de nouvelles commandes.
2. **Tirage (L2, Java)** : pour chaque étape, ne tirer que parmi les
   commandes de l'étape et les transversales, en prenant d'abord celles de
   l'étape. Les quotas, les paires pièges et le « pas deux fois de suite »
   ne changent pas. `DrawTest` vérifie, sur 1 000 graines, qu'aucune étape ne
   tire une commande qui n'est pas pour elle et qu'aucun tirage n'échoue.
3. **Faux serveur (L5)** : le même filtre, pour que le bac à sable et les
   essais ressemblent au jeu.
4. **Docs** : `REGLES.md` § 3 (« Équité » : le thème des étapes devient fixe
   pour tous) et § 4, `SPEC_LOTS.md` (L1, L2).

**Avant ou après le gel ?** Les points 1 à 3 tiennent en une demi-journée à
une journée, sans toucher au moteur ni aux composants. C'est faisable avant
mercredi 18 h si l'équipe tranche mardi et relit le classement. Les
mécaniques de coordination (partie 3) et les scénarios à trois (partie 4)
attendent la soirée passée.

---

## 8. À décider

- [ ] Retenir la cohérence par étape (clé `stages`, transversales partout) ?
- [ ] Relire le classement de l'annexe A : une commande mal rangée se voit
      tout de suite en jeu.
- [ ] Écrire les nouvelles commandes (une trentaine), avec leurs phrases.
- [ ] Des exclamations et des leurres propres à chaque étape ?
- [ ] Quelles mécaniques de coordination garder pour après la soirée, et
      dans quel ordre (L13 la séquence dictée est déjà décidée) ?
- [ ] Quels scénarios à trois (partie 4) retenir, à quelle fréquence et à
      quelles étapes ? Un scénario remplace-t-il un ordre de chaque joueur ?
- [ ] « Tests logiques » : ajouter le bouton de lancement chez un troisième
      joueur à la séquence de L13 ?
- [ ] Avant ou après le gel du mercredi 2 déc., 18 h ?

---

## Annexe A. Classement proposé des 185 commandes

Une commande peut aller à plusieurs étapes ; « partout » désigne les
transversales. Les 41 commandes de la démo ont leur propre liste et ne sont
pas classées. Les deux écrans (37, 38) ne sont pas tirés dans la première
version.

| Composant | Logique | Libellés, avec leurs étapes proposées |
| --- | --- | --- |
| MpPoussoir | appui | **dév., tests** : git blame, git reset, git revert, CSS qui tient, console.log ; **dév., build** : git push, git pull, npm install, node_modules, linter ; **dév.** : git stash, git stash pop, Stack Overflow ; **partout** : stagiaire, frigo de l'asso, machine à café, ticket urgent, livreur ; **tests, préprod** : cache du navigateur ; **cahier, dév.** : Ctrl+S |
| MpChampignon | appui | **préprod, prod** : SHIP IT, SKIP IT, DEPLOY, DESTROY ; **partout** : YOLO, PANIC ; **dév., tests** : LGTM ; **build, tests** : SKIP TESTS ; **dév., build** : MERGE ; **prod** : GO LIVE, HOTFIX |
| MpSousCapot | appui | **préprod, prod** : rm -rf /, rm -rf ./, DROP TABLE ; **dév., build** : push --force ; **partout** : alarme incendie ; **tests, préprod** : reset de la BDD ; **prod** : chaos monkey |
| MpMaintien | maintien | **cahier, dév.** : Ctrl+Z ; **partout** : bouton du micro-ondes, respiration, porte de l'ascenseur, bouton power ; **cahier, prod** : sauvegarde ; **build, prod** : barre de progression ; **préprod, prod** : upload en cours |
| MpPompe | rafale | **tests, prod** : touche F5 ; **partout** : pompe à compliments, touche Échap, bouton like, matelas gonflable ; **dév., build** : Ctrl+C ; **cahier, tests** : bouton Suivant ; **prod** : ballon de la release |
| MpBascule | bascule | **préprod, prod** : pare-feu, mode maintenance, cache Redis ; **cahier, dév.** : dark mode, dark pattern ; **prod** : serveur de prod ; **partout** : clim de la salle, mode avion ; **dév., préprod** : VPN |
| MpTige | bascule | **partout** : Wi-Fi, Wi-Fi du voisin, levier à raclette, lampe à lave, télétravail, notifications Slack ; **build** : mode turbo ; **build, tests** : frein à main du CI ; **build, prod** : ventilo du serveur |
| MpCase | bascule | **cahier** : CGU lues, CGU non lues, newsletter ; **cahier, préprod** : cookies, cookies tiers ; **prod** : vendredi OK ; **build, tests** : tests unitaires ; **partout** : pas un robot ; **cahier, tests** : accessibilité |
| MpCle | bascule | **préprod, prod** : prod, préprod, accès root, mot de passe admin ; **dév., build** : branche main ; **partout** : local technique, coffre à pizzas, placard à câbles |
| MpLevierCrans | nombre | **dév., build** : version de Node, version de npm ; **prod** : niveau d'alerte ; **build** : vitesse du CI ; **tests, prod** : niveau de log ; **partout** : taux de sarcasme ; **tests** : gravité du bug |
| MpPotar | nombre | **partout** : niveau de panique, volume du DJ, luminosité, serveurs café ; **dév.** : dette technique ; **cahier, dév.** : taille des marges |
| MpCompteur | nombre | **dév.** : onglets ouverts ; **partout** : pizzas commandées, heures de sommeil, tasses de café ; **dév., tests** : nombre de reviewers ; **cahier** : jours avant la démo ; **tests** : bugs connus |
| MpDiodes | choix | **préprod, prod** : état des services ; **prod** : équipe de garde ; **build, prod** : voyants du rack ; **partout** : humeur de l'équipe ; **build, tests** : feux de la CI |
| MpJoystick | choix | **cahier** : budget, diaporama de la démo ; **cahier, tests** : priorité du ticket ; **dév.** : carrousel de la home ; **partout** : drone de livraison |
| MpAiguille | timing | **partout** : jauge de motivation, jauge de bonne foi, compteur de karma ; **cahier** : humeur du client ; **build, prod** : température du CPU ; **cahier, tests** : tension du PO ; **prod** : roulette du deploy |
| MpRadar | viser | **préprod, prod** : antenne 5G du toit ; **partout** : satellite de l'asso, curseur de la souris, ballon-sonde ; **cahier** : pointeur laser ; **tests** : bug fantôme ; **dév.** : div |
| MpSchema | séquence | **cahier** : tableau blanc, maquette du site, signature du client, logo de l'asso ; **cahier, dév.** : schéma d'archi ; **partout** : code de déverrouillage, plan de la salle |
| MpSelecteur | choix | **dév., build** : stratégie de merge ; **tests, préprod** : environnement ; **tests, prod** : coupable désigné |
| MpCable | choix | **préprod, prod** : câble réseau ; **partout** : chargeur du PC |
| MpFils | choix | **partout** : bombe du stagiaire, multiprise douteuse |
| MpDisquette | choix | **préprod, prod** : lecteur de sauvegarde ; **partout** : lecteur de disquettes |
| MpManivelle | nombre | **build, prod** : ventilo de secours ; **partout** : store de la salle |
| MpVanne | nombre | **build, préprod** : pipeline de données ; **préprod, prod** : débit du réseau |
| MpCurseur | nombre | **tests** : couverture de tests ; **partout** : RAM téléchargée |
| MpDip | nombre | **préprod, prod** : masque de sous-réseau ; **dév., préprod** : droits du fichier |
| MpMolettes | séquence | **partout** : cadenas du frigo ; **cahier** : coffre du trésorier |
| MpPads | séquence | **partout** : combo secret, boîte à rythmes |
| MpCollecteurs | séquence | **cahier, tests** : tickets en attente ; **dév.** : étapes du tuto |
| MpMixage | multi-réglage | **partout** : ambiance open space ; **prod** : mix de la soirée |
| MpMatrice | multi-réglage | **prod** : planning d'astreinte ; **partout** : grille du loto |
| MpBadge | vitesse | **préprod, prod** : salle des serveurs ; **partout** : portique du hall |
| MpDynamo | vitesse | **prod** : groupe électrogène ; **partout** : lampe de secours |
| MpRelier | relier | **préprod, prod** : baie de brassage ; **partout** : câbles de la régie, guirlande de Noël |
| MpCadran | séquence | **tests, prod** : téléphone du support ; **partout** : standard de l'école ; **préprod, prod** : hotline du cloud |
| MpPave | séquence | **partout** : digicode du local, porte du labo ; **dév.** : pavé hexadécimal |
| MpTerminal | séquence | **prod** : terminal de prod ; **préprod, prod** : console du serveur ; **dév.** : terminal du stagiaire |
| MpEcran | affichage | **prod** : écran de supervision |
| MpPetitEcran | affichage | **prod** : météo du serveur |
