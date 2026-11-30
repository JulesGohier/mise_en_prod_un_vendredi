// Trois robots (vrais clients de l'écran, vrais WebSockets) jouent contre le faux serveur :
// accueil, démo complète, une étape complète, lancements, transition, résultat ; et les cas
// limites que l'écran doit tenir : rafraîchissement (CL-20), coupure (CL-21), lancement trop
// tôt (CL-12, CL-15), anti-matraquage, répétitions (CL-04), onglet en attente de l'arbitre
// (CL-22, CL-24), code arbitre. Chaque message reçu est comparé au contrat.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import type { OverviewMessage, Seat, ServerMessage } from '../app/types/contrat.ts'
import { MESSAGE_KEYS } from '../app/types/contrat.ts'
import { demarrerFauxServeur, type OptionsServeur } from '../faux-serveur/serveur.ts'
import { LEURRES } from '../faux-serveur/libelles.ts'
import { LOGIQUES, fauxComposant } from '../faux-serveur/composants.ts'
import { attendre, configRapide, jusqua } from './outils.ts'
import { fairejouer, robot, type Robot } from './robots.ts'

const PLACES: Seat[] = ['A', 'B', 'C']
const CODE = '246810'
const silence = () => {}

/** le faux serveur et trois robots ; la démo s'ouvre seule quand les trois sont prêts (essai rapide) */
async function partie(o: OptionsServeur & { jouer?: boolean } = {}) {
  const { jouer, ...options } = o
  const serveur = await demarrerFauxServeur({ port: 0, hote: '127.0.0.1', config: configRapide(), etapes: 1, graine: 7, ouvertureAuto: true, code: CODE, journal: silence, ...options })
  const robots = PLACES.map((s) => robot(serveur.port, s))
  const arreterJeu = jouer === false ? () => {} : fairejouer(serveur.partie, robots)
  const fin = async () => { arreterJeu(); robots.forEach((r) => r.fermer()); await serveur.fermer() }
  return { serveur, robots, fin }
}

