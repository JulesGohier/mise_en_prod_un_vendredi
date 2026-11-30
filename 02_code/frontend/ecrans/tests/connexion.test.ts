// Client WebSocket de l'écran joueur (app/lib/connexion.ts) : join, jeton de l'onglet (CL-20),
// battement de cœur, reconnexion toutes les 0,5 s, refus définitif, actions numérotées.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Connexion, adresseServeur, type MemoireOnglet, type SocketMinimal } from '../app/lib/connexion.ts'
import { reglages } from '../app/lib/reglages.ts'
import type { ServerMessage } from '../app/types/contrat.ts'
import { attendre, exemple, jusqua } from './outils.ts'

class FausseSocket implements SocketMinimal {
  readyState = 0
  envoyes: Record<string, unknown>[] = []
  fermee = false
  onopen: ((ev: unknown) => void) | null = null
  onmessage: ((ev: { data: unknown }) => void) | null = null
  onclose: ((ev: { code: number; reason: string }) => void) | null = null
  onerror: ((ev: unknown) => void) | null = null
  readonly url: string
  constructor(url: string) { this.url = url }
  send(data: string) { this.envoyes.push(JSON.parse(data)) }
  close() { this.fermee = true; this.readyState = 3 }
  // côté serveur simulé
  ouvrir() { this.readyState = 1; this.onopen?.({}) }
  recevoir(m: ServerMessage) { this.onmessage?.({ data: JSON.stringify(m) }) }
  couper(code = 1006, reason = '') { this.readyState = 3; this.onclose?.({ code, reason }) }
  types() { return this.envoyes.map((m) => m.type) }
}

function memoire(): MemoireOnglet & { donnees: Map<string, string> } {
  const donnees = new Map<string, string>()
  return { donnees, lire: (c) => donnees.get(c) ?? null, ecrire: (c, v) => { donnees.set(c, v) } }
}

const REGLAGES = { reconnexionMs: 30, pingMs: 20, silenceMs: 120 }

function client(mem = memoire(), reglages = REGLAGES) {
  const sockets: FausseSocket[] = []
  const recus: ServerMessage[] = []
  const etats: string[] = []
  const c = new Connexion({
    url: 'ws://jeu/ws', seat: 'B', memoire: mem, reglages,
    surMessage: (m) => recus.push(m), surEtat: (e) => etats.push(e),
    creerSocket: (url) => { const s = new FausseSocket(url); sockets.push(s); return s },
  })
  return { c, sockets, recus, etats, mem, derniere: () => sockets[sockets.length - 1] }
}

test('les réglages viennent de config/etapes.json : reconnexion toutes les 0,5 s', () => {
  assert.equal(reglages.reconnexionMs, 500)
  assert.equal(reglages.pingMs, 1000)
  assert.equal(reglages.nbEtapes, 6)
  assert.deepEqual(reglages.grille, { cols: 5, rows: 4 }, 'grille fixe : celle de la prod (5 × 4 depuis le 30 nov. 2026)')
  assert.deepEqual(reglages.etapes.map((e) => e.commandes), [7, 9, 11, 12, 14, 15, 18], 'commandes par joueur (composition par geste du 30 nov. 2026, grille de 5 × 4)')
})

test('adresse du WebSocket : même adresse que la page, autre port, ou adresse complète', () => {
  const page = { protocol: 'http:', host: 'poste:8080', hostname: 'poste' }
  assert.equal(adresseServeur('/ws', page), 'ws://poste:8080/ws')
  assert.equal(adresseServeur(':8081/ws', page), 'ws://poste:8081/ws')
  assert.equal(adresseServeur('ws://serveur:9000/jeu', page), 'ws://serveur:9000/jeu')
  assert.equal(adresseServeur('/ws', { ...page, protocol: 'https:' }), 'wss://poste:8080/ws')
})

test('à l\'ouverture : join avec la place ; le jeton du snapshot est gardé dans l\'onglet', () => {
  const { c, derniere, recus, mem } = client()
  c.demarrer()
  derniere().ouvrir()
  assert.deepEqual(derniere().envoyes[0], { type: 'join', seat: 'B', token: null })
  derniere().recevoir({ ...exemple<ServerMessage & { type: 'snapshot' }>('snapshot'), seat: 'B' })
  assert.equal(recus[0].type, 'snapshot')
  assert.equal(mem.lire('mise-en-prod:jeton:B'), '3f6c2a9e-7b41-4d0e-9a52-c1d8e0b7f413')
  c.arreter()
})

