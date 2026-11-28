/**
 * Comportement factice des composants pour le faux serveur : props envoyées, valeur de départ,
 * valeur après une action, et buts d'ordre jugés sur le payload de l'`action`.
 * Ce n'est pas le jugement du jeu (lots L3, L4) : juste de quoi jouer contre l'écran.
 */
import type { Emprise } from '../app/lib/grille.ts'
import type { Commande } from './libelles.ts'

export type Hasard = () => number
export type Payload = Record<string, unknown>
type Props = Record<string, unknown>

export const entier = (r: Hasard, min: number, max: number) => min + Math.floor(r() * (max - min + 1))
export const choisir = <T>(r: Hasard, t: readonly T[]): T => t[Math.floor(r() * t.length)]
/** un entier de [min, max] différent de `sauf` (sans boucle : on tire parmi les autres valeurs) */
const autreQue = (r: Hasard, min: number, max: number, sauf: unknown) => {
  if (max <= min) return min
  const dedans = typeof sauf === 'number' && sauf >= min && sauf <= max
  const v = entier(r, min, dedans ? max - 1 : max)
  return dedans && v >= (sauf as number) ? v + 1 : v
}

export interface But {
  /** la phrase de l'action, sans « Faut » : 'activer le pare-feu' */
  phrase: (c: Commande) => string
  atteint: (p: Payload, valeur: unknown) => boolean
  /** but d'état : déjà atteint par cette valeur (en prod, validé tout seul quand son tour arrive) */
  etat?: (valeur: unknown) => boolean
  /** ce qu'envoie un joueur qui exécute l'action (robots des tests) */
  geste: Payload
  /** touches qui l'exécutent sur la zone cliquable de la plaque (robots du navigateur) */
  touches?: string[]
}

export interface FauxComposant {
  tag: string
  emprise: Emprise
  /** réserve de libellés (libelles.ts) */
  reserve: string
  /** ses buts s'exécutent en une ou deux touches (robots du navigateur) */
  clavier?: boolean
  props?: (r: Hasard) => Props
  /** valeur de départ (v-model) ; null : le serveur ne suit pas de valeur pour ce composant */
  depart: (props: Props, r: Hasard) => unknown
  /** valeur après une action (par défaut inchangée) */
  appliquer?: (props: Props, valeur: unknown, p: Payload) => unknown
  /** but tiré au hasard, différent de la valeur du moment ; absent : jamais demandé */
  but?: (props: Props, valeur: unknown, r: Hasard) => But
}

const nom = (c: Commande) => `${c.article}${c.label}`
const verbe = (c: Commande, defaut: string) => c.verbe ?? defaut

const appui = (cle: string, touches?: string[]): Pick<FauxComposant, 'depart' | 'but'> => ({
  depart: () => null,
  but: () => ({ phrase: (c) => `${verbe(c, 'appuyer sur')} ${nom(c)}`, atteint: (p) => p[cle] === true || (typeof p[cle] === 'number' && (p[cle] as number) > 0), geste: { [cle]: cle === 'hits' ? 1 : true }, touches }),
})

const bascule = (cle: string, oui: string, non: string, touches: (cible: boolean) => string[]): Pick<FauxComposant, 'depart' | 'appliquer' | 'but'> => ({
  depart: (_p, r) => r() < 0.5,
  appliquer: (_p, v, p) => (typeof p[cle] === 'boolean' ? p[cle] : v),
  but: (_p, v) => {
    const cible = !v
    return { phrase: (c) => `${cible ? oui : non} ${nom(c)}`, atteint: (p) => p[cle] === cible, etat: (x) => x === cible, geste: { [cle]: cible }, touches: touches(cible) }
  },
})

const nombre = (cle: string, bornes: (props: Props) => [number, number], phrase: (n: string, v: number) => string): Pick<FauxComposant, 'depart' | 'appliquer' | 'but'> => ({
  depart: (props, r) => entier(r, ...bornes(props)),
  appliquer: (_p, v, p) => (typeof p[cle] === 'number' ? p[cle] : v),
  but: (props, v, r) => {
    const cible = autreQue(r, ...bornes(props), v)
    return { phrase: (c) => phrase(nom(c), cible), atteint: (p) => p[cle] === cible, etat: (x) => x === cible, geste: { [cle]: cible } }
  },
})

