// Tests dans Chrome (puppeteer-core, Chrome déjà installé, rien de téléchargé) : l'application
// générée (nuxt generate) et le faux serveur à la même adresse, comme dans le WAR.
//
//   npm run test:navigateur        (CHROME=/chemin/vers/chrome si Chrome n'est pas à sa place)
//   CAPTURES=dossier npm run test:navigateur   garde des captures d'écran de chaque étape
//   VISIBLE=1 npm run test:navigateur          ouvre une vraie fenêtre Chrome pour regarder
//
// Vérifie : la grille fixe de 5 × 4 tient en 1366 × 768 à chaque étape, cases de même taille,
// plaques vides, libellés de 22 caractères, sans défilement ; trois onglets jouent la démo et une
// étape complètes au clavier, par l'écran
// (ordres lus dans la page, gestes sur les plaques) ; voyant vert qui reste allumé ; aucune taille
// d'écran imposée (décision du 28 nov. 2026) ; CL-20, CL-27 ; polices embarquées chargées, réseau
// vers l'extérieur coupé (L9) ; aucune erreur. Chaque test ferme
// ses onglets même s'il échoue.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import puppeteer, { type Browser, type KeyInput, type Page } from 'puppeteer-core'
import { demarrerFauxServeur } from '../../faux-serveur/serveur.ts'
import { CONFIG } from '../outils.ts'

const CHROME = process.env.CHROME ?? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync)
const PUBLIC = fileURLToPath(new URL('../../.output/public', import.meta.url))
const CAPTURES = process.env.CAPTURES
const VISIBLE = !!process.env.VISIBLE
const ECRAN = { width: 1366, height: 768 }

let navigateur: Browser
let serveur: Awaited<ReturnType<typeof demarrerFauxServeur>>
let base = ''
const erreurs: string[] = []

const capture = async (page: Page, nom: string) => { if (CAPTURES) { mkdirSync(CAPTURES, { recursive: true }); await page.screenshot({ path: `${CAPTURES}/${nom}.png` }) } }

async function ouvrir(chemin: string): Promise<Page> {
  const page = await navigateur.newPage()
  await page.setViewport(ECRAN)
  page.on('pageerror', (e) => erreurs.push(`${chemin} : ${(e as Error).message}`))
  page.on('console', (m) => { if (m.type() === 'error') erreurs.push(`${chemin} : ${m.text()}`) })
  await page.goto(base + chemin, { waitUntil: 'networkidle0' })
  return page
}

before(async () => {
  assert.ok(CHROME, 'Chrome introuvable : donner son chemin dans CHROME')
  assert.ok(existsSync(PUBLIC), 'lancer d\'abord npm run generate')
  const t = CONFIG.timings
  serveur = await demarrerFauxServeur({
    port: 0, hote: '127.0.0.1', statique: PUBLIC, etapes: 2, graine: 11, clavier: true, ouvertureAuto: true, journal: () => {},
    config: { ...CONFIG, timings: { ...t, demoFreeMs: 2000, launchCountdownMs: 1500, transitionMs: 1500, ledMs: 1000, nextOrderDelayMs: 300 } },
  })
  base = `http://127.0.0.1:${serveur.port}`
  navigateur = await puppeteer.launch({
    executablePath: CHROME,
    // VISIBLE=1 : une vraie fenêtre Chrome, ralentie, pour regarder les trois onglets jouer
    headless: !VISIBLE,
    slowMo: VISIBLE ? 25 : 0,
    args: ['--no-first-run', '--no-default-browser-check', ...(VISIBLE ? ['--window-size=1400,920'] : [])],
  })
})

after(async () => {
  await navigateur?.close()
  await serveur?.fermer()
})