test('CL-20 : après un rafraîchissement, le nouvel onglet renvoie le même jeton', () => {
  const mem = memoire()
  mem.ecrire('mise-en-prod:jeton:B', 'jeton-garde')
  const { c, derniere } = client(mem)
  c.demarrer()
  derniere().ouvrir()
  assert.deepEqual(derniere().envoyes[0], { type: 'join', seat: 'B', token: 'jeton-garde' })
  c.arreter()
})

test('ping reçu : pong ; ping envoyé à chaque battement ; le pong du serveur n\'est pas remonté', async () => {
  const { c, derniere, recus } = client()
  c.demarrer()
  derniere().ouvrir()
  derniere().recevoir({ type: 'ping' })
  assert.deepEqual(derniere().envoyes[1], { type: 'pong' })
  await attendre(50)
  assert.ok(derniere().types().includes('ping'))
  derniere().recevoir({ type: 'pong' })
  assert.equal(recus.length, 0)
  c.arreter()
})

test('connexion coupée : nouvel essai après reconnexionMs, puis join avec le jeton', async () => {
  const { c, sockets, derniere, etats } = client()
  c.demarrer()
  derniere().ouvrir()
  derniere().recevoir({ ...exemple<ServerMessage & { type: 'snapshot' }>('snapshot'), seat: 'B', token: 'j1' })
  derniere().couper()
  assert.equal(c.etat, 'perdue')
  assert.equal(sockets.length, 1)
  await jusqua(() => sockets.length === 2, 500, 'le nouvel essai')
  derniere().ouvrir()
  assert.deepEqual(derniere().envoyes[0], { type: 'join', seat: 'B', token: 'j1' })
  assert.deepEqual(etats, ['connexion', 'ouverte', 'perdue', 'connexion', 'ouverte'])
  c.arreter()
})

test('serveur injoignable : un essai toutes les reconnexionMs, sans fin', async () => {
  const { c, sockets, derniere } = client()
  c.demarrer()
  for (let i = 0; i < 3; i++) {
    derniere().couper()
    const n = sockets.length
    await jusqua(() => sockets.length === n + 1, 500, `l'essai ${n + 1}`)
  }
  c.arreter()
  const n = sockets.length
  await attendre(80)
  assert.equal(sockets.length, n, 'plus aucun essai une fois arrêtée')
})

test('serveur muet plus de silenceMs : la socket est abandonnée et rouverte', async () => {
  const { c, sockets, derniere } = client()
  c.demarrer()
  derniere().ouvrir()
  await jusqua(() => sockets.length === 2, 1000, 'la socket de remplacement')
  assert.equal(sockets[0].fermee, true)
  c.arreter()
})

test('fermeture 4000–4999 : refus définitif, pas de nouvel essai', async () => {
  const { c, sockets, derniere } = client()
  c.demarrer()
  derniere().ouvrir()
  derniere().couper(4001, 'Cette place a été ouverte dans un autre onglet.')
  assert.equal(c.etat, 'refusee')
  assert.equal(c.raison, 'Cette place a été ouverte dans un autre onglet.')
  await attendre(80)
  assert.equal(sockets.length, 1)
})

test('action : payload tel quel, numéro d\'envoi croissant, gardé après un rafraîchissement', () => {
  const mem = memoire()
  const a = client(mem)
  a.c.demarrer()
  assert.equal(a.c.action('m-07', { crans: 4 }), false, 'rien ne part avant l\'ouverture')
  a.derniere().ouvrir()
  assert.equal(a.c.action('m-07', { crans: 4 }), true)
  a.c.action('m-01', { on: true })
  assert.deepEqual(a.derniere().envoyes.slice(1), [
    { type: 'action', module: 'm-07', payload: { crans: 4 }, seq: 1 },
    { type: 'action', module: 'm-01', payload: { on: true }, seq: 2 },
  ])
  a.c.arreter()
  const b = client(mem)
  b.c.demarrer()
  b.derniere().ouvrir()
  b.c.action('m-02', { pressed: true, ms: 80 })
  assert.equal(b.derniere().envoyes[1].seq, 3)
  b.c.arreter()
})

test('ready : envoie le prénom', () => {
  const { c, derniere } = client()
  c.demarrer()
  derniere().ouvrir()
  c.pret('Lya')
  assert.deepEqual(derniere().envoyes[1], { type: 'ready', name: 'Lya' })
  c.arreter()
})

test('message illisible ou sans type : ignoré', () => {
  const { c, derniere, recus } = client()
  c.demarrer()
  derniere().ouvrir()
  derniere().onmessage?.({ data: 'pas du json' })
  derniere().onmessage?.({ data: '{"pas":"de type"}' })
  assert.equal(recus.length, 0)
  c.arreter()
})
