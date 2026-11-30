/**
 * Réglages de l'écran joueur, lus dans 02_code/config/etapes.json au moment du build
 * (jamais en dur dans le code, CLAUDE.md). Seuls ceux dont l'écran a besoin sont exposés.
 */
import etapes from '../../../../config/etapes.json' with { type: 'json' }
import catalogue from '../../../../config/catalogue.json' with { type: 'json' }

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
   * composants à plusieurs clics (catalogue.json, `settle`) : seul leur état final part au serveur, une fois
   * qu'on ne les a plus touchés depuis `attenteMs` (REGLES.md § 4, décision du 30 nov. 2026)
   */
  aAttendre: ReadonlySet<string>
  attenteMs: number
  /** après l'envoi de cet état final, le verdict attend encore la réponse du serveur, au plus tant de ms */
  reponseMs: number
  /**
   * grille de toutes les étapes (REGLES.md § 3, décision du 28 nov. 2026, soir) : celle de la
   * prod, 5 × 4 (6 × 5 avant le 30 nov. 2026), dont toutes les cases ont la même taille à chaque étape
   */
  grille: { cols: number; rows: number }
  /** chaque étape, démo comprise : son nom et ses commandes par joueur (clé `composition`, comptée pour l'équipe) */
  etapes: { id: string; nom: string; commandes: number }[]
}

export function lireReglages(config: typeof etapes, composants: Record<string, { gesture: string; settle?: boolean }> = catalogue.components): Reglages {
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
    aAttendre: new Set(Object.entries(composants).filter(([, c]) => c.settle === true).map(([tag]) => tag)),
    attenteMs: t.settleMs,
    reponseMs: t.settleReplyMs,
    grille: { cols: prod.cols, rows: prod.rows },
    etapes: config.stages.map((s) => ({
      id: s.id,
      nom: s.name,
      commandes: Object.values(s.composition as Record<string, number | undefined>).reduce<number>((a, b) => a + (b ?? 0), 0) / 3,
    })),
  }
}

export const reglages: Reglages = lireReglages(etapes)
