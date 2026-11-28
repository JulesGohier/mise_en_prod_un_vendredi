/**
 * Règles de démonstration : en jeu, c'est le serveur qui juge chaque action et renvoie le statut.
 * Ici, chaque composant a un objectif d'exemple pour voir le voyant s'allumer.
 */
import type { LedStatus } from '../src/components/MpLed.vue'
type P = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
export interface Rule { goal: string; judge: (p: P, event: string) => LedStatus | undefined }
const ok = (c: boolean): LedStatus => (c ? 'ok' : 'ko')

export const rules: Record<number, Rule> = {
  1: { goal: 'Appuie', judge: () => 'ok' },
  2: { goal: 'Tape dessus', judge: () => 'ok' },
  3: { goal: 'Ouvre le capot et appuie', judge: (_p, e) => (e === 'action' ? 'ok' : undefined) },
  4: { goal: 'Maintiens jusqu’au bout', judge: (p) => ok(p.completed) },
  5: { goal: 'Remplis la jauge', judge: () => 'ok' },
  6: { goal: 'Active-le', judge: (p) => (p.on ? 'ok' : null) },
  7: { goal: 'Mets sur I', judge: (p) => (p.on ? 'ok' : null) },
  8: { goal: 'Mets sur la diode 6', judge: (p) => ok(p.notch === 6) },
  9: { goal: 'Coche', judge: (p) => (p.checked ? 'ok' : null) },
  10: { goal: 'Déverrouille', judge: (p) => (p.unlocked ? 'ok' : null) },
  11: { goal: 'Recentre le point', judge: () => 'ok' },
  12: { goal: 'Mets à 7', judge: (p) => ok(p.value === 7) },
  13: { goal: 'Mets sur préprod', judge: (p) => ok(p.option === 'préprod') },
  14: { goal: 'Fais 3 tours', judge: (p) => (p.turns === 3 ? 'ok' : p.turns > 3 ? 'ko' : null) },
  15: { goal: 'Ouvre de 4 crans', judge: (p) => ok(p.crans === 4) },
  16: { goal: 'Compose 4 2 7 puis ✓', judge: (p) => ok(p.code === '427') },
  17: { goal: 'Compose 42 puis ✓', judge: (p) => ok(p.number === '42') },
  18: { goal: 'Mets à 80 %', judge: (p) => (p.value === 80 ? 'ok' : null) },
  19: { goal: 'Mets à 12', judge: (p) => (p.value === 12 ? 'ok' : null) },
  20: { goal: 'Règle sur 2 · 5 · 9', judge: (p) => (p.levels.join() === '2,5,9' ? 'ok' : null) },
  21: { goal: 'Tape 8080 puis ✓', judge: (p) => ok(p.code === '8080') },
  22: { goal: 'Tape git push puis ⏎', judge: (p) => ok(p.command === 'git push') },
  23: { goal: 'Arrête dans le vert', judge: (p) => ok(p.hit) },
  24: { goal: 'Règle sur 192', judge: (p) => (p.value === 192 ? 'ok' : null) },
  25: { goal: 'Mets D2 en vert', judge: (p) => (p.states[1] === 2 ? 'ok' : null) },
  26: { goal: 'Joue ▲ ● ★ puis ✓', judge: (p) => ok(p.sequence.join() === '0,1,3') },
  27: { goal: 'Allume A1 et C3', judge: (p) => (p.lit.join() === 'A1,C3' ? 'ok' : null) },
  28: { goal: 'Branche sur 443', judge: (p) => (p.port === 1 ? 'ok' : p.port >= 0 ? 'ko' : null) },
  29: { goal: 'Coupe le fil bleu', judge: (p) => ok(p.name === 'bleu' && p.cut.filter(Boolean).length === 1) },
  30: { goal: 'Insère final_v3', judge: (p) => (p.index === 2 ? 'ok' : p.index >= 0 ? 'ko' : null) },
  31: { goal: 'Pousse à gauche', judge: (p) => ok(p.direction === 'left') },
  32: { goal: 'Trace un L', judge: (p) => ok(p.path.join() === '0,3,6,7,8') },
  33: { goal: 'Passe le badge vert', judge: (p) => ok(p.name === 'VERT' && p.ms >= 350 && p.ms <= 1100) },
  34: { goal: 'Relie toutes les couleurs', judge: (p, e) => (e === 'complete' ? 'ok' : p.correct ? undefined : 'ko') },
  35: { goal: 'De 1 à 10 dans l’ordre', judge: (p, e) => (e === 'complete' ? 'ok' : p.correct ? undefined : 'ko') },
  36: { goal: 'Tiens dans le vert', judge: () => 'ok' },
}