/** une page arbitre : le code d'abord, puis les messages d'arbitre du contrat */
function arbitre(port: number, code = CODE) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`)
  const recus: ServerMessage[] = []
  const a = {
    recus,
    ferme: null as number | null,
    envoyer: (m: object) => ws.send(JSON.stringify(m)),
    derniere: () => recus.filter((m) => m.type === 'overview').at(-1) as OverviewMessage | undefined,
    place: (s: Seat) => a.derniere()?.seats.find((x) => x.seat === s),
    fermer: () => ws.close(),
  }
  ws.onopen = () => a.envoyer({ type: 'referee', code })
  ws.onmessage = (e) => recus.push(JSON.parse(String(e.data)) as ServerMessage)
  ws.onclose = (e) => { a.ferme = e.code }
  return a
}

async function prets(robots: Robot[]) {
  await jusqua(() => robots.every((r) => r.etat.token), 3000, 'les trois snapshots')
  robots.forEach((r, i) => r.connexion.pret(['Lya', 'Jules', 'Sam'][i]))
  await jusqua(() => robots.every((r) => r.etat.name), 3000, 'les trois prénoms')
}

/** suite des phases vues par un robot, sans répétition */
const phases = (r: Robot) => r.recus.flatMap((m) => (m.type === 'stage' ? [`${m.stage}:${m.phase}`] : m.type === 'snapshot' ? [`${m.stage.stage}:${m.stage.phase}`] : []))
  .filter((p, i, t) => p !== t[i - 1])

/** clés du message identiques à celles du contrat, panneau, plaques et ordre compris */
function conforme(m: ServerMessage) {
  const attendues = MESSAGE_KEYS[m.type as keyof typeof MESSAGE_KEYS]
  assert.ok(attendues, `type inconnu du contrat : ${m.type}`)
  assert.deepEqual(Object.keys(m).sort(), Object.keys(attendues).sort(), m.type)
  const panneau = m.type === 'panel' ? m : m.type === 'snapshot' ? m.panel : null
  for (const p of panneau?.modules ?? []) assert.deepEqual(Object.keys(p).sort(), ['col', 'component', 'id', 'label', 'props', 'row', 'value'], 'plaque')
  const ordre = m.type === 'order' ? m : m.type === 'snapshot' ? m.order : null
  if (ordre) {
    assert.deepEqual(Object.keys(ordre).filter((k) => k !== 'type').sort(), ['exclamation', 'lines', 'numbered', 'remainingMs', 'totalMs'], 'ordre')
    for (const l of ordre.lines) assert.deepEqual(Object.keys(l).sort(), ['done', 'text'], 'ligne d\'ordre')
  }
}

test('trois joueurs : accueil, démo complète, étape 1 complète, transition, étape 2', async () => {
  const { robots, fin } = await partie({ etapes: 2 })
  try {
    await prets(robots)
    await jusqua(() => robots.every((r) => r.etat.stage.stage === 2 && r.etat.stage.phase === 'playing'), 20000, 'l\'étape 2')
    const attendu = ['0:lobby', '0:demo-free', '0:demo-guided', '1:countdown', '1:playing', '2:transition', '2:playing']
    for (const r of robots) {
      assert.deepEqual(phases(r), attendu, `phases vues par ${r.seat}`)
      for (const m of r.recus) conforme(m)
      // l'écran a reçu des ordres, des coches, des voyants et la progression
      assert.ok(r.recus.some((m) => m.type === 'order' && m.lines.some((l) => l.done)), `${r.seat} : une action cochée`)
      assert.ok(r.recus.some((m) => m.type === 'status' && m.status === 'ok'), `${r.seat} : un voyant vert`)
      assert.ok(r.recus.some((m) => m.type === 'order' && m.lines.length === 0), `${r.seat} : « Reste à l'écoute »`)
      assert.equal(r.etat.panel?.stage, 2)
      assert.deepEqual([r.etat.panel?.cols, r.etat.panel?.rows], [5, 4], 'grille fixe, même en développement')
      // les 11 commandes du développement, le bouton de lancement en plus chez son porteur (30 nov. 2026, soir)
      const lancement = r.etat.modules.some((m) => m.props.color === 'var(--mp-launch)') ? 1 : 0
      assert.equal(r.etat.modules.length, 11 + lancement, 'les 11 commandes du développement (et le lancement), le reste en plaques vides')
    }
    // la démo : 9 actions d'équipe, sans pénalité ; puis l'étape 1 : 9 actions aussi
    const progres = robots[0].recus.filter((m) => m.type === 'progress')
    assert.ok(progres.some((m) => m.type === 'progress' && m.total === 9 && m.done === 9))
    assert.equal(robots[0].etat.progress.penaltyMs, 0, 'robots sans faute : aucune pénalité')
    assert.ok(robots[0].etat.progress.elapsedMs > 0, 'le chrono tourne en étape')
  } finally { await fin() }
})

test('la dernière étape lancée : « Site en ligne » avec le résultat', async () => {
  const { robots, fin } = await partie({ etapes: 1 })
  try {
    await prets(robots)
    await jusqua(() => robots.every((r) => r.etat.result), 20000, 'le résultat')
    for (const r of robots) {
      assert.equal(r.etat.stage.phase, 'finished')
      assert.equal(r.etat.result?.delivered, true)
      assert.equal(r.etat.result?.actions, 9 + 9 + 2, 'actions de la démo et de l\'étape 1, et les deux lancements')
      for (const m of r.recus) conforme(m)
    }
  } finally { await fin() }
})

test('CL-20 : un onglet rafraîchi retrouve sa place, son panneau et son ordre', async () => {
  const { robots, fin } = await partie({ etapes: 2 })
  try {
    await prets(robots)
    await jusqua(() => robots[1].etat.stage.phase === 'demo-guided' && (robots[1].etat.order?.lines.length ?? 0) > 0, 8000, 'un ordre en démo')
    const b = robots[1]
    const avant = { token: b.etat.token, modules: b.etat.modules.map((m) => m.id + m.label).join(), ordre: b.etat.order?.lines.map((l) => l.text).join() }
    b.jouer = false
    b.rouvrir()
    await jusqua(() => b.etat.token !== null && b.etat.modules.length > 0, 3000, 'le snapshot après rafraîchissement')
    assert.equal(b.etat.token, avant.token, 'même jeton')
    assert.equal(b.etat.name, 'Jules')
    assert.equal(b.etat.modules.map((m) => m.id + m.label).join(), avant.modules, 'même panneau')
    assert.ok(b.recus[0].type === 'snapshot')
    b.jouer = true
    await jusqua(() => robots.every((r) => r.etat.stage.stage === 1), 15000, 'la suite de la partie')
  } finally { await fin() }
})

