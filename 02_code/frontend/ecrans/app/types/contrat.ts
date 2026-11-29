/**
 * Messages WebSocket du jeu (REGLES.md § 9, SPEC_COMPOSANTS.md § Validation).
 * Un exemple de chacun dans 02_code/contrat/<type>.json, lu aussi par le test Java.
 * Durées en millisecondes.
 */

/** places tirées au sort à chaque partie (REGLES.md § 2) */
export type Seat = 'A' | 'B' | 'C'
/** voyant de la plaque : 'ok' jusqu'au panneau suivant ; 'ko' 3 s, puis 'ok' si déjà validé, null sinon (REGLES.md § 4) */
export type LedStatus = 'ok' | 'ko' | null
export type Phase = 'lobby' | 'demo-free' | 'demo-guided' | 'countdown' | 'playing' | 'transition' | 'paused' | 'finished'
type Bare<T extends string> = T extends string ? { type: T } : never

/** une plaque ; `col`/`row` : sa case en haut à gauche, à partir de 1 (lignes de la grille CSS) */
export interface PanelModule {
  id: string
  /** nom du composant Vue, ex. 'MpVanne' (emprise : catalogue de mise-en-prod-ui) */
  component: string
  label: string
  col: number
  row: number
  props: Record<string, unknown>
  value: unknown
}
export interface Panel { stage: number; cols: number; rows: number; modules: PanelModule[] }
export interface OrderLine { text: string; done: boolean }
/** jamais les identifiants des modules visés ; `lines` vide : « Reste à l'écoute » ; durées null : sans limite (démo) */
export interface Order { exclamation: string; lines: OrderLine[]; numbered: boolean; remainingMs: number | null; totalMs: number | null }
/** `stage` : 0 pour la démo, puis 1 à 6 */
export interface Stage { stage: number; name: string; phase: Phase }
export interface Progress { done: number; total: number; elapsedMs: number; penaltyMs: number }
/** `waiting` : un nouvel onglet attend que l'arbitre l'accepte sur cette place (CL-22, CL-24) */
export interface SeatInfo { seat: Seat; name: string | null; connected: boolean; ready: boolean; waiting: boolean }

// joueur → serveur
export interface JoinMessage { type: 'join'; seat: Seat; token: string | null }
export interface ReadyMessage { type: 'ready'; name: string }
/** geste fini : `payload` est l'objet émis tel quel par l'événement `action` du composant ; `seq` : numéro d'envoi */
export interface ActionMessage { type: 'action'; module: string; payload: Record<string, unknown>; seq: number }

// serveur → joueur
export interface PanelMessage extends Panel { type: 'panel' }
export interface OrderMessage extends Order { type: 'order' }
export interface ValueMessage { type: 'value'; module: string; value: unknown }
export interface StatusMessage { type: 'status'; module: string; status: LedStatus }
export interface PropsMessage { type: 'props'; module: string; props: Record<string, unknown> }
/** messages du panneau : gel anti-matraquage, « Pipeline cassé », « Pas encore ! » */
export interface FeedbackMessage { type: 'feedback'; kind: 'success' | 'error' | 'freeze'; message: string; ms: number }
export interface StageMessage extends Stage { type: 'stage' }
export interface ProgressMessage extends Progress { type: 'progress' }
export interface ResultMessage { type: 'result'; delivered: boolean; timeMs: number; penaltyMs: number; finalMs: number; errors: number; expired: number; actions: number }
/** tout ce que le poste doit voir, après une reconnexion */
export interface SnapshotMessage { type: 'snapshot'; token: string; seat: Seat; name: string | null; stage: Stage; progress: Progress; panel: Panel | null; order: Order | null }
/** la place est tenue par un autre onglet : celui-ci attend que l'arbitre l'accepte (CL-22, CL-24) ; son `snapshot` suivra */
export type WaitingMessage = Bare<'waiting'>

// arbitre → serveur
export interface SetupMessage { type: 'setup'; team: string }
export interface PenaltyMessage { type: 'penalty'; ms: number; reason: string }
export type RefereeCommand = Bare<'openDemo' | 'skipToLaunch' | 'restartDemo' | 'resume' | 'pause' | 'abort'>
/** premier message de la page arbitre : son code ; faux, le serveur ferme en 4003 (lot L7) */
export interface RefereeAuthMessage { type: 'referee'; code: string }
/** l'arbitre accepte le dernier onglet qui attend sur cette place (CL-22, CL-24) */
export interface AdmitMessage { type: 'admit'; seat: Seat }
/**
 * valide la partie finie : son résultat va au fichier des résultats, puis place à l'équipe suivante (lot L10) ;
 * `unranked` : hors classement, un volontaire dans l'équipe (CL-30, CL-32) ; `calm` : joué au calme (CL-34)
 */
export interface ValidateMessage { type: 'validate'; unranked: boolean; calm: boolean }

// serveur → arbitre
export interface OverviewMessage { type: 'overview'; team: string | null; stage: Stage; progress: Progress; seats: SeatInfo[]; launch: { announcer: Seat; holder: Seat } | null }

/** battement de cœur, dans les deux sens */
export type Heartbeat = Bare<'ping' | 'pong'>

export type PlayerMessage = JoinMessage | ReadyMessage | ActionMessage | Heartbeat
export type ServerMessage = PanelMessage | OrderMessage | ValueMessage | StatusMessage | PropsMessage | FeedbackMessage
  | StageMessage | ProgressMessage | ResultMessage | SnapshotMessage | WaitingMessage | OverviewMessage | Heartbeat
export type RefereeMessage = RefereeAuthMessage | AdmitMessage | SetupMessage | PenaltyMessage | ValidateMessage | RefereeCommand | Heartbeat
export type Message = PlayerMessage | ServerMessage | RefereeMessage

/** clés de chaque message, vérifiées par TypeScript (aucune manquante, aucune en trop) ; tests/contrat.test.ts y compare les exemples */
export const MESSAGE_KEYS: { [M in Message as M['type']]: Record<keyof M, true> } = {
  join: { type: true, seat: true, token: true },
  ready: { type: true, name: true },
  action: { type: true, module: true, payload: true, seq: true },
  panel: { type: true, stage: true, cols: true, rows: true, modules: true },
  order: { type: true, exclamation: true, lines: true, numbered: true, remainingMs: true, totalMs: true },
  value: { type: true, module: true, value: true },
  status: { type: true, module: true, status: true },
  props: { type: true, module: true, props: true },
  feedback: { type: true, kind: true, message: true, ms: true },
  stage: { type: true, stage: true, name: true, phase: true },
  progress: { type: true, done: true, total: true, elapsedMs: true, penaltyMs: true },
  result: { type: true, delivered: true, timeMs: true, penaltyMs: true, finalMs: true, errors: true, expired: true, actions: true },
  snapshot: { type: true, token: true, seat: true, name: true, stage: true, progress: true, panel: true, order: true },
  waiting: { type: true },
  setup: { type: true, team: true },
  penalty: { type: true, ms: true, reason: true },
  openDemo: { type: true },
  skipToLaunch: { type: true },
  restartDemo: { type: true },
  resume: { type: true },
  pause: { type: true },
  abort: { type: true },
  validate: { type: true, unranked: true, calm: true },
  referee: { type: true, code: true },
  admit: { type: true, seat: true },
  overview: { type: true, team: true, stage: true, progress: true, seats: true, launch: true },
  ping: { type: true },
  pong: { type: true },
}
