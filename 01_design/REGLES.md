# Mise en prod un vendredi : specs du défi bonus

Nov 28, 2026 · @Jules


> **Version en ligne, avec les schémas :** https://claude.ai/artifact/6znBNLTgQkDsEZbRowfefU
> **Ce document est le PDF/texte de référence pour l'historique des décisions de jeu (parcours, ordres, pénalités, architecture, cas limites). Les sections 6, 7 et 10 ci-dessous décrivent une version antérieure du système de composants (3 logiques, 8 apparences) : elles sont dépassées depuis le tri des composants du 28 nov. 2026. Pour le système actuel (38 composants, 12 logiques), voir `SPEC_COMPOSANTS.md` et `SPEC_LOTS.md`.**

## 1. Résumé et décisions

Trois joueurs mènent ensemble le projet du site de la Nuit de l'info, du cahier des charges à la mise en prod. Chacun a un panneau de commandes que lui seul voit. Chacun lit des ordres que l'équipe doit exécuter, sur son panneau ou sur celui d'un coéquipier. Le meilleur temps gagne.

| Sujet | Décision de ces specs |
| --- | --- |
| Équipe | 3 joueurs pour le classement, avec le même rôle |
| Parcours | Une démo hors chrono, puis 6 étapes : cahier des charges, développement, build, tests, préprod, prod. Toutes sur une grille de 5 × 4 |
| Fin d'une étape | Un bouton rouge dans la grille d'un joueur, qui change à chaque étape. Le presser trop tôt coûte 10 s |
| Panneaux | Ils grandissent de 9 à 18 commandes par joueur (7 en démo), plus le bouton de lancement chez son porteur, toujours sur les 20 cases d'une grille de 5 × 4. En prod, les 54 commandes de l'équipe servent toutes |
| Variété | Un même geste (appuyer, tourner, taper un code…) au plus une fois par panneau, deux fois en prod ; le bouton de lancement n'y compte pas (décision du 30 nov. 2026) |
| Temps | Aucun compte à rebours sur les ordres, lancement compris (décision du 30 nov. 2026). Seule la limite de 12 min de la partie reste |
| Durée | 12 min maximum au chrono. Durée visée : 6 à 10 min, à vérifier en test |
| Matériel | 1 PC portable et 1 souris par joueur. Pas de téléphone |
| Technique | Nuxt côté écrans, Java et Jakarta EE 11 côté serveur, WebSocket, réseau local sans internet |
| Première version | La démo et les 6 étapes, avec les composants de `SPEC_COMPOSANTS.md` et leurs 12 logiques de commande (sans les écrans 37 et 38, gardés pour les incidents) |
| Ensuite | 3 incidents (priorité 1), puis les défis au volume de la voix (priorité 2) |

Tous les chiffres de réglage (durées, quotas, pénalités) sont des **valeurs de départ**. Ils vont dans un fichier de configuration et seront ajustés en test.

Le principe contre le joueur qui prend le lead : les trois ont la même charge en même temps. Personne ne voit les ordres ni le panneau des autres.

## 2. Une partie, de la démo à la prod

Après une démo, six étapes suivent la vie d'un projet. Chaque étape se termine quand l'équipe a réussi ses ordres, puis lancé la suite avec un bouton caché dans une grille. La livraison est le tout dernier bouton.

| Étape | Grille | Ordres lus par joueur | Actions par ordre | Actions de l'équipe | Ordre des actions | Temps par ordre | Bouton qui la termine |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Démo | 5 × 4 | 3 | 1 | 9 | Sans objet | Sans limite | Initialiser le projet |
| 1. Cahier des charges | 5 × 4 | 3 | 1 | 9 | Sans objet | Sans limite | Valider les specs |
| 2. Développement | 5 × 4 | 4 | 1 | 12 | Sans objet | Sans limite | Lancer le build |
| 3. Build | 5 × 4 | 2 | 2 | 12 | Libre | Sans limite | Lancer les tests |
| 4. Tests | 5 × 4 | 3 | 2 | 18 | Libre | Sans limite | Envoyer en préprod |
| 5. Préprod | 5 × 4 | 2 | 3 | 18 | Libre | Sans limite | Déployer en prod |
| 6. Prod | 5 × 4 | 6 | 3 | 54 | Imposé | Sans limite | Livrer le site |

**Sans limite** (décision du 30 nov. 2026, après la première partie : le compte à rebours mettait trop de stress et rendait la partie confuse). Aucun ordre n'expire ; avant, 15 s au cahier des charges et au développement, 25 s au build et aux tests, 40 s en préprod et en prod. Le moteur sait toujours appliquer une limite si `orderMs` reprend une valeur dans `config/etapes.json`.

Hors démo, chaque joueur lit 20 ordres et l'équipe réalise 123 actions, plus 6 lancements. « Livrer le site » se lit après tous les ordres de la prod, comme les autres lancements (décision du 30 nov. 2026, soir ; avant, il remplaçait une action d'un des 18 ordres, et l'équipe en réalisait 122). (Grille de 5 × 4 depuis le 30 nov. 2026 ; en 6 × 5, la prod comptait 8 ordres par joueur et 71 actions.)

### La démo

Elle sert uniquement à prendre l'interface en main : ni chrono, ni pénalité, ni ordre qui expire. Elle utilise ses propres commandes, très simples.

1. **Libre, 60 s.** « Touchez à tout ! » Chacun manipule son panneau, sans aucun ordre.
2. **Guidée.** Chacun lit 3 ordres d'une action : un pour lui, un pour chaque coéquipier. Chacun exécute une action de chaque famille : appuyer, basculer, régler (un nombre ou un choix).
3. **Premier lancement.** Un joueur reçoit « Faut initialiser le projet ! » et un autre a le bouton rouge. Quand il appuie, un compte à rebours de 3 s part, puis le chrono démarre avec l'étape 1.

La démo vise 3 min au maximum. L'arbitre peut la raccourcir en passant au lancement, ou la recommencer.

### Le bouton de lancement

- **Une vraie commande de la grille :** un gros bouton rouge (le champignon, composant 02), à une place tirée au sort, présent dès le début de l'étape. Il s'ajoute aux commandes du panneau de son porteur : il ne compte ni parmi elles, ni dans la variété des gestes (décision du 30 nov. 2026, soir). D'autres gros boutons, comme `DEPLOY` ou `SHIP IT`, peuvent semer le doute.
- **Le moment :** quand tous les ordres de l'étape sont réussis, un joueur reçoit l'ordre de lancement, sans limite de temps (décision du 30 nov. 2026 ; 15 s avant). Un **autre** joueur a le bouton.
- **Lancé trop tôt :** un appui avant cet ordre affiche « Pipeline cassé » et coûte 10 s. L'étape continue.
- ~~**Lancé trop tard :** après 15 s, l'équipe prend 10 s de pénalité et l'ordre recommence.~~ Retiré le 30 nov. 2026 : l'ordre de lancement n'a plus de limite (`timings.launchOrderMs` à null).

Les places A, B et C sont tirées au sort à chaque partie : le serveur tire, avec la graine, quelle place tient chaque lettre du tableau (décidé le 28 nov. 2026). Sur les six étapes, chacun possède le bouton deux fois et annonce le lancement deux fois. Chaque duo annonceur et porteur apparaît une seule fois.

| Étape | Annonce le lancement | A le bouton |
| --- | --- | --- |
| 1. Cahier des charges | A | B |
| 2. Développement | B | C |
| 3. Build | C | A |
| 4. Tests | C | B |
| 5. Préprod | A | C |
| 6. Prod | B | A |

Pour la démo, les deux rôles sont tirés au sort, hors de cette rotation.

### Déroulé à un poste