test('CL-21 : un poste coupé plus de 2 s met la partie en pause ; à son retour, l\'arbitre la reprend', async () => {
  const { serveur, robots, fin } = await partie({ etapes: 2 })
  try {
    await prets(robots)
    await jusqua(() => robots.every((r) => r.etat.stage.phase === 'playing'), 15000, 'l\'étape 1')
    const c = robots[2]
    c.fermer()
    await jusqua(() => robots[0].etat.stage.phase === 'paused', 3000, 'la pause')
    const fige = robots[0].etat.progress.elapsedMs
    await attendre(300)
    assert.equal(robots[0].etat.progress.elapsedMs, fige, 'chrono arrêté pendant la pause')
    c.rouvrir()
    await jusqua(() => c.etat.modules.length > 0, 3000, 'le retour du poste')
    await attendre(300)
    assert.equal(robots[0].etat.stage.phase, 'paused', 'pas de reprise automatique, comme le vrai serveur')
    serveur.partie.commande('resume')
    await jusqua(() => robots[0].etat.stage.phase === 'countdown', 3000, 'le compte à rebours de reprise')
    assert.equal(robots[0].etat.phasePrecedente, 'paused', 'l\'écran sait que c\'est une reprise')
    await jusqua(() => robots.every((r) => r.etat.stage.phase === 'playing'), 3000, 'la reprise')
    await jusqua(() => robots.every((r) => r.etat.stage.stage === 2), 15000, 'la fin de l\'étape 1')
  } finally { await fin() }
})

test('CL-15 et CL-12 : le bouton de lancement pressé trop tôt', async () => {
  const { serveur, robots, fin } = await partie({ etapes: 1, jouer: false })
  try {
    await prets(robots)
    await jusqua(() => robots[0].etat.stage.phase === 'demo-free', 3000, 'la démo')
    const l = serveur.partie.lancement!
    const porteur = robots.find((r) => r.seat === l.porteur)!
    porteur.connexion.action(l.module, { pressed: true, ms: 90 })
    await jusqua(() => porteur.etat.bulles.length > 0, 2000, 'la bulle')
    assert.equal(porteur.etat.bulles[0].message, 'Pas encore !')
    assert.equal(porteur.etat.progress.penaltyMs, 0, 'démo : sans pénalité')
    // on joue la démo, puis on presse le bouton de l'étape 1 avant son ordre
    const stop = fairejouer(serveur.partie, robots)
    await jusqua(() => robots.every((r) => r.etat.stage.phase === 'playing'), 15000, 'l\'étape 1')
    stop()
    const l1 = serveur.partie.lancement!
    const p1 = robots.find((r) => r.seat === l1.porteur)!
    p1.connexion.action(l1.module, { pressed: true, ms: 90 })
    await jusqua(() => p1.etat.bulles.some((b) => b.message === 'Pipeline cassé'), 2000, '« Pipeline cassé »')
    await jusqua(() => robots.every((r) => r.etat.progress.penaltyMs === 10000), 2000, 'les 10 s de pénalité, vues par tous')
    assert.ok(p1.recus.some((m) => m.type === 'status' && m.module === l1.module && m.status === 'ko'), 'voyant orange')
  } finally { await fin() }
})

test('erreurs : 2 s chacune, voyant orange, et trois erreurs en 5 s figent le panneau', async () => {
  const { serveur, robots, fin } = await partie({ etapes: 1, jouer: false })
  try {
    await prets(robots)
    const stop = fairejouer(serveur.partie, robots)
    await jusqua(() => robots.every((r) => r.etat.stage.phase === 'playing'), 15000, 'l\'étape 1')
    stop()
    // un robot tape sur le gros bouton leurre (DEPLOY, SHIP IT…) : aucun ordre ne le demande. Un seul par étape,
    // sur le « appuyer » d'un joueur qui n'a pas le bouton (un geste au plus une fois par panneau, 30 nov. 2026)
    const a = robots.find((r) => r.etat.modules.some((m) => LEURRES.includes(m.label)))
    assert.ok(a, 'un leurre sur un panneau')
    const leurre = a.etat.modules.find((m) => LEURRES.includes(m.label))!
    for (let i = 0; i < 3; i++) { a.connexion.action(leurre.id, { hits: 1 }); await attendre(350) }
    await jusqua(() => a.etat.figeJusqua > Date.now(), 2000, 'le gel du panneau')
    assert.equal(a.etat.figeMessage, 'Trop d\'erreurs : panneau figé')
    assert.equal(a.etat.progress.penaltyMs, 6000)
    assert.ok(a.recus.some((m) => m.type === 'status' && m.module === leurre.id && m.status === 'ko'), 'voyant orange')
  } finally { await fin() }
})

