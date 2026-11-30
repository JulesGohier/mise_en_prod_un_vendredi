// État de l'écran joueur : application des messages du contrat (app/lib/etat.ts).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { FeedbackMessage, OrderMessage, PanelMessage, ProgressMessage, PropsMessage, ResultMessage, SnapshotMessage, StageMessage, StatusMessage, ValueMessage, WaitingMessage } from '../app/types/contrat.ts'
import { appliquer, bullesVisibles, chronoMs, creerEtat, estFige, panneauJouable, resteOrdreMs } from '../app/lib/etat.ts'
import { exemple } from './outils.ts'

const T0 = 1_000_000

test('snapshot : place, jeton, prénom, étape, progression, panneau et ordre (CL-20)', () => {
  const e = creerEtat('A')
  const s = exemple<SnapshotMessage>('snapshot')
  assert.equal(appliquer(e, s, T0), true)
  assert.equal(e.token, s.token)
  assert.equal(e.name, 'Lya')
  assert.deepEqual(e.stage, s.stage)
  assert.equal(e.modules.length, 1)
  assert.equal(e.modules[0].status, null)
  assert.equal(e.order?.lines[0].text, s.order?.lines[0].text)
  // le snapshot est copié, pas partagé
  e.modules[0].value = false
  assert.equal(s.panel?.modules[0].value, true)
})

test('waiting : l\'onglet attend l\'arbitre, sans rien du jeu, jusqu\'à son snapshot (CL-22, CL-24)', () => {
  const e = creerEtat('A')
  assert.equal(appliquer(e, exemple<WaitingMessage>('waiting'), T0), true)
  assert.equal(e.attente, true)
  assert.equal(e.panel, null)
  appliquer(e, exemple<SnapshotMessage>('snapshot'), T0)
  assert.equal(e.attente, false, 'accepté par l\'arbitre : le snapshot remplace l\'attente')
  assert.equal(e.modules.length, 1)
})

test('panel, value, status et props mettent à jour les plaques', () => {
  const e = creerEtat('A')
  appliquer(e, exemple<PanelMessage>('panel'), T0)
  assert.deepEqual(e.panel, { stage: 1, cols: 5, rows: 4 })
  assert.equal(e.modules.length, 3)
  appliquer(e, exemple<ValueMessage>('value'), T0)
  assert.equal(e.modules.find((m) => m.id === 'm-07')?.value, 4)
  appliquer(e, exemple<StatusMessage>('status'), T0)
  const vanne = e.modules.find((m) => m.id === 'm-07')!
  assert.equal(vanne.status, 'ok')
  assert.equal(vanne.flash, 1, 'un status ok déclenche le halo vert')
  appliquer(e, { type: 'status', module: 'm-07', status: 'ko' }, T0)
  assert.equal(vanne.flash, 1, 'un status ko ne déclenche pas le halo')
  appliquer(e, { type: 'status', module: 'm-07', status: null }, T0)
  assert.equal(vanne.status, null)
  appliquer(e, { type: 'props', module: 'm-01', props: { onLabel: 'I' } }, T0)
  assert.deepEqual(e.modules.find((m) => m.id === 'm-01')?.props, { onLabel: 'I', offLabel: 'OFF' })
  assert.equal(appliquer(e, exemple<PropsMessage>('props'), T0), false, 'module inconnu : ignoré')
})

test('le chrono tourne en étape jouée, et s\'arrête net à la pause ou en transition', () => {
  const e = creerEtat('A')
  appliquer(e, { type: 'stage', stage: 1, name: 'Cahier des charges', phase: 'playing' }, T0)
  appliquer(e, exemple<ProgressMessage>('progress'), T0)
  assert.equal(chronoMs(e, T0 + 1500), 83400 + 1500)
  appliquer(e, { type: 'stage', stage: 1, name: 'Cahier des charges', phase: 'paused' }, T0 + 2000)
  assert.equal(chronoMs(e, T0 + 9000), 83400 + 2000, 'en pause, le chrono reste sur sa valeur')
  assert.equal(e.phasePrecedente, 'playing')
  appliquer(e, { type: 'stage', stage: 1, name: 'Cahier des charges', phase: 'playing' }, T0 + 9000)
  assert.equal(chronoMs(e, T0 + 10000), 83400 + 3000)
})

test('le compte à rebours de l\'ordre s\'écoule localement, sans limite en démo', () => {
  const e = creerEtat('A')
  appliquer(e, exemple<StageMessage>('stage'), T0)
  appliquer(e, exemple<OrderMessage>('order'), T0)
  assert.equal(resteOrdreMs(e, T0 + 2400), 10000)
  assert.equal(resteOrdreMs(e, T0 + 60000), 0, 'jamais négatif')
  appliquer(e, { type: 'stage', stage: 0, name: 'Démo', phase: 'demo-guided' }, T0)
  appliquer(e, { type: 'order', exclamation: 'Allez !', lines: [{ text: 'Faut cocher la case !', done: false }], numbered: false, remainingMs: null, totalMs: null }, T0)
  assert.equal(resteOrdreMs(e, T0 + 5000), null)
})

test('feedback : bulle le temps demandé ; gel du panneau (anti-matraquage)', () => {
  const e = creerEtat('A')
  appliquer(e, { type: 'stage', stage: 2, name: 'Développement', phase: 'playing' }, T0)
  appliquer(e, { type: 'feedback', kind: 'error', message: 'Pipeline cassé', ms: 2000 }, T0)
  assert.deepEqual(bullesVisibles(e, T0 + 1999).map((b) => b.message), ['Pipeline cassé'])
  assert.equal(bullesVisibles(e, T0 + 2000).length, 0)
  appliquer(e, exemple<FeedbackMessage>('feedback'), T0)
  assert.equal(estFige(e, T0 + 2999), true)
  assert.equal(panneauJouable(e, T0 + 2999), false)
  assert.equal(panneauJouable(e, T0 + 3000), true)
})

test('panneau jouable seulement en démo et en étape jouée', () => {
  const e = creerEtat('A')
  for (const [phase, jouable] of [['lobby', false], ['demo-free', true], ['demo-guided', true], ['countdown', false], ['playing', true], ['transition', false], ['paused', false], ['finished', false]] as const) {
    appliquer(e, { type: 'stage', stage: 1, name: 'x', phase }, T0)
    assert.equal(panneauJouable(e, T0), jouable, phase)
  }
})

test('result : gardé jusqu\'à la phase suivante', () => {
  const e = creerEtat('A')
  appliquer(e, { type: 'stage', stage: 6, name: 'Prod', phase: 'finished' }, T0)
  appliquer(e, exemple<ResultMessage>('result'), T0)
  assert.equal(e.result?.delivered, true)
  appliquer(e, { type: 'stage', stage: 0, name: '', phase: 'lobby' }, T0)
  assert.equal(e.result, null)
})

test('battement de cœur et vue de l\'arbitre : sans effet', () => {
  const e = creerEtat('A')
  assert.equal(appliquer(e, { type: 'ping' }, T0), false)
  assert.equal(appliquer(e, exemple('overview'), T0), false)
})
