/** Affichage des durées (en ms) : chrono « 02:07 », secondes « 12 s ». */

export function chrono(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

/** secondes restantes, arrondies au-dessus : « 1 s » jusqu'au dernier instant */
export const secondesRestantes = (ms: number) => Math.max(0, Math.ceil(ms / 1000))

export const secondes = (ms: number) => `${Math.round(ms / 1000)} s`