test('mode clavier du faux serveur (tests navigateur) : démo et étape 1 jouables', async () => {
  const serveur = await demarrerFauxServeur({ port: 0, hote: '127.0.0.1', config: configRapide(), etapes: 1, graine: 3, clavier: true, ouvertureAuto: true, journal: silence })
  const robots = PLACES.map((s) => robot(serveur.port, s))
  const stop = fairejouer(serveur.partie, robots)
  try {
    await prets(robots)
    await jusqua(() => robots.every((r) => r.etat.result?.delivered), 20000, 'le résultat')
  } finally { stop(); robots.forEach((r) => r.fermer()); await serveur.fermer() }
})

test('voyant : vert jusqu\'au panneau suivant (même après ledMs et un rafraîchissement), orange 3 s puis éteint', async () => {
  const { serveur, robots, fin } = await partie({ etapes: 2, jouer: false })
  try {
    await prets(robots)
    let stop = fairejouer(serveur.partie, robots)
    await jusqua(() => robots.every((r) => r.etat.stage.stage === 1 && r.etat.stage.phase === 'playing'), 15000, 'l\'étape 1')
    // on laisse jouer jusqu'à une première action validée en étape 1, puis on arrête
    const vert = () => robots.flatMap((r) => r.etat.modules.filter((m) => m.status === 'ok').map((m) => ({ r, id: m.id })))
    await jusqua(() => vert().length > 0, 5000, 'un voyant vert')
    stop()
    const { r, id } = vert()[0]
    await attendre(serveur.partie.cfg.timings.ledMs * 3)
    assert.equal(r.etat.modules.find((m) => m.id === id)?.status, 'ok', 'toujours vert après ledMs')
    r.jouer = false
    r.rouvrir()
    await jusqua(() => r.etat.modules.find((m) => m.id === id)?.status === 'ok', 3000, 'le voyant vert après rafraîchissement')
    // une erreur sur le leurre (un seul par étape, chez qui l'a) : orange, puis éteint (il n'a jamais été validé)
    const rl = robots.find((x) => x.etat.modules.some((m) => LEURRES.includes(m.label)))!
    const leurre = rl.etat.modules.find((m) => LEURRES.includes(m.label))!
    rl.connexion.action(leurre.id, { hits: 1 })
    await jusqua(() => rl.etat.modules.find((m) => m.id === leurre.id)?.status === 'ko', 2000, 'le voyant orange')
    await jusqua(() => rl.etat.modules.find((m) => m.id === leurre.id)?.status === null, 2000, 'le voyant éteint')
    // panneau suivant : plus aucun voyant
    r.jouer = true
    stop = fairejouer(serveur.partie, robots)
    await jusqua(() => robots.every((x) => x.etat.stage.stage === 2), 15000, 'l\'étape 2')
    stop()
    assert.ok(robots.every((x) => x.etat.modules.every((m) => m.status === null)), 'nouveau panneau : voyants éteints')
  } finally { await fin() }
})

