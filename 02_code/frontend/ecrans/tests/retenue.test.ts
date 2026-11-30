// Retenue du verdict chez celui qui agit (app/lib/retenue.ts, REGLES.md § 4, décision du 30 nov. 2026).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { FeedbackMessage, OrderMessage, ProgressMessage, StatusMessage, ValueMessage } from '../app/types/contrat.ts'
import { creerRetenue, debutGeste, finGeste, liberer, mettreDeCote, retient, vider } from '../app/lib/retenue.ts'
import { exemple } from './outils.ts'

const T0 = 1_000_000, ATTENTE = 1500
const statut: StatusMessage = { type: 'status', module: 'm-07', status: 'ok' }

test('sans geste, rien n\'est retenu', () => {
  const r = creerRetenue()
  assert.equal(retient(r, T0), false)
  assert.equal(mettreDeCote(r, statut, T0), false)
  assert.deepEqual(r.file, [])
})

test('pendant un geste : voyant orange, et ce qui trahit le résultat est mis de côté', () => {
  const r = creerRetenue()
  debutGeste(r, 'm-07')
  assert.equal(retient(r, T0), true)
  assert.deepEqual([...r.enCours], ['m-07'])
  const bulle: FeedbackMessage = { type: 'feedback', kind: 'error', message: 'Action demandée par aucun ordre', ms: 2000 }
  for (const m of [statut, exemple<OrderMessage>('order'), exemple<ProgressMessage>('progress'), bulle]) {
    assert.equal(mettreDeCote(r, m, T0), true, `${m.type} retenu`)
  }
  // la valeur ne dit rien du résultat ; le gel de l'anti-matraquage doit passer tout de suite
  assert.equal(mettreDeCote(r, exemple<ValueMessage>('value'), T0), false)
  assert.equal(mettreDeCote(r, exemple<FeedbackMessage>('feedback'), T0), false, 'le gel (contrat/feedback.json) passe')
  assert.equal(r.file.length, 4)
})

test('après le geste : rien avant verdictMs, puis la file dans l\'ordre et plus de voyant orange', () => {
  const r = creerRetenue()
  debutGeste(r, 'm-07')
  mettreDeCote(r, statut, T0 + 100)
  finGeste(r, 'm-07', T0 + 200, ATTENTE)
  mettreDeCote(r, exemple<OrderMessage>('order'), T0 + 300)
  assert.equal(liberer(r, T0 + 200 + ATTENTE - 1), null, 'encore en attente')
  assert.deepEqual([...r.enCours], ['m-07'])
  const file = liberer(r, T0 + 200 + ATTENTE)
  assert.deepEqual(file?.map((x) => [x.m.type, x.recu]), [['status', T0 + 100], ['order', T0 + 300]], 'dans l\'ordre, avec l\'heure de réception')
  assert.deepEqual([...r.enCours], [])
  assert.equal(mettreDeCote(r, statut, T0 + 200 + ATTENTE), false, 'plus rien de retenu')
})

test('un nouveau geste prolonge l\'attente ; un doigt encore posé la tient', () => {
  const r = creerRetenue()
  finGeste(r, 'm-01', T0, ATTENTE)
  debutGeste(r, 'm-02')
  assert.equal(retient(r, T0 + 10 * ATTENTE), true, 'doigt posé sur m-02')
  finGeste(r, 'm-02', T0 + 10 * ATTENTE, ATTENTE)
  assert.equal(retient(r, T0 + 11 * ATTENTE - 1), true)
  assert.equal(retient(r, T0 + 11 * ATTENTE), false)
  assert.deepEqual([...r.enCours].sort(), ['m-01', 'm-02'])
})

test('vider rend tout tout de suite (nouveau panneau, nouvelle étape…) et repart de zéro', () => {
  const r = creerRetenue()
  debutGeste(r, 'm-07')
  mettreDeCote(r, statut, T0)
  assert.equal(vider(r).length, 1)
  assert.equal(retient(r, T0), false)
  assert.deepEqual([...r.enCours], [])
})