test('bac à sable : grille fixe de 5 × 4, cases de même taille à chaque étape, plaques vides, sans défilement', async () => {
  const page = await ouvrir('/bac-a-sable')
  try {
    const bilan: string[] = []
    const cases = new Set<string>()
    for (const id of [...CONFIG.stages.map((s) => s.id), 'tout']) {
      for (let n = 1; ; n++) {
        await page.goto(`${base}/bac-a-sable?etape=${id}&planche=${n}`, { waitUntil: 'networkidle0' })
        await page.waitForFunction(() => document.querySelector('.bac')?.getAttribute('data-mesure'))
        await new Promise((ok) => setTimeout(ok, 150))
        const m = JSON.parse(await page.$eval('.bac', (e) => e.getAttribute('data-mesure') ?? '{}')) as { case: string; taillesDeCase: number; vides: number; defilement: boolean; horsCadre: number; tronques: number; policeMin: number }
        const planches = await page.$$eval('.bac__choix:nth-of-type(2) button', (x) => x.length)
        const modules = await page.$$eval('.plaque:not(.plaque--vide)', (x) => x.length)
        assert.equal(m.defilement, false, `${id} planche ${n} : défilement`)
        assert.equal(m.horsCadre, 0, `${id} planche ${n} : plaques hors de l'écran`)
        assert.equal(m.taillesDeCase, 1, `${id} planche ${n} : toutes les cases de la même taille`)
        assert.equal(modules + m.vides, 20, `${id} planche ${n} : 20 cases`)
        cases.add(m.case)
        bilan.push(`${id} p${n} : ${modules} composants, ${m.vides} vides, case ${m.case}, gravure ≥ ${m.policeMin.toFixed(1)} px, tronqués ${m.tronques}`)
        if (n === 1) await capture(page, `bac-${id}`)
        if (n >= planches) break
      }
    }
    assert.equal(cases.size, 1, `même taille de case à toutes les étapes : ${[...cases].join(', ')}`)
    const [w, h] = [...cases][0].split(' × ').map(Number)
    assert.ok(w >= 250 && w <= 262 && h >= 124 && h <= 134, `case d'environ 256 × 129 : ${w} × ${h}`)
    console.log(bilan.join('\n'))
  } finally { await page.close() }
})

test('L9 : /jouer et /bac-a-sable chargent les deux polices embarquées, aucune requête hors de la machine', async () => {
  const page = await navigateur.newPage()
  const dehors: string[] = []
  try {
    await page.setViewport(ECRAN)
    // réseau coupé : toute requête vers une autre machine que le serveur du jeu est refusée et notée
    await page.setRequestInterception(true)
    page.on('request', (r) => {
      const u = new URL(r.url())
      if (u.protocol === 'data:' || u.protocol === 'blob:' || u.host === new URL(base).host) void r.continue()
      else { dehors.push(r.url()); void r.abort() }
    })
    for (const chemin of ['/jouer', '/bac-a-sable']) {
      await page.goto(base + chemin, { waitUntil: 'networkidle0' })
      const polices = await page.evaluate(async () => {
        await document.fonts.ready
        return [...document.fonts].map((f) => `${f.family.replace(/["']/g, '')} ${f.status}`).sort()
      })
      assert.deepEqual(polices, ['Barlow Condensed loaded', 'JetBrains Mono loaded'], chemin)
    }
    assert.deepEqual(dehors, [], 'requêtes vers l\'extérieur')
  } finally { await page.close() }
})

test('accueil : aucune taille d\'écran imposée, « Prêt » possible dans une petite fenêtre', async () => {
  const page = await navigateur.newPage()
  try {
    await page.setViewport({ width: 1024, height: 640 })
    await page.goto(`${base}/jouer?place=A`, { waitUntil: 'networkidle0' })
    await page.waitForSelector('#prenom')
    await page.type('#prenom', 'Lya')
    assert.equal(await page.$eval('.accueil__bouton', (b) => (b as HTMLButtonElement).disabled), false, '« Prêt » possible')
    assert.equal(await page.$('[role="alert"]'), null, 'aucun message de taille')
    await capture(page, 'accueil-petite-fenetre')
  } finally { await page.close() }
})

