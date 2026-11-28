// Composant panneau : placement des plaques par emprise (app/lib/grille.ts), planches du bac à sable.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { PanelMessage } from '../app/types/contrat.ts'
import { cases, placer, ranger, type Emprise } from '../app/lib/grille.ts'
import { planches } from '../app/lib/planches.ts'
import { LIBELLES_LONGS, LONGUEUR_MAX_LIBELLE } from '../app/lib/libelles.ts'
import { CONFIG, empriseCatalogue, exemple } from './outils.ts'

const emprises = empriseCatalogue()
const empriseDe = (c: string) => emprises.get(c)

test('le catalogue de mise-en-prod-ui donne 38 composants : 18 sur 1 case, 16 sur 2 en hauteur, 4 en 2 × 2', () => {
  const compte = (e: Emprise) => [...emprises.values()].filter((x) => x === e).length
  assert.equal(emprises.size, 38)
  assert.deepEqual([compte('1'), compte('2v'), compte('2x2')], [18, 16, 4])
})

test('chaque plaque reçoit la zone de grille de son emprise', () => {
  const { places, erreurs } = placer([
    { id: 'a', component: 'MpBascule', col: 1, row: 1 },
    { id: 'b', component: 'MpVanne', col: 2, row: 1 },
    { id: 'c', component: 'MpPave', col: 3, row: 1 },
  ], 6, 5, empriseDe)
  assert.deepEqual(erreurs, [])
  assert.deepEqual(places.map((p) => p.zone), ['1 / 1 / span 1 / span 1', '1 / 2 / span 2 / span 1', '1 / 3 / span 2 / span 2'])
})

test('l\'exemple panel.json du contrat se place sans erreur', () => {
  const p = exemple<PanelMessage>('panel')
  assert.deepEqual(placer(p.modules, p.cols, p.rows, empriseDe, CONFIG.stages[p.stage].singleCell).erreurs, [])
})

test('étape singleCell (4 × 3) : toutes les plaques sur 1 case', () => {
  const modules = [
    { id: 'a', component: 'MpVanne', col: 1, row: 1 },
    { id: 'b', component: 'MpPave', col: 2, row: 1 },
    { id: 'c', component: 'MpBascule', col: 1, row: 2 },
  ]
  const { places, erreurs } = placer(modules, 4, 3, empriseDe, true)
  assert.deepEqual(erreurs, [])
  assert.ok(places.every((p) => p.zone.endsWith('span 1 / span 1')))
  assert.match(placer(modules, 4, 3, empriseDe, false).erreurs.join(), /chevauche/, 'sans singleCell, la vanne prend 2 cases')
})

test('singleCell de etapes.json : les deux grilles 4 × 3, et elles seules', () => {
  for (const s of CONFIG.stages) assert.equal(s.singleCell === true, s.cols === 4 && s.rows === 3, s.id)
})

test('plaque hors de la grille, chevauchement, composant inconnu : signalés, plaque quand même placée', () => {
  const { places, erreurs } = placer([
    { id: 'a', component: 'MpVanne', col: 1, row: 3 },
    { id: 'b', component: 'MpBascule', col: 1, row: 2 },
    { id: 'c', component: 'MpBascule', col: 1, row: 2 },
    { id: 'd', component: 'MpInconnu', col: 9, row: 1 },
  ], 4, 3, empriseDe)
  assert.equal(erreurs.length, 4)
  assert.match(erreurs[0], /sort de la grille/)
  assert.match(erreurs[1], /c chevauche b/)
  assert.match(erreurs[2], /composant inconnu/)
  assert.equal(places[0].zone, '3 / 1 / span 1 / span 1', 'la vanne est rognée à la grille')
  assert.equal(places[3].col, 4, 'col ramenée dans la grille')
})

test('ranger : remplit une grille 6 × 5, le plus grand d\'abord', () => {
  const liste: Emprise[] = ['2x2', '2x2', '2v', '2v', '2v', '2v', '2v', ...Array<Emprise>(12).fill('1')]
  assert.equal(liste.reduce((n, e) => n + cases(e), 0), 30)
  const pos = ranger(liste, 6, 5)
  assert.ok(pos.every((p) => p !== null))
  const modules = liste.map((e, i) => ({ id: `m${i}`, component: e === '1' ? 'MpBascule' : e === '2v' ? 'MpVanne' : 'MpPave', ...pos[i]! }))
  assert.deepEqual(placer(modules, 6, 5, empriseDe).erreurs, [])
})

test('bac à sable : pour chaque grille des étapes, des planches pleines qui montrent les 38 composants', () => {
  const pieces = [...emprises].map(([tag, emprise]) => ({ tag, emprise }))
  for (const s of CONFIG.stages) {
    const ps = planches(pieces.map((p) => ({ ...p, emprise: s.singleCell ? '1' as const : p.emprise })), s.cols, s.rows)
    const vus = new Set(ps.flat().filter((p) => !p.doublon).map((p) => p.tag))
    assert.equal(vus.size, 38, `${s.id} : tous les composants`)
    for (const [i, pl] of ps.entries()) {
      const occupees = pl.reduce((n, p) => n + cases(p.emprise), 0)
      assert.equal(occupees, s.cols * s.rows, `${s.id}, planche ${i + 1} : pleine`)
      const modules = pl.map((p, k) => ({ id: `m${k}`, component: p.tag, col: p.col, row: p.row }))
      assert.deepEqual(placer(modules, s.cols, s.rows, empriseDe, s.singleCell).erreurs, [], `${s.id}, planche ${i + 1}`)
    }
  }
})

test('libellés d\'essai : exactement la longueur maximale de REGLES.md § 3', () => {
  assert.equal(LONGUEUR_MAX_LIBELLE, 22)
  for (const l of LIBELLES_LONGS) assert.equal(l.length, 22, l)
})