test('arbitre (page /faux-arbitre) : code, vue overview, équipe, ouverture de la démo, pause, reprise, pénalité', async () => {
  // comme le vrai serveur : pas d'ouverture automatique de la démo
  const serveur = await demarrerFauxServeur({ port: 0, hote: '127.0.0.1', config: configRapide(), etapes: 1, graine: 4, code: CODE, journal: silence })
  const robots = PLACES.map((s) => robot(serveur.port, s))
  const intrus = arbitre(serveur.port, '000000')
  const anonymes: ServerMessage[] = []
  const anonyme = new WebSocket(`ws://127.0.0.1:${serveur.port}/ws`)
  anonyme.onmessage = (e) => anonymes.push(JSON.parse(String(e.data)) as ServerMessage)
  const a = arbitre(serveur.port)
  try {
    await jusqua(() => intrus.ferme === 4003, 3000, 'le refus du code faux')
    assert.deepEqual(intrus.recus.filter((m) => m.type === 'overview'), [], 'code faux : aucune vue')
    await jusqua(() => !!a.derniere(), 3000, 'la première vue')
    conforme(a.derniere()!)
    a.envoyer({ type: 'setup', team: 'Les Vendredis' })
    await prets(robots)
    await jusqua(() => a.derniere()?.team === 'Les Vendredis' && a.derniere()!.seats.every((s) => s.ready && s.connected && !s.waiting), 3000, 'l\'équipe et les trois postes prêts')
    await attendre(300)
    assert.equal(robots[0].etat.stage.phase, 'lobby', 'sans ouverture automatique, on attend l\'arbitre')
    a.envoyer({ type: 'openDemo' })
    await jusqua(() => robots.every((r) => r.etat.stage.phase === 'demo-free'), 3000, 'la démo ouverte par l\'arbitre')
    const stop = fairejouer(serveur.partie, robots)
    await jusqua(() => robots.every((r) => r.etat.stage.phase === 'playing'), 15000, 'l\'étape 1')
    stop()
    assert.ok(a.derniere()?.launch, 'la vue donne les rôles du lancement')
    a.envoyer({ type: 'pause' })
    await jusqua(() => robots.every((r) => r.etat.stage.phase === 'paused'), 3000, 'la pause')
    a.envoyer({ type: 'resume' })
    await jusqua(() => robots.every((r) => r.etat.stage.phase === 'playing'), 3000, 'la reprise')
    a.envoyer({ type: 'penalty', ms: 15000, reason: 'Écran montré à un coéquipier' })
    await jusqua(() => robots.every((r) => r.etat.progress.penaltyMs === 15000), 3000, 'la pénalité, vue par tous')
    for (const m of a.recus) conforme(m)
    assert.ok(anonymes.length > 0 && anonymes.every((m) => m.type === 'ping'), 'sans code ni place : rien que des ping')
  } finally { intrus.fermer(); anonyme.close(); a.fermer(); robots.forEach((r) => r.fermer()); await serveur.fermer() }
})

test('CL-22, CL-24 : en cours de partie, un nouvel onglet attend l\'arbitre, puis prend la place', async () => {
  const { serveur, robots, fin } = await partie({ etapes: 2, jouer: false })
  const a = arbitre(serveur.port)
  let secours: Robot | null = null
  try {
    await prets(robots)
    await jusqua(() => robots.every((r) => r.etat.stage.phase === 'demo-free'), 3000, 'la démo')
    const b = robots[1]
    const panneau = b.etat.modules.map((m) => m.id + m.label).join()
    // le PC de secours ouvre la place B : un onglet neuf, sans jeton
    secours = robot(serveur.port, 'B')
    await jusqua(() => secours!.etat.attente, 3000, 'l\'écran d\'attente')
    await jusqua(() => a.place('B')?.waiting === true, 3000, 'waiting dans la vue de l\'arbitre')
    secours.connexion.pret('Intrus')
    await attendre(300)
    assert.deepEqual(secours.recus.map((m) => m.type), ['waiting'], 'rien du jeu tant que l\'arbitre n\'a pas accepté')
    assert.equal(b.connexion.etat, 'ouverte', 'l\'onglet en place joue toujours')
    assert.equal(b.etat.name, 'Jules')

    a.envoyer({ type: 'admit', seat: 'B' })
    await jusqua(() => !secours!.etat.attente && secours!.etat.modules.length > 0, 3000, 'le panneau après acceptation')
    assert.equal(secours.etat.name, 'Jules')
    assert.equal(secours.etat.modules.map((m) => m.id + m.label).join(), panneau, 'même panneau')
    assert.notEqual(secours.etat.token, b.etat.token, 'nouveau jeton')
    await jusqua(() => b.connexion.etat === 'refusee', 3000, 'l\'ancien onglet fermé en 4001')
    assert.equal(b.connexion.raison, 'Cette place a été ouverte dans un autre onglet.')
    await jusqua(() => a.place('B')?.waiting === false, 3000, 'plus d\'attente dans la vue')
    for (const m of secours.recus) conforme(m)
  } finally { secours?.fermer(); a.fermer(); await fin() }
})