const DIRECTIONS: Record<string, string> = { up: 'le haut', down: 'le bas', left: 'la gauche', right: 'la droite' }
const ports = [{ label: 'HDMI' }, { label: 'USB-C' }, { label: 'VGA' }, { label: 'RJ45' }]
const disques = [{ label: 'prod', color: '#ff6b6b' }, { label: 'dev', color: '#3fd892' }, { label: 'final_v3', color: '#a77bff' }]
const fils = [{ color: '#ff6b6b', name: 'rouge' }, { color: '#5b8cff', name: 'bleu' }, { color: '#ffd23f', name: 'jaune' }, { color: '#3fd892', name: 'vert' }]
const commandes = ['git push', 'git pull', 'npm test', 'docker up']
const mots = ['git', 'push', 'pull', 'npm', 'test', 'docker', 'up']

export const FAUX: readonly FauxComposant[] = [
  // 1 case
  { tag: 'MpPoussoir', emprise: '1', clavier: true, reserve: 'bouton', props: (r) => ({ color: choisir(r, ['#5b8cff', '#3fd892', '#a77bff', '#ffd23f']) }), ...appui('pressed', ['Enter']) },
  { tag: 'MpChampignon', emprise: '1', clavier: true, reserve: 'bouton', props: (r) => ({ color: choisir(r, ['#5b8cff', '#ff9a4d', '#3fe0c5']) }), ...appui('hits', ['Enter']) },
  { tag: 'MpSousCapot', emprise: '1', reserve: 'bouton', ...appui('pressed') },
  { tag: 'MpMaintien', emprise: '1', reserve: 'maintien', depart: () => null, but: () => ({ phrase: (c) => `${verbe(c, 'maintenir')} ${nom(c)} jusqu'au bout`, atteint: (p) => p.completed === true, geste: { completed: true } }) },
  { tag: 'MpPompe', emprise: '1', reserve: 'rafale', depart: () => null, but: () => ({ phrase: (c) => `${verbe(c, 'pomper')} ${nom(c)} à fond`, atteint: (p) => p.full === true, geste: { full: true } }) },
  { tag: 'MpTige', emprise: '1', clavier: true, reserve: 'bascule', ...bascule('on', 'activer', 'désactiver', (o) => [o ? 'ArrowRight' : 'ArrowLeft']) },
  { tag: 'MpBascule', emprise: '1', clavier: true, reserve: 'bascule', props: () => ({ onLabel: 'ON', offLabel: 'OFF' }), ...bascule('on', 'activer', 'désactiver', (o) => [o ? 'ArrowRight' : 'ArrowLeft']) },
  { tag: 'MpLevierCrans', emprise: '1', reserve: 'nombre', props: () => ({ notches: 6 }), ...nombre('notch', (p) => [0, Number(p.notches) - 1], (n, v) => `mettre ${n} sur le cran ${v}`) },
  { tag: 'MpCase', emprise: '1', clavier: true, reserve: 'case', ...bascule('checked', 'cocher', 'décocher', () => ['Enter']) },
  { tag: 'MpCle', emprise: '1', clavier: true, reserve: 'cle', ...bascule('unlocked', 'déverrouiller', 'verrouiller', (o) => [o ? 'ArrowRight' : 'ArrowLeft']) },
  { tag: 'MpRadar', emprise: '1', reserve: 'vise', depart: () => null, but: () => ({ phrase: (c) => `recentrer ${nom(c)}`, atteint: (p) => p.locked === true, geste: { locked: true } }) },
  { tag: 'MpPotar', emprise: '1', reserve: 'nombre', props: () => ({ max: 8 }), ...nombre('value', (p) => [0, Number(p.max)], (n, v) => `régler ${n} sur ${v}`) },
  { tag: 'MpCompteur', emprise: '1', reserve: 'nombre', props: () => ({ min: 0, max: 12 }), ...nombre('value', (p) => [Number(p.min), Number(p.max)], (n, v) => `mettre ${n} à ${v}`) },
  { tag: 'MpAiguille', emprise: '1', reserve: 'timing', depart: () => null, but: () => ({ phrase: (c) => `arrêter ${nom(c)} dans la zone`, atteint: (p) => p.hit === true, geste: { hit: true, angle: 0 } }) },
  { tag: 'MpDiodes', emprise: '1', reserve: 'decor', depart: () => null },
  {
    // une poussée est un geste, pas un état : le serveur ne suit pas de valeur (une même direction deux fois compte)
    tag: 'MpJoystick', emprise: '1', reserve: 'direction', depart: () => null,
    but: (_p, _v, r) => {
      const d = choisir(r, Object.keys(DIRECTIONS))
      return { phrase: (c) => `pousser ${nom(c)} vers ${DIRECTIONS[d]}`, atteint: (p) => p.direction === d, geste: { direction: d } }
    },
  },
  { tag: 'MpSchema', emprise: '1', reserve: 'decor', depart: () => null },
  { tag: 'MpPetitEcran', emprise: '1', reserve: 'ecran', props: () => ({ message: 'EN LIGNE', hint: 'tout va bien', tone: 'ok' }), depart: () => null },
  // 2 cases en hauteur
  {
    tag: 'MpSelecteur', emprise: '2v', reserve: 'choix', props: () => ({ options: ['dev', 'test', 'recette', 'préprod', 'prod'] }),
    depart: (p, r) => entier(r, 0, (p.options as string[]).length - 1),
    appliquer: (_p, v, p) => (typeof p.index === 'number' ? p.index : v),
    but: (p, v, r) => {
      const opts = p.options as string[]
      const i = autreQue(r, 0, opts.length - 1, v)
      return { phrase: (c) => `mettre ${nom(c)} sur ${opts[i]}`, atteint: (q) => q.index === i, etat: (x) => x === i, geste: { index: i, option: opts[i] } }
    },
  },
  { tag: 'MpManivelle', emprise: '2v', reserve: 'nombre', props: () => ({ resetAfter: 1500 }), depart: () => null, but: (_p, _v, r) => { const n = entier(r, 2, 5); return { phrase: (c) => `faire ${n} tours de ${nom(c)}`, atteint: (p) => p.turns === n, geste: { turns: n } } } },
  { tag: 'MpVanne', emprise: '2v', reserve: 'nombre', props: () => ({ maxCrans: 8, greenZone: [5, 6] }), ...nombre('crans', (p) => [0, Number(p.maxCrans)], (n, v) => `ouvrir ${n} sur ${v} crans`) },
  {
    tag: 'MpMolettes', emprise: '2v', reserve: 'code', props: () => ({ wheels: 3 }), depart: () => '000',
    appliquer: (_p, v, p) => (typeof p.code === 'string' ? p.code : v),
    but: (_p, v, r) => { let code = String(entier(r, 100, 999)); if (code === v) code = '123'; return { phrase: (c) => `composer ${code} sur ${nom(c)}`, atteint: (p) => p.code === code, etat: (x) => x === code, geste: { code } } },
  },
  { tag: 'MpCurseur', emprise: '2v', reserve: 'nombre', props: () => ({ min: 0, max: 100, step: 10, keyStep: 10 }), depart: (_p, r) => entier(r, 0, 10) * 10, appliquer: (_p, v, p) => (typeof p.value === 'number' ? p.value : v), but: (_p, v, r) => { const n = autreQue(r, 0, 10, Number(v) / 10) * 10; return { phrase: (c) => `régler ${nom(c)} sur ${n} %`, atteint: (p) => p.value === n, etat: (x) => x === n, geste: { value: n } } } },
  { tag: 'MpMixage', emprise: '2v', reserve: 'decor', depart: () => null },
  { tag: 'MpDip', emprise: '2v', reserve: 'decor', depart: () => null },
  { tag: 'MpPads', emprise: '2v', reserve: 'decor', depart: () => null },
  { tag: 'MpMatrice', emprise: '2v', reserve: 'decor', depart: () => null },
  {
    tag: 'MpCable', emprise: '2v', reserve: 'port', props: () => ({ ports }), depart: () => -1,
    appliquer: (_p, v, p) => (typeof p.port === 'number' ? p.port : v),
    but: (_p, v, r) => { const i = autreQue(r, 0, ports.length - 1, v); return { phrase: (c) => `brancher ${nom(c)} sur ${ports[i].label}`, atteint: (p) => p.port === i, etat: (x) => x === i, geste: { port: i, label: ports[i].label, value: ports[i].label } } },
  },
  {
    tag: 'MpFils', emprise: '2v', reserve: 'fils', props: () => ({ wires: fils, restoreAfter: 2500 }), depart: () => null,
    but: (_p, _v, r) => { const i = entier(r, 0, fils.length - 1); return { phrase: (c) => `couper le fil ${fils[i].name} de ${nom(c)}`, atteint: (p) => p.name === fils[i].name, geste: { index: i, name: fils[i].name, cut: fils.map((_, j) => j === i) } } },
  },
  {
    tag: 'MpDisquette', emprise: '2v', reserve: 'disquette', props: () => ({ disks: disques }), depart: () => -1,
    appliquer: (_p, v, p) => (typeof p.index === 'number' ? p.index : v),
    but: (_p, v, r) => { const i = autreQue(r, 0, disques.length - 1, v); return { phrase: (c) => `insérer la disquette ${disques[i].label} dans ${nom(c)}`, atteint: (p) => p.index === i, etat: (x) => x === i, geste: { index: i, label: disques[i].label } } },
  },
  { tag: 'MpBadge', emprise: '2v', reserve: 'badge', depart: () => null, but: (_p, _v, r) => { const b = choisir(r, ['ROUGE', 'BLEU', 'VERT']); return { phrase: (c) => `passer le badge ${b} sur ${nom(c)}`, atteint: (p) => p.name === b, geste: { badge: 0, name: b, ms: 600 } } } },
  { tag: 'MpRelier', emprise: '2v', reserve: 'decor', depart: () => null },
  { tag: 'MpCollecteurs', emprise: '2v', reserve: 'decor', depart: () => null },
  { tag: 'MpDynamo', emprise: '2v', reserve: 'dynamo', depart: () => null, but: () => ({ phrase: (c) => `tenir ${nom(c)} dans le vert`, atteint: (p) => p.held === true, geste: { held: true } }) },
  // bloc 2 × 2
  { tag: 'MpCadran', emprise: '2x2', reserve: 'code', depart: () => null, but: (_p, _v, r) => { const n = String(entier(r, 10, 99)); return { phrase: (c) => `appeler le ${n} sur ${nom(c)}`, atteint: (p) => p.number === n, geste: { number: n } } } },
  { tag: 'MpPave', emprise: '2x2', reserve: 'code', depart: () => null, but: (_p, _v, r) => { const code = String(entier(r, 1000, 9999)); return { phrase: (c) => `taper ${code} sur ${nom(c)}`, atteint: (p) => p.code === code, geste: { code, complete: true } } } },
  { tag: 'MpTerminal', emprise: '2x2', reserve: 'terminal', props: () => ({ words: mots }), depart: () => null, but: (_p, _v, r) => { const cmd = choisir(r, commandes); return { phrase: (c) => `taper « ${cmd} » dans ${nom(c)}`, atteint: (p) => p.command === cmd, geste: { command: cmd } } } },
  { tag: 'MpEcran', emprise: '2x2', reserve: 'ecran', props: () => ({ title: 'SUPERVISION', message: 'Tout va bien', hint: 'continue tes ordres', tone: 'ok' }), depart: () => null },
]

