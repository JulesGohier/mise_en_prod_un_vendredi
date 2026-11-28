// Robots joueurs pour les tests : chacun est un vrai client de l'écran (Connexion + état), branché
// sur le faux serveur par un vrai WebSocket. Ils « s'entendent » en lisant les solutions du faux
// serveur (ce que les joueurs se disent à voix haute) et exécutent les actions de leur panneau.
import { Connexion, type MemoireOnglet } from '../app/lib/connexion.ts'
import { appliquer, creerEtat, type EtatJeu } from '../app/lib/etat.ts'
import type { Seat, ServerMessage } from '../app/types/contrat.ts'
import type { FaussePartie } from '../faux-serveur/partie.ts'

export interface Robot {
  seat: Seat
  etat: EtatJeu
  recus: ServerMessage[]
  connexion: Connexion
  memoire: MemoireOnglet
  /** joue tout seul les actions qui le concernent */
  jouer: boolean
  /** ferme l'onglet ; `rouvrir` le recharge avec la même mémoire (CL-20) */
  fermer(): void
  rouvrir(): void
}

export function memoireOnglet(): MemoireOnglet {
  const m = new Map<string, string>()
  return { lire: (c) => m.get(c) ?? null, ecrire: (c, v) => { m.set(c, v) } }
}

const REGLAGES = { reconnexionMs: 50, pingMs: 100, silenceMs: 1500 }

export function robot(port: number, seat: Seat, memoire = memoireOnglet()): Robot {
  const r: Robot = {
    seat, etat: creerEtat(seat), recus: [], memoire, jouer: true,
    connexion: null as unknown as Connexion,
    fermer: () => r.connexion.arreter(),
    rouvrir: () => {
      r.connexion.arreter()
      r.etat = creerEtat(seat)
      r.connexion = ouvrir()
    },
  }
  const ouvrir = () => {
    const c = new Connexion({
      url: `ws://127.0.0.1:${port}/ws`, seat, memoire, reglages: REGLAGES,
      surMessage: (m) => { r.recus.push(m); appliquer(r.etat, m, Date.now()) },
    })
    c.demarrer()
    return c
  }
  r.connexion = ouvrir()
  return r
}

/** fait jouer les robots : chacun exécute les lignes d'ordre qui visent son panneau */
export function fairejouer(partie: FaussePartie, robots: Robot[], periodeMs = 30): () => void {
  const faits = new Map<string, number>()
  const t = setInterval(() => {
    for (const s of partie.solutions()) {
      const r = robots.find((x) => x.seat === s.seat)
      if (!r || !r.jouer || r.connexion.etat !== 'ouverte') continue
      const cle = `${s.lecteur}|${s.module}|${s.texte}`
      const quand = faits.get(cle)
      if (quand !== undefined && Date.now() - quand < 400) continue
      faits.set(cle, Date.now())
      r.connexion.action(s.module, s.geste)
    }
  }, periodeMs)
  return () => clearInterval(t)
}
