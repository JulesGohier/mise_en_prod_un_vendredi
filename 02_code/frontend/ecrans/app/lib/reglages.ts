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
  /** attente du verdict chez celui qui agit : pendant le geste, puis tant de ms (REGLES.md § 4) */
  verdictMs: number
  /** voyant rouge d'une erreur : au moins tant de ms à l'écran (`ledMs`, REGLES.md § 4) */
  rougeMs: number
  /**
   * grille de toutes les étapes (REGLES.md § 3, décision du 28 nov. 2026, soir) : celle de la
   * prod, 5 × 4 (6 × 5 avant le 30 nov. 2026), dont toutes les cases ont la même taille à chaque étape
   */
  grille: { cols: number; rows: number }
  /** chaque étape, démo comprise : son nom et ses commandes par joueur (clé `composition`) */
  etapes: { id: string; nom: string; commandes: number }[]
}

export function lireReglages(config: typeof etapes): Reglages {
  const t = config.timings
  const prod = config.stages[config.stages.length - 1]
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
    verdictMs: t.verdictMs,
    rougeMs: t.ledMs,
    grille: { cols: prod.cols, rows: prod.rows },
    etapes: config.stages.map((s) => ({
      id: s.id,
      nom: s.name,
      commandes: Object.values(s.composition as Record<string, Record<string, number | undefined>>).flatMap((parLogique) => Object.values(parLogique)).reduce<number>((a, b) => a + (b ?? 0), 0),
    })),
  }
}

export const reglages: Reglages = lireReglages(etapes)