1. **Installation (environ 2 min).** L'arbitre saisit le nom de l'équipe. Chacun s'assoit, entre son prénom et clique sur « Prêt ».
2. **Démo (3 min au maximum).** L'arbitre l'ouvre, et l'équipe la termine avec « Initialiser le projet ».
3. **Les six étapes.** Entre deux étapes, un écran « Nouveau panneau » dure 5 s, chrono arrêté.
4. **Résultat.** L'écran affiche « Site en ligne » ou « Déploiement annulé », le temps, les pénalités et quelques statistiques.
5. **Remise à zéro (environ 1 min).** L'arbitre valide le résultat, et le poste est prêt pour l'équipe suivante. Après un abandon (CL-36), l'accueil garde l'équipe et les prénoms pour qu'elle rejoue ; si elle s'en va, l'arbitre clique sur « Nouvelle équipe », qui les efface (décision du 29 nov. 2026).

Il faut prévoir des créneaux d'environ **20 min**, soit 3 équipes par heure et par poste. C'est une estimation à confirmer avec la première partie chronométrée.

## 3. Les panneaux

Le panneau change à chaque étape et grandit de 9 à 18 commandes par joueur, toujours sur les 20 cases d'une grille de 5 × 4. Les premières étapes ont beaucoup de commandes jamais demandées. En prod, il n'y en a plus aucune : les 54 commandes de l'équipe servent toutes.

*(schéma dans la version en ligne de ce document)*

**Grille fixe** (décision du 28 nov. 2026, soir ; remplace les grilles de 4 × 3 à 6 × 5). Toutes les étapes, démo comprise, se jouent sur une grille de 5 × 4 (**décision du 30 nov. 2026**, qui remplace le 6 × 5 : des cases de 256 × 129 px au lieu de 211 × 100 en 1366 × 768, des composants environ 25 % plus grands et des libellés plus lisibles ; la prod passe de 24 à 18 commandes par joueur et la partie de 146 à 128 actions, lancements compris). Chaque commande prend 1 case, quelle que soit l'emprise de son composant au catalogue : tous les modules ont la même taille à toutes les étapes. Les cases sans commande sont des plaques vides. Chaque étape tire un nouveau panneau, avec le nombre de commandes du tableau ci-dessous (7 en démo depuis le 30 nov. 2026, puis 9, 11, 12, 14, 15 et 18 par joueur). Un composant haut ou 2 × 2 au catalogue est dessiné plus petit sur sa case : s'il se révèle injouable à l'essai, on retire ses entrées du catalogue.

**Composition par geste** (décision du 30 nov. 2026, après la première partie ; remplace la composition par emprise et par logique du 28 nov. 2026). Les panneaux avaient trop de boutons à presser. Chaque composant a désormais un geste (tableau ci-dessous, clé `gesture` de `config/catalogue.json`), et **un même geste n'apparaît qu'une fois sur un panneau**, deux fois au plus en prod. Le bouton de lancement ne compte pas : il s'ajoute chez son porteur, hors composition et hors variété (décision du 30 nov. 2026, soir). La composition fixe le nombre de commandes de chaque geste pour l'équipe. Le tirage les répartit entre les trois panneaux, avec autant de commandes sur chacun : un geste compté 3 est sur les trois panneaux, un geste compté 2 sur deux d'entre eux. Le composant de chaque commande est tiré parmi ceux de son geste.

| Étape | Grille | Commandes par joueur, hors lancement | Plaques vides (chez le porteur) | Pour l'équipe, hors lancement | Commandes demandées au plus, lancement compris | Paires pièges | Même geste par panneau, au plus |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Démo | 5 × 4 | 7 | 13 (12 chez le porteur) | 21 | 10 sur 22 | 0 | 1 |
| 1. Cahier des charges | 5 × 4 | 9 | 11 (10) | 27 | 10 sur 28 | 0 | 1 |
| 2. Développement | 5 × 4 | 11 | 9 (8) | 33 | 13 sur 34 | 0 | 1 |
| 3. Build | 5 × 4 | 12 | 8 (7) | 36 | 13 sur 37 | 2 | 1 |
| 4. Tests | 5 × 4 | 14 | 6 (5) | 42 | 19 sur 43 | 3 | 1 |
| 5. Préprod | 5 × 4 | 15 | 5 (4) | 45 | 19 sur 46 | 4 | 1 |
| 6. Prod | 5 × 4 | 18 | 2 (1) | 54 | **55 sur 55** | 5 | 2 |

Les gestes, et le nombre de commandes de chacun **pour l'équipe** (trois panneaux), sans le bouton de lancement :

