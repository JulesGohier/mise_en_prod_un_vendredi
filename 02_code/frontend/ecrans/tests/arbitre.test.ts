// Client WebSocket de la page arbitre (app/lib/arbitre.ts, lot L10) : code envoyé à l'ouverture,
// code refusé (4003) sans nouvel essai, reconnexion après une coupure ou un silence du serveur.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ConnexionArbitre, type EtatArbitre } from '../app/lib/arbitre.ts'
import type { SocketMinimal } from '../app/lib/connexion.ts'
import type { OverviewMessage, ResultMessage } from '../app/types/contrat.ts'
import { attendre, exemple, jusqua } from './outils.ts'

class FausseSocket implements SocketMinimal {
  readyState = 0
  envoyes: Record<string, unknown>[] = []
  fermee = false
  onopen: ((ev: unknown) => void) | null = null
  onmessage: ((ev: { data: unknown }) => void) | null = null
  onclose: ((ev: { code: number; reason: string }) => void) | null = null
  onerror: ((ev: unknown) => void) | null = null
  send(data: string) { this.envoyes.push(JSON.parse(data)) }
  close() { this.fermee = true; this.readyState = 3 }
  ouvrir() { this.readyState = 1; this.onopen?.({}) }
  recevoir(m: unknown) { this.onmessage?.({ data: JSON.stringify(m) }) }
  couper(code = 1006, reason = '') { this.readyState = 3; this.onclose?.({ code, reason }) }
}

function arbitre() {
  const sockets: FausseSocket[] = []
  const recus: (OverviewMessage | ResultMessage)[] = []
  const etats: [EtatArbitre, string][] = []
  const c = new ConnexionArbitre({
    url: 'ws://jeu/ws', code: '482913', reglages: { reconnexionMs: 30, pingMs: 20, silenceMs: 120 },
    surMessage: (m) => recus.push(m), surEtat: (e, r) => etats.push([e, r]),
    creerSocket: () => { const s = new FausseSocket(); sockets.push(s); return s },
  })
  return { c, sockets, recus, etats, derniere: () => sockets[sockets.length - 1]! }
}

test('envoie le code à l’ouverture ; ouverte au premier overview ; overview et result transmis', () => {
  const a = arbitre()
  try {
    a.derniere().ouvrir()
    assert.deepEqual(a.derniere().envoyes, [{ type: 'referee', code: '482913' }])
    assert.equal(a.c.envoyer({ type: 'pause' }), false, 'rien ne part avant que le code soit accepté')
    a.derniere().recevoir({ type: 'ping' })
    a.derniere().recevoir(exemple('overview'))
    a.derniere().recevoir(exemple('result'))
    assert.equal(a.c.etat, 'ouverte')
    assert.deepEqual(a.recus.map((m) => m.type), ['overview', 'result'])
    assert.equal(a.c.envoyer({ type: 'validate', unranked: false, calm: true }), true)
    assert.deepEqual(a.derniere().envoyes.at(-1), { type: 'validate', unranked: false, calm: true })
  } finally { a.c.arreter() }
})

test('code refusé (4003) : définitif, aucun nouvel essai', async () => {
  const a = arbitre()
  try {
    a.derniere().ouvrir()
    a.derniere().couper(4003, 'Code arbitre refusé')
    assert.deepEqual(a.etats.at(-1), ['refusee', 'Code arbitre refusé'])
    await attendre(100)
    assert.equal(a.sockets.length, 1)
  } finally { a.c.arreter() }
})

test('coupure ou silence du serveur : reconnexion, et le code est renvoyé', async () => {
  const a = arbitre()
  try {
    a.derniere().ouvrir()
    a.derniere().recevoir(exemple('overview'))
    a.derniere().couper()
    assert.equal(a.c.etat, 'perdue')
    await jusqua(() => a.sockets.length === 2, 1000, 'la reconnexion')
    a.derniere().ouvrir()
    assert.deepEqual(a.derniere().envoyes, [{ type: 'referee', code: '482913' }])
    // le serveur se tait : la connexion est lâchée puis rouverte
    await jusqua(() => a.sockets.length === 3, 1000, 'la reconnexion après un silence')
    assert.equal(a.sockets[1]!.fermee, true)
  } finally { a.c.arreter() }
})
