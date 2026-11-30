/**
 * État d'un écran joueur et application des messages du serveur (REGLES.md § 9).
 *
 * Fonctions pures sur un objet simple : la page l'enveloppe dans `reactive()`, les tests
 * l'utilisent tel quel. Le serveur fait foi : l'écran n'invente aucune règle, il affiche.
 * Les temps (chrono, compte à rebours d'un ordre) sont prolongés localement entre deux
 * messages, à partir de l'heure de réception (`maintenant`, en ms).
 */
import type { FeedbackMessage, LedStatus, Order, PanelModule, Phase, Progress, ResultMessage, Seat, ServerMessage, Stage } from '../types/contrat.ts'

/** une plaque du panneau, avec ce que l'écran y ajoute */
export interface ModuleEnJeu extends PanelModule {
  /** voyant : décidé par le serveur (`status`), éteint par lui après 3 s */
  status: LedStatus
  /** nombre de `status: ok` reçus : chaque hausse déclenche le halo vert de la plaque */
  flash: number
  /** voyant orange : geste en cours sur cette plaque, ou attente du verdict (lib/retenue.ts) */
  enCours: boolean
}

export interface Bulle { id: number; kind: FeedbackMessage['kind']; message: string; jusqua: number }

export interface EtatJeu {
  seat: Seat | null
  token: string | null
  /** la place est tenue par un autre onglet : celui-ci attend que l'arbitre l'accepte (`waiting`, jusqu'au `snapshot`) */
  attente: boolean
  /** prénom donné avec « Prêt » ; null tant que le joueur ne s'est pas déclaré prêt */
  name: string | null
  stage: Stage
  /** phase d'avant la dernière, pour distinguer un compte à rebours de reprise */
  phasePrecedente: Phase | null
  /** heure locale du début de la phase en cours (comptes à rebours de l'écran) */
  phaseDepuis: number
  progress: Progress
  progressRecu: number
  panel: { stage: number; cols: number; rows: number } | null
  modules: ModuleEnJeu[]
  order: Order | null
  orderRecu: number
  bulles: Bulle[]
  /** panneau figé par l'anti-matraquage jusqu'à cette heure locale */
  figeJusqua: number
  /** message du gel en cours */
  figeMessage: string
  result: Omit<ResultMessage, 'type'> | null
}

const PROGRES_VIDE: Progress = { done: 0, total: 0, elapsedMs: 0, penaltyMs: 0 }

export function creerEtat(seat: Seat | null = null, token: string | null = null): EtatJeu {
  return {
    seat, token, attente: false, name: null,
    stage: { stage: 0, name: '', phase: 'lobby' }, phasePrecedente: null, phaseDepuis: 0,
    progress: { ...PROGRES_VIDE }, progressRecu: 0,
    panel: null, modules: [],
    order: null, orderRecu: 0,
    bulles: [], figeJusqua: 0, figeMessage: '',
    result: null,
  }
}

/** le chrono tourne (et les ordres s'écoulent) seulement pendant une étape jouée */
export const chronoTourne = (e: EtatJeu) => e.stage.phase === 'playing'

/** chrono des étapes, hors pénalités, à l'heure `maintenant` */
export function chronoMs(e: EtatJeu, maintenant: number): number {
  return e.progress.elapsedMs + (chronoTourne(e) ? Math.max(0, maintenant - e.progressRecu) : 0)
}

/** temps restant de l'ordre en cours ; null : sans limite (démo) ou pas d'ordre */
export function resteOrdreMs(e: EtatJeu, maintenant: number): number | null {
  if (!e.order || e.order.remainingMs === null) return null
  const ecoule = chronoTourne(e) ? Math.max(0, maintenant - e.orderRecu) : 0
  return Math.max(0, e.order.remainingMs - ecoule)
}

/** temps restant d'une phase à durée fixe (transition, compte à rebours), mesuré par l'écran */
export function restePhaseMs(e: EtatJeu, dureeMs: number, maintenant: number): number {
  return Math.max(0, dureeMs - (maintenant - e.phaseDepuis))
}

export const estFige = (e: EtatJeu, maintenant: number) => maintenant < e.figeJusqua