| Geste | Composants | Démo | Cahier | Dév. | Build | Tests | Préprod | Prod |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| appuyer | 01 poussoir, 02 champignon, 03 sous capot | 3 | 3 | 3 | 3 | 3 | 3 | 4 |
| maintenir | 04 bouton à maintenir | — | 3 | 3 | 3 | 3 | 3 | 3 |
| marteler | 05 pompe | — | 3 | — | 3 | — | — | 3 |
| basculer | 06 tige, 07 bascule, 24 micro-interrupteurs | 3 | 3 | 3 | 3 | 3 | 3 | 3 |
| cocher | 09 case | 3 | 3 | — | 3 | 3 | 3 | 3 |
| tourner | 10 clé, 12 potentiomètre, 13 sélecteur, 14 manivelle, 15 vanne, 36 dynamo | 3 | 3 | 3 | 3 | 3 | 3 | 6 |
| glisser | 08 levier à crans, 18 curseur, 20 mixage | 2 | 3 | 3 | 3 | 3 | 3 | 4 |
| compter | 19 compteur | 3 | 3 | — | 3 | — | 3 | 3 |
| taper un code | 16 molettes, 17 cadran, 21 pavé, 26 pads | — | — | 3 | — | 3 | 3 | 3 |
| écrire | 22 terminal | — | — | 3 | — | 3 | — | 3 |
| allumer | 25 diodes, 27 matrice | 1 | — | 3 | — | 3 | 3 | 3 |
| viser | 11 radar | — | — | 3 | — | 3 | 3 | 3 |
| arrêter au bon moment | 23 aiguille | — | — | 3 | — | 3 | 3 | 3 |
| tracer | 32 schéma | — | — | 3 | — | 3 | 3 | 3 |
| diriger | 31 joystick | 3 | 3 | — | 3 | 2 | — | 3 |
| brancher | 28 câble | — | — | — | 2 | — | 2 | — |
| couper | 29 fils | — | — | — | 2 | — | 2 | — |
| insérer | 30 disquette | — | — | — | 2 | — | 2 | — |
| badger | 33 badge | — | — | — | — | 2 | — | 2 |
| relier | 34 câbles à relier | — | — | — | 3 | — | 3 | — |
| enchaîner (dans l'ordre) | 35 collecteurs | — | — | — | — | 2 | — | 2 |
| **Pour l'équipe** | | **21** | **27** | **33** | **36** | **42** | **45** | **54** |

Comment ces nombres ont été choisis : un libellé ne revenant pas dans deux étapes qui se suivent, deux étapes voisines ne demandent jamais plus d'un geste que le catalogue n'a de libellés (`CatalogueTest`). Les gestes qui n'ont que 2 libellés (câble, fils, disquette, badge, collecteurs) vont sur deux panneaux, une étape sur deux. En prod, 4 « appuyer » laissent la place à deux paires pièges de boutons, pour tenir les 5 paires pièges de l'étape. Le développement, où tout passe par la parole, reçoit les gestes à dicter (taper un code, écrire). La démo tire dans sa propre liste, qui n'a que 7 gestes : elle passe de 9 à 7 commandes par joueur. Les écrans 37 et 38 (geste « lire ») ne sont pas dans la composition de la première version : le lot des incidents les placera.

La prod s'arrête à 18 commandes par joueur pour que tout puisse servir sans rendre la partie interminable : ses 20 cases reçoivent 18 commandes, le bouton « Livrer le site » chez son porteur et des plaques vides, soit 54 actions et un lancement pour l'équipe. Le nombre de commandes par joueur doit rester un multiple de 3, pour que chacun lise des ordres de 3 actions en nombre égal.

**Aucun libellé n'apparaît deux fois dans une étape, ni dans deux étapes qui se suivent.** Il peut revenir plus tard. Une paire piège réunit deux libellés proches, comme `git push` et `git pull`. Les deux sont toujours présents ensemble, sur un même panneau ou sur deux.

### L'écran d'un joueur

| Zone | Contenu | Hauteur dans la maquette |
| --- | --- | --- |
| Bandeau | Étape, progression du déploiement, chrono | 56 px |
| Ordre | L'ordre à annoncer et son compte à rebours | 128 px |
| Panneau | La grille de modules, sans défilement | Le reste, soit 584 px |

- **Écran de référence : 1366 × 768**, navigateur en plein écran, zoom à 100 %. Sur cette taille, une case de la grille 5 × 4 fait environ 256 × 129 px. Aucune taille n'est imposée : la grille s'adapte à la fenêtre, et l'écran ne vérifie rien (décision du 28 nov. 2026, qui retire la vérification au lancement et CL-25). Sous 1366 × 768, certains gestes deviennent petits.
- **Libellés :** 22 caractères au maximum. Ils sont gravés sur la plaque par la bibliothèque de composants (`MpEngraving`) : une ligne, en capitales, à la plus grande taille qui tient. En 5 × 4 sur 1366 × 768, un libellé de 22 caractères sort à environ 12 px (10 px en 6 × 5) (décision du 28 nov. 2026, qui remplace « 2 lignes, texte d'au moins 14 px »).
- **Police :** une police à chasse fixe pour les ordres et les valeurs, qui distingue bien `0`, `O`, `1`, `l` et `I`. Les noms gravés des plaques suivent la gravure de la bibliothèque (Barlow Condensed).
- **Place du poste :** elle vient de l'adresse, `/jouer?place=A` ; chaque PC garde la sienne en marque-page, et le PC de secours ouvre la même (décision du 28 nov. 2026).
- **Couleurs :** elles sont décoratives et ne portent jamais seules une information. Aucun ordre ne désigne un module par sa couleur ou sa position. Les fils à couper (29) sont désignés par leur numéro imprimé, avec la couleur en plus. Les diodes (25) n'ont que deux états, allumée et éteinte. Seul le geste des câbles à relier (34) se joue aux couleurs, et l'ordre n'en nomme aucune (CL-33).
- **État visible :** chaque module affiche sa valeur en texte, par exemple « Activé » ou « 3 ».
- **Matériel identique :** une souris par joueur, et si possible les mêmes écrans à tous les postes.

**Maquette de la démo :** [les écrans, l'arbitre et les 8 apparences](https://claude.ai/artifact/81FN8kQxjXNAhp5qk7nx3Z). Le premier écran se joue en mode Play. Les coéquipiers y sont simulés, et la partie libre y passe à la suite après 8 manipulations, sans attendre les 60 s.

Elle a été dessinée pour l'ancienne grille de démo en 4 × 3 (cases d'environ 317 × 171 px) et les 8 anciennes apparences : elle ne sert plus que de référence pour l'ambiance. Le jeu se joue sur la grille fixe de 5 × 4, avec les composants de `SPEC_COMPOSANTS.md`, à essayer dans `/bac-a-sable`.

### Équité entre les équipes

- **Fixe pour tout le monde :** la composition ci-dessus et le **scénario des ordres**. Le scénario dit qui lit, combien d'actions et qui les exécute.
- **Tiré au sort à chaque partie :** les libellés, leur place, les modules visés et les valeurs demandées, le composant de chaque geste, et les panneaux qui reçoivent un geste que l'équipe n'a que deux fois. Observer une autre équipe sert donc peu.
- **Rejouable :** le serveur enregistre la graine du tirage avec le résultat. Elle permet de recréer les panneaux en cas de contestation.

## 4. Les ordres et les règles

Chaque joueur a **un seul ordre à lire à la fois**, donc l'équipe en a jusqu'à trois en cours. L'écran ne dit jamais qui possède la commande. Le lecteur l'annonce, la cherche aussi chez lui, et celui qui l'a agit.

Un ordre s'affiche avec une exclamation et des actions à l'infinitif :

> Les gars ! Faut activer le pare-feu !

En prod, les trois actions sont numérotées et doivent être faites dans cet ordre.

| Logique | Phrase générée |
| --- | --- |
| Appuyer | « Lancer git pull », « Appuyer sur le CSS qui tient » |
| Basculer | « Activer / Désactiver … », « Monter / Baisser … », « Cocher / Décocher … » |
| Choisir | « Mettre le port de l'API sur 8080 » |

### Répartition des actions

Chaque joueur reçoit exactement la même répartition. Voici les actions lues par **un** joueur.

| Étape | Sur son propre panneau | Chez le 1er coéquipier | Chez le 2e coéquipier | Total |
| --- | --- | --- | --- | --- |
| 1. Cahier des charges | 1 | 1 | 1 | 3 |
| 2. Développement | 0 | 2 | 2 | 4 |
| 3. Build | 2 | 1 | 1 | 4 |
| 4. Tests | 2 | 2 | 2 | 6 |
| 5. Préprod | 2 | 2 | 2 | 6 |
| 6. Prod | 6 | 6 | 6 | 18 |
| **Total** | **13** | **14** | **14** | **41** |

Les six lancements s'ajoutent à ce tableau, « Livrer le site » compris (décision du 30 nov. 2026, soir ; avant, il faisait partie des 18 actions de la prod).

**Scénario des ordres** (décidé le 28 nov. 2026), le même pour toutes les équipes. Les actions d'un lecteur sont distribuées en tourniquet (soi, 1er coéquipier, 2e coéquipier, soi…, en sautant celui qui n'en a plus), puis coupées en ordres dans cet ordre. Le 1er coéquipier est la place suivante : A → B → C → A. ~~En prod, le dernier ordre de l'annonceur perd son action chez le porteur du bouton : cette action est « Livrer le site », lue après tous les ordres.~~ Retiré le 30 nov. 2026 (soir) : le lancement n'est jamais une action des ordres.

| Étape | Ordres d'un lecteur, dans l'ordre |
| --- | --- |
| Démo, cahier des charges | [soi] [1er] [2e] |
| Développement | [1er] [2e] [1er] [2e] |
| Build | [soi, 1er] [2e, soi] |
| Tests | [soi, 1er] [2e, soi] [1er, 2e] |
| Préprod | [soi, 1er, 2e] × 2 |
| Prod | [soi, 1er, 2e] × 6 |

En développement, tout passe par la parole. Dans les autres étapes arrive le « ah non, c'est moi qui l'ai ! ». En prod, un même ordre vise toujours au moins deux joueurs différents.

### Vie d'un ordre

*(schéma dans la version en ligne de ce document)*

1. **Création.** Le serveur prend la forme suivante dans le scénario du lecteur. Il choisit des modules libres, avec un but différent de leur valeur du moment.
2. **Réservation.** Un module n'appartient qu'à un seul ordre en cours.
3. **Exécution.** Chaque action réussie se coche chez le lecteur. Celui qui agit voit un flash vert : un halo vert de 2 s autour de la plaque, et son voyant qui passe au vert et le reste jusqu'au panneau suivant (décision du 28 nov. 2026). Une erreur allume le voyant en rouge 3 s ; il revient ensuite au vert si le module était déjà validé, sinon il s'éteint. Une action cochée reste acquise.
   **Attente du verdict** (décision du 30 nov. 2026) : pour qu'une réussite soit voulue et pas trouvée en tâtonnant, celui qui agit ne voit pas tout de suite le résultat. Pendant son geste, puis 1,5 s après (`timings.verdictMs`), le voyant de la plaque qu'il manipule est orange, et son écran ne montre rien qui trahirait le résultat : ni vert, ni rouge, ni halo, ni coche de ses ordres, ni déploiement, ni pénalité, ni bulle. Tout s'affiche ensuite d'un coup ; le rouge reste quand même 3 s. Ses coéquipiers voient tout tout de suite : le lecteur peut dire « c'est bon ». Le serveur, lui, juge l'action dès qu'elle arrive.
4. **Réussite.** Toutes les actions sont faites. La barre de l'étape avance et le lecteur reçoit l'ordre suivant 1 s plus tard.
5. **Expiration.** Sans objet depuis le 30 nov. 2026 : aucun ordre n'a plus de limite de temps (§ 2). Ce qui suit ne vaut que si `orderMs` reprend une valeur. Le temps est écoulé. L'équipe prend 5 s de pénalité et le lecteur reçoit un ordre de même forme avec d'autres commandes. La répartition reste donc exacte. Le voyant vert des actions déjà cochées de cet ordre s'éteint, puisqu'elles ne comptent plus (décision du 29 nov. 2026, lot L6).

Un joueur qui a fini ses ordres de l'étape voit « Reste à l'écoute ». Il peut encore avoir des actions à exécuter.

### La prod : tout sert

- **Aucun leurre :** chaque commande des trois panneaux doit être réussie dans un ordre, une seule fois. Le bouton « Livrer le site » vient en plus, après tous les ordres.
- **Réserve :** le serveur garde, pour chaque panneau, les commandes qu'il reste à demander. Un nouvel ordre les pioche là.
- **Ordre expiré** (sans objet depuis le 30 nov. 2026, aucun ordre n'expire) **:** ses commandes retournent dans la réserve, même celles déjà cochées. L'ordre de remplacement garde la même forme. En fin d'étape, il peut redemander les mêmes commandes, avec un but adapté à leur valeur du moment.
- **Commandes servies marquées :** le voyant vert d'une commande validée reste allumé jusqu'à la fin de l'étape, prod comprise (décision du 28 nov. 2026, qui remplace « Pas de marquage »). En retoucher une est une erreur.
- **Commande épuisée :** si une commande de la réserve n'a plus aucun but possible (tous les fils 29 coupés, tous les câbles 34 reliés, par erreur), le serveur la remet à sa valeur de départ au moment de la demander. La forme de l'ordre et le total restent exacts (décision du 29 nov. 2026, lot L6).

### Erreurs

- **Action demandée par aucun ordre :** erreur, 2 s de pénalité. La valeur change quand même.
- **Droit de corriger :** remettre un module sur sa valeur d'avant dans les 3 s ne coûte rien de plus.
- **Action trop tôt en prod :** c'est une erreur. Quand son tour arrive, un interrupteur ou un sélecteur déjà à la bonne valeur est validé tout seul. Un bouton doit être rappuyé.
- **Anti-matraquage :** 3 erreurs du même joueur en 5 s figent son panneau pendant 3 s.
- **Curseurs :** l'action part quand on relâche. Les molettes se règlent en cliquant sur la position voulue.
- **Composants à plusieurs clics : seul l'état final compte** (décision du 30 nov. 2026, après la première partie). Compteur, potentiomètre, levier à crans, vanne, curseur, manivelle, sélecteur, diodes, micro-interrupteurs, matrice et mixage (clé `settle` de `config/catalogue.json`) : leurs clics ne partent pas un par un. L'écran du joueur garde le dernier état et ne l'envoie qu'une fois la plaque laissée 1,5 s sans contact (`timings.settleMs`) ; toucher la plaque repousse l'envoi. Les étapes intermédiaires (une diode passée par la mauvaise couleur, un compteur monté d'un cran de trop, un compteur touché avant son tour en prod) ne coûtent donc jamais d'erreur : seul l'état final est jugé, comme une action ordinaire. Les diodes partent une par une, avec la dernière couleur de chacune. Agir sur une autre plaque envoie tout de suite ce qui attendait, pour garder l'ordre des actions en prod. Le voyant reste orange jusqu'au verdict (§ 4, « Attente du verdict »), qui s'affiche dès la réponse du serveur (au plus `timings.settleReplyMs` après l'envoi). Le digicode, le cadran, les molettes, les pads et le terminal gardent leur touche ✓ : ils n'envoient déjà rien avant, et une pause pendant la dictée enverrait sinon un code incomplet.