// ---------- trois onglets ----------
interface Plaque { id: string; composant: string; libelle: string }

async function lignesAFaire(page: Page): Promise<string[]> {
  return page.$$eval('.ordre__ligne:not(.ordre__ligne--faite) .ordre__texte', (l) => l.map((x) => x.textContent ?? ''))
}
async function plaques(page: Page): Promise<Plaque[]> {
  return page.$$eval('.plaque', (p) => p.map((x) => ({ id: (x as HTMLElement).dataset.module ?? '', composant: (x as HTMLElement).dataset.composant ?? '', libelle: x.querySelector('.mp-engraving')?.textContent?.trim() ?? '' })))
}
const phase = (page: Page) => page.$eval('.ecran-joueur', (e) => e.getAttribute('data-phase') ?? '')

/** les touches qui exécutent une phrase d'ordre sur ce composant (mêmes gestes qu'un joueur au clavier) */
function touches(composant: string, phrase: string): KeyInput[] | null {
  const p = phrase.toLowerCase()
  switch (composant) {
    case 'MpPoussoir': case 'MpChampignon': case 'MpCase': return ['Enter']
    case 'MpBascule': case 'MpTige': return [p.includes('désactiver') ? 'ArrowLeft' : 'ArrowRight']
    case 'MpCle': return [p.includes('déverrouiller') ? 'ArrowRight' : 'ArrowLeft']
    default: return null
  }
}

/** un tour de jeu : chacun lit ses ordres à voix haute, celui qui a la commande agit */
async function tour(pages: Page[], faits: Map<string, number>) {
  const annonces: string[] = []
  for (const p of pages) annonces.push(...await lignesAFaire(p))
  for (const p of pages) {
    const ps = await plaques(p)
    for (const phrase of annonces) {
      const cible = ps.filter((x) => x.libelle && phrase.toLowerCase().includes(x.libelle.toLowerCase())).sort((a, b) => b.libelle.length - a.libelle.length)[0]
      if (!cible) continue
      const cle = `${phrase}|${cible.id}`
      if (Date.now() - (faits.get(cle) ?? 0) < 2500) continue
      const t = touches(cible.composant, phrase)
      if (!t) continue
      faits.set(cle, Date.now())
      await p.bringToFront()
      const zone = await p.$(`.plaque[data-module="${cible.id}"] .mp-hit`)
      if (!zone) continue
      await zone.evaluate((el) => (el as SVGElement).focus())
      for (const k of t) await p.keyboard.press(k)
    }
  }
}

async function jouerJusqua(pages: Page[], fini: () => Promise<boolean>, delai: number, quoi: string) {
  const faits = new Map<string, number>()
  const fin = Date.now() + delai
  while (!(await fini())) {
    if (Date.now() > fin) throw new Error(`délai dépassé : ${quoi}`)
    await tour(pages, faits)
    await new Promise((ok) => setTimeout(ok, 150))
  }
}

