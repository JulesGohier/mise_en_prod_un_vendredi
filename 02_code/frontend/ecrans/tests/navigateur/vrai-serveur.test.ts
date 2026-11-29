// Essai dans Chrome contre le vrai serveur (lot L7) : connexion, rafraîchissement (CL-20), onglet en
// attente de l'arbitre puis accepté (CL-22, CL-24). Sauté sans VRAI_SERVEUR : il faut le serveur Java
// qui tourne, avec les écrans générés dans son WAR.
//
//   cd 02_code/frontend/ecrans && npm run generate
//   cd 02_code/backend && mvn package
//   MISEENPROD_CODE_ARBITRE=135790 java -jar ~/.m2/repository/fish/payara/extras/payara-micro/<version>/payara-micro-<version>.jar \
//     --deploy target/mise-en-prod.war --contextroot / --port 8180 --nocluster
//   VRAI_SERVEUR=http://localhost:8180 CODE_ARBITRE=135790 node --test tests/navigateur/vrai-serveur.test.ts
//
// Sous Git Bash (Windows), lancer Payara avec MSYS_NO_PATHCONV=1 et le chemin Windows du jar
// (C:/Users/…/.m2/…) : sinon `--contextroot /` devient `C:/Program Files/Git/` et /jouer répond 404.
//
// CAPTURES=dossier garde des captures, VISIBLE=1 ouvre une vraie fenêtre. L'essai annule la partie à la
// fin (l'arbitre envoie abort) : le serveur repart de l'accueil pour l'essai suivant.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import puppeteer, { type Page } from 'puppeteer-core'
import type { OverviewMessage, ServerMessage } from '../../app/types/contrat.ts'
import { jusqua } from '../outils.ts'

const BASE = process.env.VRAI_SERVEUR ?? ''
const CODE = process.env.CODE_ARBITRE ?? ''
const CHROME = process.env.CHROME ?? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync)
const CAPTURES = process.env.CAPTURES
const VISIBLE = !!process.env.VISIBLE
const ECRAN = { width: 1366, height: 768 }
const NOMS = ['Lya', 'Jules', 'Sam']

// un onglet caché n'est pas redessiné : on le passe devant avant la capture
const capture = async (page: Page, nom: string) => { if (CAPTURES) { mkdirSync(CAPTURES, { recursive: true }); await page.bringToFront(); await page.screenshot({ path: `${CAPTURES}/${nom}.png` }) } }
/** les plaques du panneau, identifiant et libellé gravé */
const plaques = (p: Page) => p.$$eval('.plaque:not(.plaque--vide)', (x) => x.map((e) => `${(e as HTMLElement).dataset.module} ${e.querySelector('.mp-engraving')?.textContent?.trim() ?? ''}`).join())