export const fauxComposant = (tag: string) => FAUX.find((f) => f.tag === tag)

/** logique serveur de chaque composant (même table que catalogue.ts, vérifiée par les tests) */
export const LOGIQUES: Record<string, string> = {
  MpPoussoir: 'appui', MpChampignon: 'appui', MpSousCapot: 'appui', MpMaintien: 'maintien', MpPompe: 'rafale',
  MpTige: 'bascule', MpBascule: 'bascule', MpLevierCrans: 'nombre', MpCase: 'bascule', MpCle: 'bascule',
  MpRadar: 'viser', MpPotar: 'nombre', MpSelecteur: 'choix', MpManivelle: 'nombre', MpVanne: 'nombre',
  MpMolettes: 'séquence', MpCadran: 'séquence', MpCurseur: 'nombre', MpCompteur: 'nombre', MpMixage: 'multi-réglage',
  MpPave: 'séquence', MpTerminal: 'séquence', MpAiguille: 'timing', MpDip: 'nombre', MpDiodes: 'choix',
  MpPads: 'séquence', MpMatrice: 'multi-réglage', MpCable: 'choix', MpFils: 'choix', MpDisquette: 'choix',
  MpJoystick: 'choix', MpSchema: 'séquence', MpBadge: 'vitesse', MpRelier: 'relier', MpCollecteurs: 'séquence',
  MpDynamo: 'vitesse', MpEcran: 'affichage', MpPetitEcran: 'affichage',
}