### Pénalités

| Événement | Pénalité |
| --- | --- |
| Erreur de manipulation | 2 s |
| Ordre expiré (sans objet depuis le 30 nov. 2026 : aucun ordre n'expire) | 5 s |
| Bouton de lancement pressé trop tôt (« pas à temps » : retiré le 30 nov. 2026) | 10 s |
| Incident non résolu (priorité 1) | 10 s |
| Défi vocal raté (priorité 2) | 5 s |
| Écran montré à un coéquipier, décidé par l'arbitre | 15 s |

On a le droit de tout dire. Il est interdit de regarder ou de photographier l'écran d'un autre, et de toucher à son matériel. Placez les joueurs en triangle, écrans tournés vers l'extérieur : ils se voient et s'entendent, mais ne voient pas les panneaux des autres.

### Score et classement

- **Temps final** = chrono des six étapes + pénalités. La démo ne compte pas.
- **Limite :** à 12:00 au chrono, hors pénalités, la partie s'arrête sur « Déploiement annulé ».
- **Site livré :** ces équipes sont classées par temps final. À égalité, on compte le moins d'erreurs, puis le moins d'ordres expirés (toujours 0 depuis le 30 nov. 2026, sauf si `orderMs` reprend une valeur).
- **Site non livré :** ces équipes passent après. On compte d'abord les actions des ordres réussis et les lancements (sur 129 depuis le 30 nov. 2026, soir), puis le moins d'erreurs.

## 5. Cas limites

Le serveur tranche toujours, et il traite les messages dans leur ordre d'arrivée. Les cas de jeu et techniques doivent être couverts par des tests, les cas humains par la fiche de l'arbitre.

### Jeu

| N° | Situation | Décision |
| --- | --- | --- |
| CL-01 | Une action arrive au moment où l'ordre expire | Sans objet depuis le 30 nov. 2026 (aucun ordre n'expire), testé avec des minuteries remises. Elle compte si le serveur la reçoit avant de traiter le tic d'expiration |
| CL-02 | Un ordre expire à moitié fait | Sans objet depuis le 30 nov. 2026, testé avec des minuteries remises. 5 s de pénalité. Les actions cochées ne comptent pas au classement. Les modules gardent leur valeur |
| CL-03 | Un module revient sur son ancienne valeur après une action cochée | L'action reste acquise. Le retour est une erreur, sauf correction dans les 3 s d'une autre erreur |
| CL-04 | Double clic involontaire | Les répétitions sur le même module sont ignorées pendant 300 ms, sur tous les modules, bascules et compteurs compris (décision du 29 nov. 2026, lot L6). Depuis le 30 nov. 2026, les composants à plusieurs clics n'envoient que leur état final (§ 4, « Erreurs ») : leurs clics rapides ne sont plus perdus |
| CL-05 | Une molette est réglée sur sa valeur du moment, ou un curseur relâché sans changement | Rien ne se passe : ni action, ni erreur |
| CL-06 | Une action arrive pendant le gel anti-matraquage | Elle est ignorée, et la valeur ne change pas |
| CL-07 | Pas assez de modules libres pour créer un ordre | Ne doit pas arriver : avant la prod, au plus 9 modules sont réservés. En prod, la réserve contient exactement ce qu'il reste à demander. Des tests le vérifient |
| CL-08 | Des actions arrivent après le lancement, avant l'étape suivante | Elles sont ignorées |
| CL-09 | La limite de 12:00 est atteinte pendant un ordre | La partie s'arrête. Seuls les ordres réussis et les lancements faits comptent |
| CL-10 | « Livrer le site » est pressé exactement à 12:00 | Le site est livré si le serveur reçoit l'appui avant le tic de fin |
| CL-11 | Deux joueurs agissent au même instant | Les actions sont traitées l'une après l'autre. Aucune n'est perdue |
| CL-12 | Le bouton de lancement est pressé avant son ordre | 10 s de pénalité, puis les nouveaux appuis sur ce bouton sont ignorés 3 s. Aucun ordre n'est perdu. Cela ne compte pas pour l'anti-matraquage |
| CL-13 | L'appui arrive juste avant la réussite du dernier ordre | Il est trop tôt : l'ordre d'arrivée au serveur tranche |
| CL-14 | L'ordre de lancement expire | Sans objet depuis le 30 nov. 2026 (le lancement n'a plus de limite), testé avec des minuteries remises. 10 s de pénalité, et le même ordre repart avec 15 s. Il ne compte pas parmi les ordres expirés du classement (décision du 29 nov. 2026, lot L6) |
| CL-15 | Le bouton de la démo est pressé avant son ordre | Le message « Pas encore ! » s'affiche, sans pénalité |

