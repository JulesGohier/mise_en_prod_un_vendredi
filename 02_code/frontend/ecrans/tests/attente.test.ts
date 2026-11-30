// Attente de l'état final (REGLES.md § 4, décision du 30 nov. 2026) : seul l'état final d'un composant à
// plusieurs clics part au serveur, les diodes une par une.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { creerAttente, garder, prendre } from '../app/lib/attente.ts'
import { lireReglages } from '../app/lib/reglages.ts'
import { CONFIG } from './outils.ts'
import etapes from '../../../config/etapes.json' with { type: 'json' }

test('compteur : chaque clic remplace le précédent, seul le dernier état part', () => {
  const a = creerAttente()
  for (const value of [3, 4, 5, 6, 5]) garder(a, 'm-01', 'MpCompteur', { value })
  assert.deepEqual(prendre(a, 'm-01'), [{ value: 5 }])
  assert.deepEqual(prendre(a, 'm-01'), [], 'plus rien n\'attend')
  assert.equal(a.size, 0)
})

test('diodes : la dernière couleur de chaque diode touchée, dans l\'ordre du premier geste', () => {
  const a = creerAttente()
  garder(a, 'm-02', 'MpDiodes', { index: 2, state: 'vert', states: [0, 0, 1, 0] })
  garder(a, 'm-02', 'MpDiodes', { index: 0, state: 'vert', states: [1, 0, 1, 0] })
  garder(a, 'm-02', 'MpDiodes', { index: 2, state: 'rouge', states: [1, 0, 2, 0] })
  assert.deepEqual(prendre(a, 'm-02').map((p) => [p.index, p.state]), [[2, 'rouge'], [0, 'vert']])
})

test('deux plaques attendent chacune leur état, sans se mêler', () => {
  const a = creerAttente()
  garder(a, 'm-01', 'MpPotar', { value: 2 })
  garder(a, 'm-03', 'MpMatrice', { cells: [true, false], lit: ['A1'] })
  garder(a, 'm-01', 'MpPotar', { value: 4 })
  assert.deepEqual([...a.keys()], ['m-01', 'm-03'])
  assert.deepEqual(prendre(a, 'm-03'), [{ cells: [true, false], lit: ['A1'] }])
  assert.deepEqual(prendre(a, 'm-01'), [{ value: 4 }])
})

test('réglages : les composants à attendre viennent de catalogue.json, les durées de etapes.json', () => {
  const r = lireReglages(etapes)
  assert.deepEqual([...r.aAttendre].sort(), ['MpCompteur', 'MpCurseur', 'MpDiodes', 'MpDip', 'MpLevierCrans', 'MpManivelle',
    'MpMatrice', 'MpMixage', 'MpPotar', 'MpSelecteur', 'MpVanne'])
  assert.equal(r.attenteMs, 1500)
  assert.ok(r.reponseMs > 0 && r.reponseMs < r.attenteMs)
  assert.ok(!r.aAttendre.has('MpPave'), 'le digicode garde sa touche ✓')
})

test('plus aucun compte à rebours : ordres et lancement sans limite (décision du 30 nov. 2026)', () => {
  assert.ok(CONFIG.stages.every((s) => s.orderMs === null))
  assert.equal(CONFIG.timings.launchOrderMs, null)
})