test('vrai serveur : connexion, rafraîchissement, onglet en attente puis accepté par l\'arbitre', { skip: BASE ? false : 'VRAI_SERVEUR non défini' }, async () => {
  assert.ok(CHROME, 'Chrome introuvable : donner son chemin dans CHROME')
  assert.ok(CODE, 'donner le code arbitre du serveur dans CODE_ARBITRE')
  const navigateur = await puppeteer.launch({ executablePath: CHROME, headless: !VISIBLE, slowMo: VISIBLE ? 25 : 0, args: ['--no-first-run', '--no-default-browser-check'] })
  const erreurs: string[] = []
  const ouvrir = async (place: string): Promise<Page> => {
    const p = await navigateur.newPage()
    await p.setViewport(ECRAN)
    p.on('pageerror', (e) => erreurs.push(`${place} : ${(e as Error).message}`))
    // le WAR répond 404 hors des pages de l'application et de /_nuxt/ (L7) : Chrome le dit pour /favicon.ico
    p.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) erreurs.push(`${place} : ${m.text()}`) })
    p.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) erreurs.push(`${place} : ${r.status()} ${r.url()}`) })
    await p.goto(`${BASE}/jouer?place=${place}`, { waitUntil: 'networkidle0' })
    return p
  }

  // l'arbitre : une connexion WebSocket qui donne le code, puis envoie les messages d'arbitre du contrat
  const recus: ServerMessage[] = []
  const ws = new WebSocket(`${BASE.replace(/^http/, 'ws')}/ws`)
  const envoyer = (m: object) => ws.send(JSON.stringify(m))
  ws.onmessage = (e) => { const m = JSON.parse(String(e.data)) as ServerMessage; if (m.type === 'ping') envoyer({ type: 'pong' }); recus.push(m) }
  const vue = () => recus.filter((m) => m.type === 'overview').at(-1) as OverviewMessage | undefined
  const place = (s: string) => vue()?.seats.find((x) => x.seat === s)

  try {
    await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko })
    envoyer({ type: 'referee', code: CODE })
    await jusqua(() => !!vue(), 5000, 'l\'overview : code arbitre accepté')
    envoyer({ type: 'abort' }) // une partie laissée en cours repart de l'accueil
    envoyer({ type: 'setup', team: 'Essai L5' })

    // connexion : trois onglets, prénom, « Prêt » (un serveur déjà servi garde les prénoms après abort)
    const [pa, pb, pc] = [await ouvrir('A'), await ouvrir('B'), await ouvrir('C')]
    for (const [i, p] of [pa, pb, pc].entries()) {
      await p.bringToFront()
      await p.waitForSelector('#prenom, .accueil__pret')
      if (await p.$('#prenom')) {
        await p.type('#prenom', NOMS[i])
        await p.click('.accueil__bouton')
        await p.waitForSelector('.accueil__pret')
      }
    }
    await jusqua(() => !!vue()?.seats.every((s) => s.ready && s.connected), 5000, 'les trois postes prêts')
    envoyer({ type: 'openDemo' })
    // un onglet caché n'avance pas les attentes de puppeteer : chacun passe devant avant qu'on l'attende
    for (const p of [pa, pb, pc]) { await p.bringToFront(); await p.waitForSelector('.ecran-joueur[data-vue="jeu"] .plaque:not(.plaque--vide)', { timeout: 8000 }) }
    await capture(pa, 'vrai-demo')

    // CL-20 : B rafraîchi garde sa place et son panneau
    const avantB = await plaques(pb)
    await pb.bringToFront()
    await pb.reload({ waitUntil: 'networkidle0' })
    await pb.waitForSelector('.plaque:not(.plaque--vide)')
    assert.equal(await plaques(pb), avantB, 'même panneau après rafraîchissement')
    assert.match(await pb.$eval('.bandeau__place', (e) => e.textContent ?? ''), /Place B · Jules/)

    // CL-22, CL-24 : le PC de secours ouvre la place A ; il attend l'arbitre, sans rien du jeu
    const avantA = await plaques(pa)
    const secours = await ouvrir('A')
    await secours.waitForSelector('.ecran-joueur[data-vue="attente"]', { timeout: 5000 })
    assert.match(await secours.$eval('.ecran-joueur', (e) => e.textContent ?? ''), /En attente de l'arbitre/)
    assert.equal(await secours.$$eval('.plaque', (x) => x.length), 0, 'aucune plaque tant que l\'arbitre n\'a pas accepté')
    await jusqua(() => place('A')?.waiting === true, 5000, 'waiting dans l\'overview')
    assert.equal(await pa.$('.ecran-joueur__voile-tout'), null, 'l\'onglet en place joue toujours')
    await capture(secours, 'vrai-attente')

    // l'arbitre accepte : le secours reçoit le panneau de A, l'ancien onglet est refusé
    envoyer({ type: 'admit', seat: 'A' })
    await secours.bringToFront()
    await secours.waitForSelector('.ecran-joueur[data-vue="jeu"] .plaque:not(.plaque--vide)', { timeout: 5000 })
    assert.equal(await plaques(secours), avantA, 'le panneau de la place A')
    assert.match(await secours.$eval('.bandeau__place', (e) => e.textContent ?? ''), /Place A · Lya/)
    await pa.bringToFront()
    await pa.waitForFunction(() => document.querySelector('.ecran-joueur__voile-tout')?.textContent?.includes('Connexion refusée'), { timeout: 5000 })
    await jusqua(() => place('A')?.waiting === false, 5000, 'plus d\'attente dans l\'overview')
    await capture(pa, 'vrai-ancien-refuse')
    await capture(secours, 'vrai-accepte')
    assert.deepEqual(erreurs, [], 'aucune erreur dans les pages')
  } finally {
    if (ws.readyState === WebSocket.OPEN) envoyer({ type: 'abort' })
    ws.close()
    await navigateur.close()
  }
})