### Technique

| N° | Situation | Décision |
| --- | --- | --- |
| CL-20 | Un joueur rafraîchit la page | Il retrouve sa place et son panneau grâce à un jeton conservé dans l'onglet |
| CL-21 | Un poste se déconnecte plus de 2 s | La partie se met en pause. L'arbitre la reprend avec un compte à rebours de 3 s |
| CL-22 | Un PC joueur tombe en panne | On ouvre la même place sur le PC de secours, et l'arbitre l'accepte depuis sa page : c'est le même mécanisme que CL-24 (décision du 29 nov. 2026, lot L7, qui remplace « avec un code donné par l'arbitre ») |
| CL-23 | Le serveur s'arrête | La partie en cours est rejouée. Les résultats déjà validés restent dans un fichier |
| CL-24 | Deux onglets prennent la même place | Le dernier connecté remplace l'autre, après validation de l'arbitre en cours de partie |
| CL-25 | La fenêtre est réduite en cours de partie | Rien : l'écran s'adapte à la fenêtre et le chrono continue. Retiré le 28 nov. 2026 (aucune taille d'écran imposée) |
| CL-26 | Quelqu'un envoie un message fabriqué | Le serveur le rejette : place, module, valeur et moment sont vérifiés |
| CL-27 | Raccourcis, menu du clic droit, sélection de texte | Menu et sélection sont désactivés sur le panneau. Les raccourcis du système restent sous la surveillance de l'arbitre |

### Humain

| N° | Situation | Décision |
| --- | --- | --- |
| CL-30 | Une équipe n'a que 2 joueurs | Elle joue avec un volontaire, hors classement. Le mode à 2 n'est pas prévu |
| CL-31 | Un joueur rejoue avec une autre équipe | Seul le premier passage compte pour le classement |
| CL-32 | Un volontaire a déjà joué | Son équipe est hors classement |
| CL-33 | Un joueur a du mal à distinguer les couleurs | Aucun ordre ne dépend des couleurs. Exception admise le 28 nov. 2026 : le geste des câbles à relier (34) se joue aux couleurs |
| CL-34 | Un joueur ne peut pas parler fort ou entendre dans le bruit | L'équipe peut jouer au calme, avec les défis vocaux désactivés. L'arbitre le note au classement |
| CL-35 | Contestation du résultat | L'arbitre consulte le journal de la partie. Sa décision est finale |
| CL-36 | Panne du jeu qui gêne l'équipe | L'arbitre annule la partie, et l'équipe la rejoue avec un nouveau tirage |

> **⚠ Section dépassée (28 nov. 2026).** Écrite avant le tri des composants, pour un système à 3 logiques (`press`, `toggle`, `choose`) et 8 apparences. Le jeu retenu a 38 composants pour 12 logiques serveur — voir `SPEC_COMPOSANTS.md` pour le contrat à jour (props, événements, catalogue des composants) et `SPEC_LOTS.md` pour ce qui reste à construire. Gardée ici pour l'historique du principe (logique Java pure ↔ composant Vue muet, contrat `ModuleDefinition`) : le principe reste valable, seul le détail des logiques change.

## 6. Les modules : contrat Java et Vue *(ancienne version — voir la note ci-dessus)*

Un module se compose d'une **logique en Java**, sur le serveur, et d'une ou plusieurs **apparences en Vue**, dans l'application Nuxt. Le serveur décide de tout. Les écrans affichent une valeur et envoient ce que fait le joueur. Entre les deux, il n'y a que des messages JSON.

```text
backend/src/main/java/.../modules/
  ModuleDefinition.java     le contrat
  ModuleRegistry.java       registre des logiques
  PressModule.java
  ToggleModule.java
  ChooseModule.java

frontend/app/components/modules/
  skins.ts                  registre des apparences
  press/   PushButton.vue, BigButton.vue
  toggle/  Switch.vue, Lever.vue, Checkbox.vue
  choose/  Knob.vue, Slider.vue, Segments.vue
```

### Le contrat de la logique

```java
// C : configuration, V : valeur, I : entrée du joueur ou but d'un ordre
public interface ModuleDefinition<C, V, I> {
    String kind();
    V initialValue(C config, RandomGenerator rng);      // hasard à graine
    Optional<I> parseInput(C config, JsonObject raw);   // vide si invalide
    V apply(C config, V value, I input);
    I randomGoal(C config, V value, RandomGenerator rng);
    boolean matches(I goal, I input);
    boolean isSatisfied(V value, I goal);
    String describe(C config, I goal);                  // "Activer le pare-feu"
}
```

| Logique | Valeur | Entrée et but | `isSatisfied` | Apparences |
| --- | --- | --- | --- | --- |
| `press` | Aucune (`null`) | `{ type: 'press' }` | Toujours faux | `button`, `big` |
| `toggle` | Vrai ou faux | `{ type: 'set', value: true }` | La valeur est celle du but | `switch`, `lever`, `checkbox` |
| `choose` | Une des valeurs de la liste | `{ type: 'set', value: '8080' }` | La valeur est celle du but | `knob`, `slider`, `segments` |

`randomGoal` ne propose jamais la valeur du moment. `describe` n'utilise que le libellé, l'article et les verbes du catalogue.

### Le contrat d'un composant Vue

```ts
defineProps<{ config: Config; value: Value; disabled: boolean }>();
defineEmits<{ input: [input: Input] }>();
```

- Le composant **affiche** `value` et **émet** `input`. Il ne connaît ni les ordres, ni le score, ni le réseau.
- La valeur du serveur fait foi. Un curseur peut suivre la souris pendant le glissement, puis se recale sur cette valeur.
- Il remplit la case qu'on lui donne et ne fixe pas sa propre taille.
- Sa zone cliquable est large : au moins 44 × 24 px pour chaque position ou bouton.
- La page `/bac-a-sable` affiche chaque apparence avec les libellés les plus longs, à la taille de la grille 6 × 5. Elle n'a pas besoin du serveur : la valeur y devient simplement celle que le composant envoie.

### Ajouter un module

| Ce que vous voulez ajouter | Ce qu'il faut toucher |
| --- | --- |
| Une nouvelle commande, par exemple « Serveurs café » | Une entrée dans le catalogue |
| Une nouvelle apparence | Un fichier `.vue`, une ligne dans `skins.ts`, les entrées du catalogue et la liste des apparences du serveur |
| Une nouvelle logique, par exemple « maintenir » ou « brancher un câble » | Une classe Java, un composant Vue, une ligne dans chaque registre, des entrées au catalogue, sa composition dans les étapes et des tests |

Le moteur ne contient aucun cas particulier par logique : il passe uniquement par le contrat. Une logique qui dépend de la durée demandera peut-être d'étendre ce contrat. Chaque définition passe la même série de tests : but différent de la valeur, but atteignable, entrée invalide refusée et phrase non vide.

**Le bouton de lancement est un module comme les autres :** logique `press`, apparence `big`, avec en plus `role: 'launch'`. La logique et le composant ne changent pas. C'est le moteur qui applique les règles de lancement à ce rôle.

> **⚠ Section dépassée.** Le fichier `catalogue.json` décrit ici (255 commandes, 8 apparences) correspondait à l'ancien système. Le catalogue des 38 composants actuels est `02_code/config/catalogue.json`, son format est dans `SPEC_LOTS.md`, lot L1.

## 7. Catalogue des commandes *(ancienne version — à régénérer)*

Le fichier `catalogue.json` fourni avec ces specs est prêt : **255 commandes dont 16 paires pièges, 36 commandes de démo et 7 boutons de lancement**. Un script a contrôlé l'absence de libellés en double, la limite de 22 caractères, le nombre de valeurs, les quotas des six étapes et la rotation du bouton. Il a aussi réussi 5 000 tirages simulés des commandes. Il ne simule pas les ordres d'une partie, et les textes restent à relire ensemble.

| Apparence | Logique | Commandes | Exemples |
| --- | --- | --- | --- |
| `button` | Appuyer | 63 | git blame, redémarrer le stagiaire, vider le frigo de l'asso |
| `big` | Appuyer | 27 | YOLO, SKIP TESTS, LGTM |
| `switch` | Basculer | 33 | pare-feu, chaos monkey, Wi-Fi du voisin |
| `lever` | Basculer | 22 | levier à raclette, frein à main du CI |
| `checkbox` | Basculer | 29 | CGU non lues, case "vendredi OK" |
| `knob` | Choisir | 28 | serveurs café, niveau de panique |
| `slider` | Choisir | 27 | RAM téléchargée, couverture de tests |
| `segments` | Choisir | 26 | stratégie de merge, coupable désigné |

### Format d'une entrée

```json
{
  "id": "choose-serveurs-cafe",
  "kind": "choose",
  "skin": "knob",
  "article": "les ",
  "label": "serveurs café",
  "values": ["1", "2", "3", "4", "5"]
}
```

L'identifiant est calculé à partir de la logique et du libellé, sans l'article. Un bouton porte un champ `verb`, une bascule un champ `verbs` avec ses deux verbes, et une paire piège un même champ `trapGroup`. La case affiche le libellé. L'article ne sert qu'à construire la phrase.

### Tirage des panneaux

Les six étapes sont tirées l'une après l'autre. Les commandes de l'étape précédente sont écartées à chaque fois.

1. Tirer les paires pièges de l'étape : 0, 0, 2, 3, 4 puis 5.
2. Compléter avec des commandes hors piège jusqu'à la composition de la section 3, en gardant une place de bouton pour le lancement.
3. Placer le bouton de lancement chez son porteur, puis répartir les commandes pour que chaque panneau ait sa composition. Les deux membres d'une paire peuvent tomber sur le même panneau ou sur deux.
4. Mélanger les places dans chaque grille.

La préprod et la prod, les deux plus grosses étapes consécutives, utilisent 163 commandes du catalogue sur 255. La démo pioche dans sa propre liste, rangée sous la clé `demo`. Les boutons de lancement sont sous la clé `launch`. Ajouter des commandes augmente la variété sans toucher au code, et le script de contrôle doit repasser après chaque ajout.

### Apparences : par quoi commencer

Les segments passent sur deux lignes au-delà de 4 valeurs. La première version code seulement quatre apparences : `big` (le gros bouton rouge), `button`, `switch` et `segments`. Toute apparence pas encore codée utilise celle de sa logique, avec le même catalogue. Le jeu est donc complet dès le début, puis s'embellit avec les quatre autres apparences. Un levier encore affiché en interrupteur garde ses verbes, ici « Monter » et « Baisser ». Chaque bascule affiche alors son état avec ces mots : activé, monté ou coché.

## 8. Incidents et défis vocaux

Ces deux ajouts ne commencent que lorsqu'une partie complète se joue à trois. Chacun se désactive dans la configuration, et le jeu reste complet sans eux.

### Incidents (priorité 1)

Trois incidents tombent dans le développement, les tests et la prod, après la moitié des ordres de l'étape. L'écran d'un joueur passe au rouge avec une réplique à jouer à fond. Chaque joueur en reçoit une par partie, dans un ordre tiré au sort. Toutes les équipes vivent les mêmes incidents, dans le même ordre.

Pendant un incident, les ordres sont masqués et leurs comptes à rebours s'arrêtent. Le chrono continue. Sans réussite après 20 s, l'équipe prend 10 s de pénalité et la partie reprend.

| Étape | Réplique | Rôle de chacun | Erreur |
| --- | --- | --- | --- |
| Développement | « Oh putain, la MR, tout est en conflit ! » | Chacun choisit entre deux versions. La bonne réponse du joueur 1 s'affiche chez le 2, celle du 2 chez le 3, celle du 3 chez le 1 | Une mauvaise réponse coûte 2 s et retire les trois conflits |
| Tests | « Oh putain les gars, j'ai push sur main ! » | Les trois maintiennent ensemble leur bouton « Rollback » pendant 2 s | Si l'un lâche, la jauge repart de zéro |
| Prod | « Euh… j'ai drop la base. C'était la prod. » | Celui qui parle voit le nom de la bonne sauvegarde. Un autre la choisit parmi quatre noms proches. Le troisième lance la restauration | Restaurer la mauvaise coûte 2 s et change le nom |

Un réglage **version soft** remplace « Oh putain les gars » par « Oh non les gars » et « Oh putain » par « Au secours ». Il s'applique aussi aux exclamations des ordres. Par défaut, le jeu utilise la version franche (décision du 28 nov. 2026).

Pour plus tard : « Qui a commit le .env ?! » et « Bah ça marchait sur ma machine ! », qui mélange les places des modules.

### Défis vocaux (priorité 2)

Le jeu mesure **uniquement le volume**. Les joueurs peuvent dire ce qu'ils veulent.

| Défi | Réussite | Fiabilité attendue, à tester |
| --- | --- | --- |
| Hurlez tous | Les trois micros dépassent leur seuil fort pendant 1 s, pas forcément au même instant exact | La plus sûre |
| Le chef de projet rôde | Pendant 15 s, personne ne dépasse son plafond plus de 1 s. Les ordres continuent | Sensible au bruit de la salle |
| Un fort, deux discrets | Un joueur désigné dépasse son seuil, les deux autres restent sous leur plafond | Risquée : chaque micro entend les voisins |
| Panique en cascade | Chacun monte la voix à son tour | Risquée, pour la même raison |

- **Calibrage :** chacun chuchote, parle normalement, puis fort. Ensuite, à tour de rôle, chacun parle fort et le jeu mesure ce que captent les deux autres micros.
- **Échec :** pour un défi sans les ordres, 8 s sans réussite coûtent 5 s et la partie reprend. Pour « Le chef de projet rôde », se faire repérer coûte 5 s et termine le défi.
- **Programme :** 3 défis au maximum, dans les étapes sans incident (cahier des charges, build et préprod), au même moment pour toutes les équipes.
- **Rôle tournant :** si « Un fort, deux discrets » est gardé, il occupe ces trois places, à la place des autres défis, pour que chacun tienne une fois le rôle fort.
- **Micros :** des casques ou micros-cravates près de la bouche sépareront mieux les voix, à mon avis.
- **HTTPS obligatoire :** le micro n'est accessible qu'en [contexte sécurisé](https://developer.mozilla.org/docs/Web/API/MediaDevices/getUserMedia), donc en HTTPS ou depuis `localhost`. Pour les autres PC, il faut un certificat local, par exemple créé avec `mkcert` et installé sur chaque machine, et le serveur Java configuré en HTTPS. La connexion passe alors en wss://.
- **Réglages du navigateur :** demander `echoCancellation`, `noiseSuppression` et `autoGainControl` à `false`, puis vérifier ce qui est réellement appliqué.
- **Vie privée :** le son est analysé sur le PC. Rien n'est enregistré, et seul l'état (silencieux, normal, fort) part au serveur. Les joueurs sont prévenus.

**Test avant de coder les défis :** trois PC avec leurs micros et une simple barre de volume, au calme puis dans le bruit. Si les voix se distinguent mal, on garde seulement les deux premiers défis.

## 9. Architecture et sécurité

Un serveur Java (Jakarta EE 11) détient toute la partie et envoie à chaque écran uniquement ce qu'il doit voir. Les écrans sont une application Nuxt que ce serveur distribue sur le réseau local. Tous les échanges de jeu passent par WebSocket. Rien ne dépend d'internet pendant l'événement.

*(schéma dans la version en ligne de ce document)*

- **Écrans :** Nuxt (Vue 3) et TypeScript, en application d'une seule page (`ssr: false`). `nuxt generate` produit des fichiers statiques, placés dans le WAR. Écrans et WebSocket ont ainsi la même adresse. Le serveur doit renvoyer l'application pour `/jouer`, `/arbitre`, `/classement` et `/bac-a-sable`, même après un rafraîchissement.
- **Serveur :** Java 21 conseillé (Jakarta EE 11 demande au moins Java 17), Jakarta WebSocket 2.2, JSON-B ou JSON-P, Maven et JUnit.
- **Serveur d'application :** Payara Micro 7, certifié Jakarta EE 11 Web Profile, livré en un seul jar (décision du 28 nov. 2026). Tomcat 11 gère Servlet et WebSocket, mais pas toute la plateforme.
- **Sans internet :** les polices, les sons et les images sont fournis par le serveur. La maquette charge ses polices depuis Google Fonts ; le jeu les embarque (lot L9, 29 nov. 2026).
- **Navigateur et résultats :** Chrome. Les résultats vont dans des fichiers JSON, sans base de données.

```text
contrat/      un exemple JSON de chaque message, lu par les tests des deux côtés
config/       etapes.json, catalogue.json, serveur.json
backend/      Maven, un WAR
  engine/     moteur pur : étapes, ordres, score, tirage. Ni servlet ni WebSocket
  modules/    logiques des composants (SPEC_COMPOSANTS.md § Validation)
  web/        WebSocket, horloge, fichiers de l'application
  results/    journal et résultats
frontend/
  ecrans/            Nuxt : app/pages/ (jouer, arbitre, classement, bac-a-sable), app/components/ (bandeau, ordre, panneau)
  mise-en-prod-ui/   les 38 composants, la plaque et les polices embarquées
```

### Le moteur

`StepResult step(GameState state, GameEvent event, GameConfig config)` renvoie le nouvel état et les messages à envoyer. C'est une fonction pure, en Java, sans servlet ni WebSocket. Elle n'utilise ni réseau, ni horloge, ni hasard non reproductible : le temps arrive par des événements tick toutes les 100 ms, et le tirage utilise une graine. On peut ainsi tester une partie entière avec JUnit et rejouer un journal.

### Les messages

| Sens | Message | Contenu |
| --- | --- | --- |
| Joueur vers serveur | `join`, `ready` | Poste, place, prénom, jeton |
| Joueur vers serveur | `action` | Identifiant du module sur son panneau, payload émis par le composant, numéro d'envoi. Remplace `input` (décision du 28 nov. 2026) |
| Serveur vers un joueur | `panel` | Son panneau seulement, avec configurations et valeurs |
| Serveur vers un joueur | `order` | Les phrases de son ordre, leurs coches et le temps restant. Jamais les identifiants des modules visés |
| Serveur vers un joueur | `value`, `feedback`, `stage`, `progress`, `result` | Nouvelle valeur, réussite, erreur ou gel, état de la partie |
| Serveur vers un joueur | `status`, `props` | Voyant d'une plaque, contenu affiché par un composant (`SPEC_COMPOSANTS.md` § Validation) |
| Serveur vers un joueur | `snapshot` | Tout ce qu'il doit voir, après une reconnexion |
| Serveur vers un joueur | `waiting` | L'onglet attend que l'arbitre l'accepte sur sa place (CL-22, CL-24) |
| Arbitre vers serveur | `referee`, `admit` | Code de la page arbitre, vérifié par le serveur ; accepter un onglet en attente sur une place (CL-22, CL-24) |
| Arbitre vers serveur | `setup`, `openDemo`, `skipToLaunch`, `restartDemo` | Nom de l'équipe et commandes de la démo |
| Arbitre vers serveur | `resume`, `pause`, `abort`, `penalty`, `validate` | Actions pendant et après la partie. `validate` porte « hors classement » et « au calme » (CL-30, CL-32, CL-34) ; envoyé à l'accueil, il efface l'équipe et les prénoms (« Nouvelle équipe ») |
| Serveur vers l'arbitre | `overview` | État des postes, avancement, rôles du lancement |
| Dans les deux sens | `ping`, `pong` | Battement de cœur |

### La connexion WebSocket

- **Une connexion par onglet**, ouverte pendant toute la partie. Le serveur pousse chaque changement dès qu'il arrive, sans que l'écran le demande.
- **Un seul fil par partie :** les messages et les tics passent dans la même file et sont traités un par un (CL-11). Sur un serveur Jakarta EE complet, l'horloge utilise `ManagedScheduledExecutorService`.
- **Envois en file :** le serveur n'écrit qu'un message à la fois sur chaque connexion, et un poste lent ne doit pas bloquer la partie.
- **Battement de cœur :** un `ping` par seconde. Après plus de 2 s de silence, la partie se met en pause (CL-21). Une coupure réseau n'est pas toujours signalée tout de suite par la connexion elle-même.
- **Reconnexion :** l'écran réessaie toutes les 0,5 s et renvoie son jeton. Le serveur répond par un `snapshot`.
- **Ressenti immédiat :** la commande s'enfonce dès le clic. Sa valeur ne change qu'à la réponse du serveur, attendue en quelques millisecondes sur un réseau câblé, à vérifier sur place.

### Face à un public d'informaticiens

- Les panneaux et ordres des autres ne sont **jamais envoyés** au navigateur, même cachés.
- Le serveur vérifie la place, le module, la valeur et le moment de chaque message, et il limite leur fréquence. Le score n'est calculé que chez lui.
- Chaque place est liée à un jeton. La page arbitre demande un code, que le serveur vérifie. Il n'est pas écrit dans le dépôt, qui est public (décision du 29 nov. 2026, lot L7).
- La graine du tirage ne quitte pas le serveur avant la fin de la partie.
- Les joueurs utilisent **vos PC**, en plein écran, sur un réseau réservé au jeu, sous l'œil de l'arbitre. Les outils de développement ne se bloquent pas par du code : la surveillance compte aussi.

Plusieurs postes demandent un serveur et un réseau par poste. C'est le plus simple, et une panne n'arrête qu'un poste. Le classement commun s'obtient alors en rassemblant les fichiers de résultats : la page `/classement` doit savoir en importer.

> **⚠ Section remplacée par `SPEC_LOTS.md`.** Le découpage ci-dessous datait du système à 3 logiques. `SPEC_LOTS.md` reprend le même esprit (lots courts, dépendances, « terminé quand », prompt à copier) pour le système à 38 composants.

## 10. Lots pour Claude Code *(ancienne version — voir `SPEC_LOTS.md`)*

Les lots 0 à 7 forment le jeu minimal : une partie complète à trois, avec arbitre et classement. Après le lot 0, les lots 1, 2 et 3 peuvent avancer en parallèle.

*(schéma dans la version en ligne de ce document — la section 10 est de toute façon remplacée par `SPEC_LOTS.md`, voir la note ci-dessous)*

| Lot | Contenu | Après | Priorité | Terminé quand |
| --- | --- | --- | --- | --- |
| 0. Socle et contrats | Projets Maven et Nuxt, un exemple JSON de chaque message dans `contrat/`, contrat des modules en Java, types TypeScript, format de `etapes.json` | Rien | 0 | Les deux projets compilent, et les tests Java et TypeScript lisent les mêmes exemples |
| 1. Modules et grille (Nuxt) | Apparences `big` (lanceur rouge compris), `button`, `switch` et `segments` d'après la maquette, grille, page `/bac-a-sable` | 0 | 0 | La grille 6 × 5 tient en 1366 × 768 avec les libellés les plus longs, sans défilement |
| 2. Tirage équitable (Java) | Lecture du catalogue (démo et lanceurs compris), panneaux, paires pièges, scénario des ordres, rotation du bouton | 0 | 0 | 1 000 tirages respectent les tableaux des sections 3 et 4 |
| 3. Moteur (Java) | Les 3 logiques, vie des ordres, erreurs, pénalités, étapes, démo, lancements, réserve de la prod, fin et classement | 0 | 0 | CL-01 à CL-15 sont testés, et trois robots finissent des parties avec des ordres expirés en prod sans blocage |
| 4. Serveur (Jakarta EE 11) | WebSocket, fichiers de l'application, horloge, places et jetons, filtrage, battement de cœur, pause, reprise, journal | 2, 3 | 0 | CL-20 à CL-24 et CL-26 sont testés. Un test prouve que rien d'un autre joueur ne fuite |
| 5. Écran joueur (Nuxt) | Accueil, démo, bandeau, ordre, panneau, retours, transitions, vérification de l'écran, d'après la maquette | 1, 4 | 0 | Trois onglets jouent une partie complète. CL-25 et CL-27 sont couverts |
| 6. Arbitre et classement | Pages `/arbitre` et `/classement`, validation, export et import des résultats | 4 | 0 | Un résultat validé survit au redémarrage du serveur |
| 7. Intégration | Une seule commande pour construire le WAR avec l'application, lancement, réseau, essai sur les vrais PC, fiche arbitre | 5, 6 | 0 | Trois parties de suite sans intervention technique |
| 8. Incidents | Les 3 incidents de la section 8 et la version soft | 7 | 1 | Chaque incident se réussit, s'échoue et se désactive |
| 9. Apparences et habillage | `lever`, `checkbox`, `knob`, `slider`, une par une. Puis animations et sons | 1 | 1 | Chaque apparence passe le bac à sable |
| 10. Défis vocaux | HTTPS et wss en local, calibrage, « Hurlez tous » et « Le chef de projet rôde » | 7 et test des micros | 2 | Le jeu marche avec et sans micro |

**S'il manque du temps**, on retire dans cet ordre : les défis vocaux, les apparences et l'habillage, puis les incidents un par un, en commençant par la base.

### Prompt à copier pour chaque lot

```text
Tu réalises le lot [N° et nom] du jeu « Mise en prod un vendredi ».
Lis d'abord SPECS.md en entier, puis les sections liées à ce lot.
Périmètre : uniquement ce lot. Les lots dont il dépend sont déjà dans le dépôt.
Contraintes :
- serveur : Java 21, Jakarta EE 11, Maven ; engine/ et modules/ n'importent ni servlet ni WebSocket ;
- exception : le type JsonObject (JSON-P) est permis dans le contrat des modules ;
- écrans : Nuxt avec ssr: false, TypeScript strict ;
- aucune ressource chargée depuis internet ;
- les messages suivent les exemples de contrat/ ;
- ne change pas les contrats du lot 0 sans me le signaler et expliquer pourquoi ;
- les réglages viennent de config/, pas du code.
Terminé quand : [critère du tableau], et les tests et la compilation passent.
Si les specs sont ambiguës ou se contredisent, dis-le avant de coder.
À la fin, indique ce qui est fait, ce qui ne l'est pas et comment le vérifier.
```

Donnez à Claude Code le fichier `catalogue.json` avec `SPECS.md` dès le lot 0. Quand des lots avancent en parallèle, utilisez une branche par lot.

## 11. Planning, tests et risques

L'objectif est une première partie à trois dimanche soir, puis un gel du code mercredi 2 décembre à 18 h. Ce planning est une proposition : il dépend du temps que vous avez vraiment, et je ne peux pas le garantir.

| Jour | Objectif |
| --- | --- |
| Sam. 28 nov. | Test sur papier, lot 0, début des lots 1, 2 et 3. Test des micros si vous voulez la voix |
| Dim. 29 nov. | Lots 1 à 5 : première partie jouable à trois. La chronométrer |
| Lun. 30 nov. | Lot 6, réglage de la durée avec une équipe qui découvre le jeu |
| Mar. 1er déc. | Lot 7 sur les vrais PC. Décision pour les incidents : on continue seulement si le jeu minimal est stable |
| Mer. 2 déc. | Incidents et apparences si possible. Gel du code à 18 h |
| Jeu. 3 déc. | Installation, partie à blanc sur chaque poste |

### Matériel par poste

- [ ] 3 PC portables avec un écran d'au moins 1366 × 768, et leurs chargeurs
- [ ] 3 souris filaires identiques
- [ ] 1 PC pour le serveur et la page arbitre
- [ ] 1 routeur ou switch et des câbles Ethernet, de préférence au Wi-Fi
- [ ] Multiprises
- [ ] 1 PC de secours pour l'ensemble des postes

### Ce qu'il faut mesurer en test

| Mesure | Repère de départ | Si ce n'est pas le cas |
| --- | --- | --- |
| Durée de la démo | 3 min au maximum | Réduire la partie libre |
| Durée des six étapes | 6 à 10 min | Réduire d'abord la prod, grille et quotas ensemble |
| Durée de la prod seule | Pas de moment où l'équipe se lasse | Réduire encore la prod (15 commandes par joueur, 5 ordres) en gardant la règle « tout sert », avec des quotas recalculés |
| Ordres expirés en prod pour une équipe débutante | Sans objet depuis le 30 nov. 2026 (aucun ordre n'expire) | — |
| Équipes débutantes qui livrent le site | La grande majorité | Réduire la prod ou relever la limite de 12 min |
| Lisibilité en 5 × 4 | Personne ne se plaint de la taille du texte | Passer en 4 × 4 (prod à 15 commandes par joueur) |
| Ressenti de chacun | Les trois disent avoir parlé et agi | Chercher ce qui a mis un joueur de côté |

### Risques

| Risque | Parade |
| --- | --- |
| 30 modules sont trop difficiles à lire ou à fouiller | La taille des grilles est dans la configuration. Essayer les composants dans `/bac-a-sable` sur le plus petit PC, et retirer du catalogue ceux qui sont injouables sur 1 case (§ 3, grille fixe) |
| Deux projets et deux langages à faire communiquer en quelques jours | Écrire les exemples de messages au lot 0. Faire passer un premier message de bout en bout très tôt |
| Le bruit des autres postes empêche de s'entendre | Espacer les postes. En faire l'essai sur place |
| Les défis vocaux se déclenchent mal | Ils sont désactivés par défaut et viennent en dernier |
| Manque de PC | Un seul poste suffit pour jouer. Annoncer des créneaux |
| Une équipe mémorise les commandes d'une autre | Les panneaux changent à chaque partie |

**Le risque principal est la durée.** La partie compte maintenant 123 actions, dont 54 en prod (140, dont 71, en 6 × 5). Personne ne les a encore jouées, donc il faut chronométrer dès la première version jouable.

### À décider ensemble

- [ ] Nombre d'équipes attendu, nombre de postes et créneaux
- [ ] Salle ou coin au calme
- [x] Version franche ou version soft des répliques : franche par défaut (28 nov.)
- [ ] Relecture du catalogue : retirer ce qui ne vous fait pas rire
- [ ] Lots et règle du top 3 à annoncer aux participants
