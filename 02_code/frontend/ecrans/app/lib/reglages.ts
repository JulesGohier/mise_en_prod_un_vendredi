/**
 * Réglages de l'écran joueur, lus dans 02_code/config/etapes.json au moment du build
 * (jamais en dur dans le code, CLAUDE.md). Seuls ceux dont l'écran a besoin sont exposés.
 */
import etapes from '../../../../config/etapes.json' with { type: 'json' }

export interface Reglages {
  /** délai entre deux essais de reconnexion (CL-20) */
  reconnexionMs: number
  /** battement de cœur : un `ping` envoyé toutes les… */
  pingMs: number
  /** silence du serveur au-delà duquel la connexion est jugée morte et rouverte */
  silenceMs: number
  /** écran « Nouveau panneau » entre deux étapes */
  transitionMs: number
  /** compte à rebours après le lancement de la démo */
  compteAReboursMs: number
  /** compte à rebours de reprise après une pause (CL-21) */
  repriseMs: number
  /** nombre d'étapes hors démo (« Étape 2/6 ») */
  nbEtapes: number
  /** grille de chaque étape, démo comprise ; `uneCase` : toutes les plaques sur 1 case (4 × 3) */
  grilles: { id: string; nom: string; cols: number; rows: number; uneCase: boolean }[]
}

export function lireReglages(config: typeof etapes): Reglages {
  const t = config.timings
  return {
    reconnexionMs: t.reconnectMs,
    pingMs: t.pingMs,
    // le serveur met la partie en pause après pauseAfterMs de silence ; côté écran, on laisse
    // passer un battement de plus avant de couper et de rouvrir la connexion
    silenceMs: t.pauseAfterMs + t.pingMs,
    transitionMs: t.transitionMs,
    compteAReboursMs: t.launchCountdownMs,
    repriseMs: t.resumeCountdownMs,
    nbEtapes: config.stages.filter((s) => s.id !== 'demo').length,
    grilles: config.stages.map((s) => ({ id: s.id, nom: s.name, cols: s.cols, rows: s.rows, uneCase: 'singleCell' in s && s.singleCell === true })),
  }
}

/**
 * L'étape `stage` (0 = démo) met-elle toutes ses plaques sur 1 case ? (`singleCell` de
 * etapes.json, REGLES.md § 3 : en 4 × 3 oui ; ailleurs, chaque plaque prend son emprise du 6 × 5)
 */
export const uneCase = (r: Reglages, stage: number) => r.grilles[stage]?.uneCase ?? false

export const reglages: Reglages = lireReglages(etapes)