test('trois onglets jouent une démo et une étape complètes contre le faux serveur', async () => {
  const pages: Page[] = []
  try {
  for (const place of ['A', 'B', 'C']) pages.push(await ouvrir(`/jouer?place=${place}`))

  // accueil : prénom, « Prêt »
  for (const [i, p] of pages.entries()) {
    await p.bringToFront()
    await p.waitForSelector('#prenom')
    if (i === 0) await capture(p, 'accueil')
    await p.type('#prenom', ['Lya', 'Jules', 'Sam'][i])
    await p.click('.accueil__bouton')
    await p.waitForSelector('.accueil__pret')
  }
  // la démo s'ouvre seule quand les trois sont prêts (faux serveur, --ouverture-auto), d'abord libre
  await pages[0].waitForSelector('.ecran-joueur[data-phase="demo-free"]', { timeout: 8000 })
  assert.match(await pages[0].$eval('.ordre', (e) => e.textContent ?? ''), /Touchez à tout/)
  await capture(pages[0], 'demo-libre')
  // la démo guidée puis son lancement, joués au clavier par l'écran
  await pages[0].waitForSelector('.ecran-joueur[data-phase="demo-guided"]', { timeout: 8000 })
  await capture(pages[0], 'demo-guidee')
  await jouerJusqua(pages, async () => (await phase(pages[0])) === 'countdown', 60000, 'le lancement de la démo')
  await capture(pages[0], 'compte-a-rebours')
  await pages[0].waitForSelector('.ecran-joueur[data-phase="playing"]', { timeout: 8000 })
  assert.match(await pages[0].$eval('.bandeau', (e) => e.textContent ?? ''), /Étape 1\/6.*Cahier des charges/)
  await capture(pages[0], 'etape-1')
  // l'étape 1 complète, jusqu'au nouveau panneau de l'étape 2
  await jouerJusqua(pages, async () => (await phase(pages[0])) === 'transition', 90000, 'la fin de l\'étape 1')
  await capture(pages[0], 'nouveau-panneau')
  for (const p of pages) await p.waitForSelector('.ecran-joueur[data-phase="playing"]', { timeout: 8000 })
  for (const p of pages) assert.match(await p.$eval('.bandeau', (e) => e.textContent ?? ''), /Étape 2\/6.*Développement/)
  await capture(pages[0], 'etape-2')
  assert.equal(await pages[0].$eval('.panneau', (e) => e.getAttribute('data-grille')), '5x4', 'grille fixe, même en développement')
  assert.equal(await pages[0].$$eval('.plaque:not(.plaque--vide)', (x) => x.length), 11, '11 commandes, le reste en plaques vides')

  // voyant : une action validée allume le voyant vert, qui reste allumé (ici bien après ledMs = 1 s)
  const allumees = async () => (await Promise.all(pages.map((p) => p.$$eval('.plaque', (ps) => ps.filter((x) => x.querySelector('.mp-led--on')).map((x) => (x as HTMLElement).dataset.module ?? ''))))).map((l) => l.join())
  await jouerJusqua(pages, async () => (await allumees()).some((l) => l.length > 0), 30000, 'une première action validée en étape 2')
  const vertes = await allumees()
  await capture(pages[vertes.findIndex((l) => l.length > 0)], 'voyant-vert')
  await new Promise((ok) => setTimeout(ok, 2500))
  const encore = await allumees()
  vertes.forEach((l, i) => { for (const id of l.split(',').filter(Boolean)) assert.ok(encore[i].split(',').includes(id), `voyant de ${id} toujours vert`) })

  // CL-27 : ni menu du clic droit ni sélection sur le panneau
  const p0 = pages[0]
  await p0.bringToFront()
  const cl27 = await p0.evaluate(() => {
    const panneau = document.querySelector('.panneau')!
    const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    panneau.dispatchEvent(ev)
    const gravure = document.querySelector('.mp-engraving')!
    return { menu: ev.defaultPrevented, selection: getComputedStyle(panneau).userSelect, gravure: getComputedStyle(gravure).userSelect }
  })
  assert.deepEqual(cl27, { menu: true, selection: 'none', gravure: 'none' })
  await p0.click('.ordre', { count: 2 })
  assert.equal(await p0.evaluate(() => getSelection()?.toString() ?? ''), '', 'double clic : rien de sélectionné')

  // fenêtre réduite en cours de partie : aucun voile, le panneau reste jouable et sans défilement
  await p0.setViewport({ width: 1100, height: 650 })
  await new Promise((ok) => setTimeout(ok, 300))
  const petite = await p0.evaluate(() => ({
    voile: !!document.querySelector('.ecran-joueur__voile-tout'),
    defilement: document.documentElement.scrollHeight > innerHeight || document.documentElement.scrollWidth > innerWidth,
    grise: !!document.querySelector('.mp-mech--disabled'),
  }))
  assert.deepEqual(petite, { voile: false, defilement: false, grise: false })
  await capture(p0, 'petite-fenetre')
  await p0.setViewport(ECRAN)

  // CL-20 : l'onglet B rafraîchi retrouve sa place et son panneau
  const pb = pages[1]
  const avant = (await plaques(pb)).map((x) => x.id + x.libelle).join()
  await pb.bringToFront()
  await pb.reload({ waitUntil: 'networkidle0' })
  await pb.waitForSelector('.plaque')
  assert.equal((await plaques(pb)).map((x) => x.id + x.libelle).join(), avant)
  assert.match(await pb.$eval('.bandeau__place', (e) => e.textContent ?? ''), /Place B · Jules/)
  // après le rafraîchissement, les voyants verts de B sont revenus
  const vertesB = vertes[1].split(',').filter(Boolean)
  if (vertesB.length) await pb.waitForFunction((ids: string[]) => ids.every((id) => document.querySelector(`.plaque[data-module="${id}"] .mp-led--on`)), {}, vertesB)

  } finally { for (const p of pages) await p.close() }
  assert.deepEqual(erreurs, [], 'aucune erreur dans les pages')
})

