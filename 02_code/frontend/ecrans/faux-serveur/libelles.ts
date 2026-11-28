/**
 * Commandes factices du faux serveur : un libellé (22 caractères au plus), son article pour
 * construire la phrase, et parfois un verbe. Ce n'est pas le catalogue du jeu (lot L1).
 */
export interface Commande { article: string; label: string; verbe?: string }

const c = (article: string, label: string, verbe?: string): Commande => ({ article, label, verbe })

/** une réserve de libellés par sorte de commande */
export const RESERVES: Record<string, readonly Commande[]> = {
  bouton: [
    c('', 'git pull', 'lancer'), c('', 'git blame', 'lancer'), c('le ', 'stagiaire', 'redémarrer'),
    c('le ', 'cache du CDN', 'vider'), c('les ', 'logs de debug', 'purger'), c('la ', 'CI du vendredi', 'relancer'),
    c('le ', 'CSS qui tient', 'appuyer sur'), c('le ', 'frigo de l\'asso', 'vider'), c('le ', 'linter', 'relancer'),
    c('la ', 'machine à café', 'redémarrer'), c('les ', 'tickets Jira', 'fermer'), c('le ', 'serveur de mails', 'relancer'),
    c('', 'npm install', 'lancer'), c('les ', 'node_modules', 'supprimer'), c('le ', 'bouton magique', 'appuyer sur'),
  ],
  maintien: [c('le ', 'rollback', 'maintenir'), c('la ', 'touche Entrée', 'maintenir'), c('le ', 'bouton d\'urgence', 'maintenir'), c('la ', 'mise à jour', 'maintenir')],
  rafale: [c('la ', 'compilation', 'pomper'), c('la ', 'pression du PO', 'pomper'), c('le ', 'ventilateur', 'pomper'), c('les ', 'requêtes', 'pomper')],
  bascule: [
    c('le ', 'pare-feu'), c('le ', 'mode sombre'), c('le ', 'chaos monkey'), c('le ', 'Wi-Fi du voisin'), c('les ', 'cookies tiers'),
    c('le ', 'mode debug'), c('le ', 'cache Redis'), c('les ', 'tests flaky'), c('le ', 'mode avion'), c('la ', 'clim du rack'),
    c('le ', 'HTTPS'), c('les ', 'notifications'), c('le ', 'proxy du lycée'), c('le ', 'mode turbo'),
  ],
  case: [c('les ', 'CGU non lues'), c('la ', 'case vendredi OK'), c('la ', 'relecture du code'), c('le ', 'RGPD'), c('l\'', 'option YOLO'), c('la ', 'newsletter')],
  cle: [c('l\'', 'accès root'), c('la ', 'branche main'), c('la ', 'salle serveur'), c('le ', 'coffre des clés'), c('la ', 'prod')],
  nombre: [
    c('le ', 'niveau de panique'), c('les ', 'serveurs café'), c('la ', 'RAM téléchargée'), c('les ', 'réplicas'), c('les ', 'workers'),
    c('le ', 'nombre de pizzas'), c('la ', 'dette technique'), c('le ', 'volume de la radio'), c('les ', 'onglets Chrome'), c('la ', 'note de la démo'),
    c('le ', 'pipeline de données'), c('la ', 'pression de la CI'), c('le ', 'débit du VPN'), c('les ', 'heures sup'),
  ],
  choix: [c('l\'', 'environnement cible'), c('la ', 'stratégie de merge'), c('le ', 'coupable désigné'), c('la ', 'version de PHP'), c('le ', 'serveur de build')],
  direction: [c('le ', 'curseur du designer'), c('la ', 'caméra de surveillance'), c('le ', 'drone de livraison'), c('le ', 'robot du hall')],
  port: [c('l\'', 'écran de démo'), c('le ', 'switch du rack'), c('la ', 'box du stagiaire'), c('le ', 'serveur de test')],
  disquette: [c('le ', 'lecteur de sauvegarde'), c('le ', 'vieux serveur'), c('le ', 'PC de la compta')],
  code: [c('le ', 'coffre des secrets'), c('le ', 'digicode de la salle'), c('le ', 'cadenas du vélo'), c('le ', 'téléphone du DSI'), c('la ', 'hotline du support')],
  terminal: [c('le ', 'terminal de prod'), c('la ', 'console du serveur'), c('le ', 'shell du stagiaire')],
  fils: [c('la ', 'bombe à retardement'), c('l\'', 'alim du serveur'), c('la ', 'prise du rack')],
  badge: [c('le ', 'lecteur de l\'entrée'), c('la ', 'porte du datacenter'), c('le ', 'portique du hall')],
  vise: [c('le ', 'radar des bugs'), c('le ', 'satellite de prod'), c('la ', 'parabole du toit')],
  timing: [c('l\'', 'aiguille du build'), c('le ', 'compteur de latence'), c('la ', 'jauge de charge')],
  dynamo: [c('la ', 'dynamo de secours'), c('le ', 'groupe électrogène'), c('la ', 'génératrice')],
  decor: [
    c('la ', 'table de son du live'), c('les ', 'DIP du routeur'), c('les ', 'pads du DJ'), c('la ', 'matrice de LED'),
    c('les ', 'câbles du switch'), c('les ', 'collecteurs de bugs'), c('les ', 'diodes du rack'), c('le ', 'schéma du réseau'),
    c('le ', 'tableau des scores'), c('les ', 'voyants de la baie'),
  ],
  ecran: [c('l\'', 'écran de supervision'), c('le ', 'moniteur de prod'), c('l\'', 'afficheur du hall')],
}

/** les boutons de lancement (REGLES.md § 2), de la démo à la prod */
export const LANCEMENTS: readonly string[] = [
  'Initialiser le projet', 'Valider les specs', 'Lancer le build', 'Lancer les tests',
  'Envoyer en préprod', 'Déployer en prod', 'Livrer le site',
]

/** gros boutons leurres (REGLES.md § 2 « Le bouton de lancement ») */
export const LEURRES: readonly string[] = ['DEPLOY', 'SHIP IT', 'YOLO', 'LGTM', 'SKIP TESTS', 'MERGE']

export const EXCLAMATIONS: readonly string[] = ['Les gars !', 'Vite !', 'Allez !', 'Oh là là !', 'Urgent !', 'Hop hop hop !']