/** phases où le joueur manipule son panneau */
export const PHASES_JOUABLES: readonly Phase[] = ['demo-free', 'demo-guided', 'playing']
export const panneauJouable = (e: EtatJeu, maintenant: number) => PHASES_JOUABLES.includes(e.stage.phase) && !estFige(e, maintenant)

/** bulles encore à l'écran */
export const bullesVisibles = (e: EtatJeu, maintenant: number) => e.bulles.filter((b) => b.jusqua > maintenant)

/** fige le chrono et le compte à rebours à leur valeur du moment (avant un changement de phase) */
function recaler(e: EtatJeu, maintenant: number) {
  e.progress = { ...e.progress, elapsedMs: chronoMs(e, maintenant) }
  e.progressRecu = maintenant
  const reste = resteOrdreMs(e, maintenant)
  if (e.order && reste !== null) e.order = { ...e.order, remainingMs: reste }
  e.orderRecu = maintenant
}

function changerEtape(e: EtatJeu, s: Stage, maintenant: number) {
  recaler(e, maintenant)
  if (s.phase !== e.stage.phase) {
    e.phasePrecedente = e.stage.phase
    e.phaseDepuis = maintenant
  }
  e.stage = { stage: s.stage, name: s.name, phase: s.phase }
  if (s.phase !== 'finished') e.result = null
}

function poserPanneau(e: EtatJeu, p: { stage: number; cols: number; rows: number; modules: PanelModule[] }) {
  e.panel = { stage: p.stage, cols: p.cols, rows: p.rows }
  e.modules = p.modules.map((m) => ({ ...m, props: { ...m.props }, status: null, flash: 0, enCours: false }))
}

const sansType = <T extends { type: string }>(m: T): Omit<T, 'type'> => { const { type: _t, ...reste } = m; return reste }

let prochaineBulle = 1

/**
 * Applique un message du serveur. Renvoie false si le message ne concerne pas l'écran
 * joueur (battement de cœur, vue de l'arbitre) ou vise un module inconnu.
 */
export function appliquer(e: EtatJeu, m: ServerMessage, maintenant: number): boolean {
  switch (m.type) {
    case 'snapshot': {
      e.seat = m.seat
      e.token = m.token
      e.attente = false
      e.name = m.name
      e.phasePrecedente = null
      e.phaseDepuis = maintenant
      e.stage = { ...m.stage }
      e.progress = { ...m.progress }
      e.progressRecu = maintenant
      if (m.panel) poserPanneau(e, m.panel)
      else { e.panel = null; e.modules = [] }
      e.order = m.order ? { ...m.order, lines: m.order.lines.map((l) => ({ ...l })) } : null
      e.orderRecu = maintenant
      e.bulles = []
      e.figeJusqua = 0
      if (m.stage.phase !== 'finished') e.result = null
      return true
    }
    case 'panel':
      poserPanneau(e, m)
      return true
    case 'order':
      e.order = { ...sansType(m), lines: m.lines.map((l) => ({ ...l })) }
      e.orderRecu = maintenant
      return true
    case 'stage':
      changerEtape(e, m, maintenant)
      return true
    case 'progress':
      e.progress = sansType(m)
      e.progressRecu = maintenant
      return true
    case 'value':
    case 'status':
    case 'props': {
      const mod = e.modules.find((x) => x.id === m.module)
      if (!mod) return false
      if (m.type === 'value') mod.value = m.value
      else if (m.type === 'props') mod.props = { ...mod.props, ...m.props }
      else {
        mod.status = m.status
        if (m.status === 'ok') mod.flash++
      }
      return true
    }
    case 'feedback': {
      if (m.kind === 'freeze') {
        e.figeJusqua = maintenant + m.ms
        e.figeMessage = m.message
      } else {
        e.bulles = [...bullesVisibles(e, maintenant), { id: prochaineBulle++, kind: m.kind, message: m.message, jusqua: maintenant + m.ms }]
      }
      return true
    }
    case 'result':
      e.result = sansType(m)
      return true
    case 'waiting':
      e.attente = true
      return true
    case 'ping':
    case 'pong':
    case 'overview':
      return false
  }
}