test('prod : panneau 5 × 4 et ordre de trois actions numérotées, sans défilement', async () => {
  const prod = await demarrerFauxServeur({
    port: 0, hote: '127.0.0.1', statique: PUBLIC, depart: 6, graine: 5, clavier: true, ouvertureAuto: true, journal: () => {},
    config: { ...CONFIG, timings: { ...CONFIG.timings, demoFreeMs: 60000, launchCountdownMs: 500 } },
  })
  const url = `http://127.0.0.1:${prod.port}`
  const pages: Page[] = []
  try {
    for (const [i, place] of ['A', 'B', 'C'].entries()) {
      const p = await navigateur.newPage()
      await p.setViewport(ECRAN)
      p.on('pageerror', (e) => erreurs.push(`prod : ${(e as Error).message}`))
      await p.goto(`${url}/jouer?place=${place}`, { waitUntil: 'networkidle0' })
      await p.type('#prenom', ['Lya', 'Jules', 'Sam'][i])
      await p.click('.accueil__bouton')
      pages.push(p)
    }
    await pages[0].waitForSelector('.ecran-joueur[data-phase="demo-free"]', { timeout: 8000 })
    prod.partie.commande('skipToLaunch')
    await jouerJusqua(pages, async () => (await phase(pages[0])) === 'playing', 20000, 'le lancement vers la prod')
    for (const p of pages) await p.waitForSelector('.ordre__ligne')
    for (const p of pages) {
      await p.bringToFront()
      const m = await p.evaluate(() => {
        const ordre = document.querySelector('.ordre') as HTMLElement
        const de = document.documentElement
        return {
          grille: document.querySelector('.panneau')?.getAttribute('data-grille'),
          lignes: document.querySelectorAll('ol.ordre__lignes .ordre__ligne').length,
          debordeOrdre: ordre.scrollHeight > ordre.clientHeight + 1,
          defilement: de.scrollHeight > innerHeight || de.scrollWidth > innerWidth,
          horsCadre: [...document.querySelectorAll('.plaque')].filter((x) => { const r = x.getBoundingClientRect(); return r.bottom > innerHeight + 0.5 || r.right > innerWidth + 0.5 }).length,
        }
      })
      assert.deepEqual(m, { grille: '5x4', lignes: 3, debordeOrdre: false, defilement: false, horsCadre: 0 })
    }
    await capture(pages[0], 'prod')
  } finally {
    for (const p of pages) await p.close()
    await prod.fermer()
  }
  assert.deepEqual(erreurs, [], 'aucune erreur dans les pages')
})