test('CL-04 : une répétition dans les 300 ms est ignorée sur tous les modules, bascules comprises', async () => {
  const { serveur, robots, fin } = await partie({ etapes: 1, jouer: false })
  try {
    await prets(robots)
    const stop = fairejouer(serveur.partie, robots)
    await jusqua(() => robots.every((r) => r.etat.stage.phase === 'playing'), 15000, 'l\'étape 1')
    stop()
    // laisser passer la fenêtre de CL-04 : un robot a pu toucher la bascule choisie juste avant l'arrêt (ordre fini),
    // et le premier geste du test serait alors ignoré comme une répétition
    await attendre(serveur.partie.cfg.timings.repeatIgnoreMs + 50)
    // une bascule qu'aucun ordre en cours ne demande
    const r = robots[0]
    const vises = new Set(serveur.partie.solutions().filter((s) => s.seat === r.seat).map((s) => s.module))
    const m = r.etat.modules.find((x) => LOGIQUES[x.component] === 'bascule' && !vises.has(x.id) && fauxComposant(x.component)?.but)
    assert.ok(m, 'une bascule libre sur le panneau A')
    const f = fauxComposant(m.component)!
    const v0 = m.value
    const aller = f.but!(m.props, v0, Math.random).geste
    const v1 = f.appliquer!(m.props, v0, aller)
    const retour = f.but!(m.props, v1, Math.random).geste
    const valeur = () => r.etat.modules.find((x) => x.id === m.id)?.value
    // double clic involontaire : le second geste, dans les 300 ms, est ignoré et l'écran recalé
    r.connexion.action(m.id, aller)
    r.connexion.action(m.id, retour)
    await jusqua(() => r.recus.filter((x) => x.type === 'value' && x.module === m.id).length >= 2, 2000, 'les deux valeurs renvoyées')
    assert.ok(isDeepStrictEqual(valeur(), v1), 'la répétition n\'a pas changé la valeur')
    assert.equal(r.etat.progress.penaltyMs, 2000, 'une seule erreur')
    // passé 300 ms, le geste compte (et corrige l'erreur, sans pénalité de plus : CL-03)
    await attendre(serveur.partie.cfg.timings.repeatIgnoreMs + 50)
    r.connexion.action(m.id, retour)
    await jusqua(() => isDeepStrictEqual(valeur(), v0), 2000, 'le retour à la valeur de départ')
    assert.equal(r.etat.progress.penaltyMs, 2000)
  } finally { await fin() }
})

test('ordre expiré : le voyant vert de ses actions cochées s\'éteint (décision du 29 nov., L6)', async () => {
  const cfg = configRapide()
  // le build (étape 3) a des ordres de 2 actions ; 1,5 s par ordre pour le voir expirer à moitié fait
  const config = { ...cfg, stages: cfg.stages.map((s, i) => (i === 3 ? { ...s, orderMs: 1500 } : s)) }
  const { serveur, robots, fin } = await partie({ config, depart: 3, etapes: 3, jouer: false })
  try {
    await prets(robots)
    const stop = fairejouer(serveur.partie, robots)
    // on arrête les robots au compte à rebours, avant le premier ordre du build
    await jusqua(() => robots.every((r) => r.etat.stage.stage === 3), 15000, 'le lancement vers le build')
    stop()
    await jusqua(() => robots.every((r) => r.etat.stage.phase === 'playing') && serveur.partie.solutions().length > 0, 3000, 'les ordres du build')
    const s = serveur.partie.solutions()[0]
    const r = robots.find((x) => x.seat === s.seat)!
    const voyant = () => r.etat.modules.find((m) => m.id === s.module)?.status
    r.connexion.action(s.module, s.geste)
    await jusqua(() => voyant() === 'ok', 2000, 'le voyant vert de l\'action cochée')
    const avant = r.etat.progress.penaltyMs
    await jusqua(() => voyant() === null, 3000, 'le voyant éteint quand l\'ordre expire')
    assert.ok(r.etat.progress.penaltyMs >= avant + 5000, 'les 5 s de l\'ordre expiré')
  } finally { await fin() }
})
