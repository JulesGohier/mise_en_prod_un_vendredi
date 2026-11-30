/**
 * Gestes des panneaux pour le faux serveur, comme le tirage du vrai (lot L2, Draw.java) : la composition
 * d'une étape compte les commandes de l'équipe par geste (appuyer, tourner, taper…, config/etapes.json),
 * chaque panneau en reçoit autant, jamais plus de `gestureMax` fois le même geste (un seul, deux en prod),
 * et le bouton de lancement s'ajoute chez son porteur, hors composition et hors variété (REGLES.md § 3,
 * 30 nov. 2026).
 */
import catalogue from '../../../config/catalogue.json' with { type: 'json' }
import type { Seat } from '../app/types/contrat.ts'

type Hasard = () => number

/** geste de chaque composant (catalogue.json, clé `gesture`) */
export const GESTES: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(catalogue.components as Record<string, { gesture: string }>).map(([tag, c]) => [tag, c.gesture]),
)
/** le geste des gros boutons (02, MpChampignon, celui du lancement et des leurres) : « appuyer » */
export const GESTE_LANCEMENT = GESTES[catalogue.launch.component]

const PLACES: readonly Seat[] = ['A', 'B', 'C']

function melanger<T>(r: Hasard, t: T[]): T[] {
  for (let i = t.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [t[i], t[j]] = [t[j], t[i]]
  }
  return t
}

/**
 * Les gestes de chaque panneau : autant de commandes sur chacun (le total divisé par 3), au plus `max` fois le
 * même geste. Les gestes les plus nombreux passent d'abord, chaque unité va au panneau qui a le plus de place
 * (à égalité, au hasard). Null si ce hasard-ci n'y arrive pas.
 */
export function repartirGestes(composition: Record<string, number>, max: number, r: Hasard): Record<Seat, Record<string, number>> | null {
  const total = Object.values(composition).reduce((a, b) => a + b, 0)
  const place: Record<Seat, number> = { A: total / 3, B: total / 3, C: total / 3 }
  const recu: Record<Seat, Record<string, number>> = { A: {}, B: {}, C: {} }
  const donner = (s: Seat, g: string) => { recu[s][g] = (recu[s][g] ?? 0) + 1; place[s]-- }
  const gestes = melanger(r, Object.keys(composition)).sort((a, b) => composition[b] - composition[a])
  for (const g of gestes) {
    for (let reste = composition[g]; reste > 0; reste--) {
      let mieux: Seat | null = null
      for (const s of melanger(r, [...PLACES]))
        if (place[s] > 0 && (recu[s][g] ?? 0) < max && (mieux === null || place[s] > place[mieux])) mieux = s
      if (!mieux) return null
      donner(mieux, g)
    }
  }
  return recu
}
