// Parties complètes dans Chrome contre le vrai serveur (lot L11) : la vraie page /arbitre et trois onglets /jouer,
// du nom de l'équipe à la validation, puis le résultat dans /classement. Trois parties de suite (PARTIES=1 pour une
// seule), sans redémarrer le serveur ni rien toucher à la main. Sauté sans VRAI_SERVEUR.
//
//   cd 02_code && npm run build && npm run poste -- --poste essai --code 135790
//   cd 02_code/frontend/ecrans && VRAI_SERVEUR=http://localhost:8080 CODE_ARBITRE=135790 node --test tests/navigateur/partie-complete.test.ts
//
// Les résultats sont validés pour de vrai, dans le resultats.json du serveur visé : le vider après l'essai, ou lancer
// le poste avec MISEENPROD_RESULTATS vers un dossier d'essai.
//
// Les joueurs : chaque onglet lit ses ordres à l'écran ; la commande est cherchée par son libellé dans les trois
// panneaux, et la valeur demandée se retrouve à partir de la phrase de config/catalogue.json. Le geste se fait au
// clavier, par l'écran, quand le composant en a un. Les 9 composants qui ne se jouent qu'à la souris (badge, câble,
// cadran, disquette, dynamo, manivelle, radar, relier, schéma) reçoivent à la place, par la connexion WebSocket de
// l'onglet, l'action que le composant émettrait. CAPTURES=dossier garde des captures, VISIBLE=1 ouvre une fenêtre.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import puppeteer, { type KeyInput, type Page } from 'puppeteer-core'

const BASE = process.env.VRAI_SERVEUR ?? ''
const CODE = process.env.CODE_ARBITRE ?? ''
const PARTIES = Number(process.env.PARTIES ?? 3)
const CHROME = process.env.CHROME ?? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync)
const CAPTURES = process.env.CAPTURES
const VISIBLE = !!process.env.VISIBLE
const ECRAN = { width: 1366, height: 768 }
const NOMS = ['Lya', 'Jules', 'Sam']
const ACCUEIL = '::-p-text("Accueil : en attente des joueurs")'
/** CL-04 : une seconde action sur le même module à moins de 300 ms est ignorée */
const ACTION_MS = 450
/**
 * REGLES.md § 4, attente du verdict : chez celui qui agit, la coche n'arrive que verdictMs après la fin
 * du geste, et l'écran d'un joueur qui manipule encore reste figé jusque-là. On ne refait donc pas une
 * ligne avant deux attentes et une marge, comptées depuis la fin du geste (sinon : erreur, commande
 * déjà validée retouchée).
 */
const etapes = JSON.parse(readFileSync(new URL('../../../../config/etapes.json', import.meta.url), 'utf8')) as { timings: { verdictMs: number } }
const REESSAI_MS = 2 * etapes.timings.verdictMs + 1500

/** une commande du panneau, telle que le serveur l'envoie (panel ou snapshot, puis value) */
interface Module { id: string; component: string; label: string; props: Record<string, unknown>; value: unknown }
interface Entree { component: string; label: string; phrase?: string; values?: unknown[] }
interface Catalogue { commands: Entree[]; demo: Entree[]; launch: { component: string; buttons: Record<string, string> } }
/** posé dans chaque onglet avant l'application : sa connexion et les commandes de son panneau */
interface Espion { __l11: { ws: WebSocket | null; modules: Record<string, Module> } }

const catalogue = JSON.parse(readFileSync(new URL('../../../../config/catalogue.json', import.meta.url), 'utf8')) as Catalogue
const lancements = Object.values(catalogue.launch.buttons).map((label): Entree => ({ component: catalogue.launch.component, label }))
const ENTREES = new Map([...catalogue.commands, ...catalogue.demo, ...lancements].map((e) => [`${e.component}|${e.label}`, e]))

/** la phrase de l'entrée lue dans le texte d'un ordre : {v} (ce qu'elle dit du but) et {d} (la diode) */
function lire(e: Entree, texte: string): { v: string; d: string } | null {
  const phrase = e.phrase ?? e.label[0]!.toLowerCase() + e.label.slice(1) // un bouton de lancement dit son libellé
  const re = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace('\\{v\\}', '(?<v>.+)').replace('\\{d\\}', '(?<d>.+)')
  const m = new RegExp(`^${re}$`).exec(texte)
  return m ? { v: m.groups?.v ?? '', d: m.groups?.d ?? '' } : null
}

/** la valeur dont la phrase dit `v` (champ `say`), sinon `v` lui-même */
function valeur(e: Entree, v: string): unknown {
  for (const x of e.values ?? []) if (x && typeof x === 'object' && !Array.isArray(x) && (x as { say?: unknown }).say === v) return (x as { value: unknown }).value
  return v
}

/** un pas d'un geste : une touche sur une zone de la plaque (par son aria-label, sinon la première), ou une action envoyée par la connexion de l'onglet */
type Pas = { zone?: string; touche: KeyInput; tenir?: number; apres?: number } | { envoi: Record<string, unknown>; apres?: number }
const fois = (n: number, p: Pas): Pas[] => Array.from({ length: Math.max(0, n) }, () => p)
const fleches = (k: number, plus: KeyInput, moins: KeyInput, zone?: string): Pas[] => fois(Math.abs(k), { zone, touche: k > 0 ? plus : moins })

/** les gestes d'un joueur au clavier qui amènent ce module sur le but (mêmes zones et touches que l'écran) */
function gestes(m: Module, v: string, d: string, but: unknown): Pas[] {
  const p = m.props, n = Number(but), cur = Number(m.value)
  switch (m.component) {
    case 'MpPoussoir': case 'MpChampignon': case 'MpSousCapot': case 'MpCase': return [{ touche: 'Enter' }]
    case 'MpMaintien': return [{ touche: 'Space', tenir: Number(p.duration ?? 2000) + 300 }]
    // 11 par coup : pleine au 10e, les coups suivants ne font rien tant qu'elle se vide
    case 'MpPompe': return fois(12, { touche: 'Enter', apres: 50 })
    // l'aiguille part du centre et y revient une demi-période plus tard
    case 'MpAiguille': return [{ touche: 'Enter', apres: Number(p.period ?? 1630) / 2 }, { touche: 'Enter' }]
    case 'MpTige': case 'MpBascule': case 'MpCle': return [{ touche: but === true ? 'ArrowRight' : 'ArrowLeft' }]
    case 'MpLevierCrans': case 'MpPotar': case 'MpVanne': return fleches(n - cur, 'ArrowRight', 'ArrowLeft')
    case 'MpCompteur': { const s = Number(p.step ?? 1); return fois(Math.abs(n - cur) / s, { zone: n > cur ? `Ajouter ${s}` : `Retirer ${s}`, touche: 'Enter' }) }
    case 'MpCurseur': { const s = Number(p.keyStep ?? 1); return fois(Math.abs(n - cur) / s, { zone: n > cur ? `Plus ${s}` : `Moins ${s}`, touche: 'Enter' }) }
    case 'MpDip': {
      const bits = m.value as boolean[], N = bits.length, noms = (p.labels ?? []) as string[]
      return bits.flatMap((b, i): Pas[] => (((n >> (N - 1 - i)) & 1) === 1) === b ? [] : [{ zone: `Micro-interrupteur ${noms[i] ?? 2 ** (N - 1 - i)}`, touche: 'Enter' }])
    }
    case 'MpSelecteur': return fleches((p.options as string[]).indexOf(String(but)) - cur, 'ArrowRight', 'ArrowLeft')
    case 'MpJoystick': return [{ touche: ({ up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' } as Record<string, KeyInput>)[String(but)]! }]
    case 'MpDiodes': {
      const labels = p.labels as string[], etats = (p.states as { name: string }[]).map((s) => s.name), i = labels.indexOf(d), e = (m.value as number[])[i]!
      return fois((etats.indexOf(String(but)) - e + etats.length) % etats.length, { zone: `Changer l’état de la diode ${labels[i]} (${etats[e]})`, touche: 'Enter' })
    }
    case 'MpFils': { const i = parseInt(v) - 1; return [{ zone: `Couper le fil ${i + 1}, ${(p.wires as { name: string }[])[i]!.name}`, touche: 'Enter' }] }
    case 'MpMolettes': {
      const code = String(m.value)
      const roues = [...String(but)].flatMap((c, i) => fois((Number(c) - Number(code[i]) + 10) % 10, { zone: `Molette ${i + 1} : plus un`, touche: 'Enter', apres: 120 }))
      return [...roues, { zone: 'Valider le code', touche: 'Enter' }]
    }
    case 'MpPave': return [...[...String(but)].map((c): Pas => ({ zone: `Touche ${c}`, touche: 'Enter', apres: 150 })), { zone: 'Valider', touche: 'Enter' }]
    case 'MpTerminal': return [...String(but).split(' ').map((w): Pas => ({ zone: `Mot ${w}`, touche: 'Enter', apres: 150 })), { zone: 'Envoyer la commande', touche: 'Enter' }]
    case 'MpPads': return [...v.split(', ').map((s): Pas => ({ zone: `Pad ${s}`, touche: 'Enter', apres: 150 })), { zone: 'Valider la suite', touche: 'Enter' }]
    case 'MpCollecteurs': return Array.from({ length: Number(p.count ?? 10) - cur + 1 }, (_, k): Pas => ({ zone: `Touche ${cur + k}`, touche: 'Enter' }))
    case 'MpMixage': {
      const voulu = new Map(v.split(', ').map((x) => [x.slice(0, x.lastIndexOf(' ')), Number(x.slice(x.lastIndexOf(' ') + 1))]))
      return (p.names as string[]).flatMap((nom, i) => fleches((voulu.get(nom) ?? 0) - (m.value as number[])[i]!, 'ArrowUp', 'ArrowDown', `Curseur ${nom}`))
    }
    case 'MpMatrice': {
      const cols = Number(p.cols ?? 3), cl = (p.colLabels ?? ['A', 'B', 'C', 'D', 'E', 'F']) as string[], rl = (p.rowLabels ?? ['1', '2', '3', '4', '5', '6']) as string[]
      const voulu = new Set(v.split(/, | et /))
      return (m.value as boolean[]).flatMap((on, i): Pas[] => { const nom = cl[i % cols]! + rl[Math.floor(i / cols)]!; return voulu.has(nom) === on ? [] : [{ zone: `Case ${nom}`, touche: 'Enter' }] })
    }
    // sans geste au clavier : l'action que le composant émet au bout du geste à la souris
    case 'MpRadar': return [{ envoi: { locked: true } }]
    case 'MpManivelle': return [{ envoi: { turns: n } }]
    case 'MpDynamo': return [{ envoi: { held: true } }]
    case 'MpCadran': return [{ envoi: { number: String(but) } }]
    case 'MpSchema': return [{ envoi: { path: but } }]
    case 'MpCable': {
      const ports = p.ports as { label: string; value?: string }[], i = ports.findIndex((x) => x.label === but)
      return [{ envoi: { port: i, label: ports[i]!.label, value: ports[i]!.value ?? ports[i]!.label } }]
    }
    case 'MpDisquette': return [{ envoi: { index: (p.disks as { label: string }[]).findIndex((x) => x.label === but), label: but } }]
    case 'MpBadge': return [{ envoi: { badge: (p.badges as { name: string }[]).findIndex((b) => b.name === but), name: but, ms: 700 } }]
    case 'MpRelier': {
      const bornes = (p.rightOrder ?? [2, 0, 3, 1]) as number[], liens = m.value as number[]
      return bornes.flatMap((left, right): Pas[] => (liens[left]! >= 0 ? [] : [{ envoi: { left, right, correct: true } }]))
    }
    default: throw new Error(`aucun geste pour ${m.component} (${m.label})`)
  }
}

const attendre = (ms: number) => new Promise((ok) => setTimeout(ok, ms))
const capture = async (page: Page, nom: string) => { if (CAPTURES) { mkdirSync(CAPTURES, { recursive: true }); await page.bringToFront(); await page.screenshot({ path: `${CAPTURES}/${nom}.png` }) } }
const cliquer = (page: Page, texte: string) => page.locator(`button::-p-text("${texte}")`).click()

/** posé avant l'application (evaluateOnNewDocument) : garde la connexion de l'onglet et les commandes de son panneau */
function espionner() {
  const W = window.WebSocket
  const l11: Espion['__l11'] = { ws: null, modules: {} }
  ;(window as unknown as Espion).__l11 = l11
  window.WebSocket = class extends W {
    constructor(url: string | URL, protocols?: string | string[]) {
      super(url, protocols)
      l11.ws = this
      this.addEventListener('message', (e) => {
        const m = JSON.parse(String(e.data)) as { type: string; panel?: { modules: Module[] } | null; modules?: Module[]; module?: string; value?: unknown }
        const panel = m.type === 'panel' ? (m as { modules: Module[] }) : m.type === 'snapshot' ? m.panel : null
        if (panel) l11.modules = Object.fromEntries(panel.modules.map((x) => [x.id, x]))
        else if (m.type === 'value' && m.module && l11.modules[m.module]) l11.modules[m.module]!.value = m.value
      })
    }
  }
}

test('vrai serveur : trois parties complètes de suite, de l\'arbitre au classement', { skip: BASE ? false : 'VRAI_SERVEUR non défini' }, async () => {
  assert.ok(CHROME, 'Chrome introuvable : donner son chemin dans CHROME')
  assert.ok(CODE, 'donner le code arbitre du serveur dans CODE_ARBITRE')
  // onglets cachés : sans ces options, Chrome ralentit leurs minuteries et les gestes s'y figent
  const navigateur = await puppeteer.launch({
    executablePath: CHROME, headless: !VISIBLE, slowMo: VISIBLE ? 10 : 0,
    args: ['--no-first-run', '--no-default-browser-check', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
  })
  const erreurs: string[] = []
  let devant: Page | null = null
  const passerDevant = async (p: Page) => { if (devant !== p) { await p.bringToFront(); devant = p } }
  const ouvrir = async (chemin: string, nom: string): Promise<Page> => {
    const p = await navigateur.newPage()
    await p.setViewport(ECRAN)
    await p.evaluateOnNewDocument(espionner)
    p.on('pageerror', (e) => erreurs.push(`${nom} : ${(e as Error).message}`))
    p.on('console', (m) => { if (m.type() === 'error') erreurs.push(`${nom} : ${m.text()}`) })
    p.on('response', (r) => { if (r.status() >= 400) erreurs.push(`${nom} : ${r.status()} ${r.url()}`) })
    p.on('dialog', (d) => void d.accept()) // les confirmations de l'arbitre
    await p.goto(`${BASE}${chemin}`, { waitUntil: 'networkidle0' })
    devant = p
    return p
  }

  let envois = 1_000_000_000 // seq des actions envoyées par le test : il ne sert qu'au journal
  /** exécute les pas sur la plaque ; rien si elle a quitté le panneau (nouvelle étape entre-temps) */
  async function faire(page: Page, m: Module, pas: Pas[]) {
    await passerDevant(page)
    for (const s of pas) {
      if ('envoi' in s) {
        await page.evaluate((message) => (window as unknown as Espion).__l11.ws?.send(JSON.stringify(message)), { type: 'action', module: m.id, payload: s.envoi, seq: ++envois })
      } else {
        const plaque = await page.$(`.plaque[data-module="${m.id}"]`)
        if (!plaque) return
        const zone = await plaque.evaluateHandle((e, label) => [...e.querySelectorAll('.mp-hit')].find((z) => !label || z.getAttribute('aria-label') === label) ?? null, s.zone ?? '')
        const el = zone.asElement()
        if (!el) throw new Error(`${m.component} « ${m.label} » : pas de zone « ${s.zone} »`)
        await el.evaluate((z) => (z as SVGElement).focus())
        if (s.tenir) { await page.keyboard.down(s.touche); await attendre(s.tenir); await page.keyboard.up(s.touche) } else await page.keyboard.press(s.touche)
      }
      await attendre(s.apres ?? ACTION_MS)
    }
  }

  /**
   * ce que montre un onglet : ses lignes d'ordre à faire (en prod, la suivante seulement) et les commandes de son panneau.
   * Un onglet qui attend un verdict (voyant orange) a son ordre figé (REGLES.md § 4) : ses lignes ne sont pas relues.
   */
  const lecture = (p: Page) => p.evaluate(() => {
    const lignes = [...document.querySelectorAll('.ordre__ligne:not(.ordre__ligne--faite) .ordre__texte')].map((x) => x.textContent ?? '')
    const fige = !!document.querySelector('.mp-led--busy')
    return { lignes: fige ? [] : document.querySelector('ol.ordre__lignes') ? lignes.slice(0, 1) : lignes, modules: Object.values((window as unknown as Espion).__l11.modules) }
  })

  /** un tour : chacun lit ses ordres à voix haute, celui qui a la commande agit */
  async function tour(pages: Page[], faits: Map<string, number>) {
    const etats = await Promise.all(pages.map(lecture))
    for (const texte of etats.flatMap((e) => e.lignes)) {
      const phrase = texte.replace(/^Faut /, '').replace(/ !$/, '')
      for (const [k, e] of etats.entries()) for (const m of e.modules) {
        const entree = ENTREES.get(`${m.component}|${m.label}`)
        const lu = entree && lire(entree, phrase)
        if (!entree || !lu) continue
        const cle = `${texte}|${m.id}`
        if (Date.now() - (faits.get(cle) ?? 0) < REESSAI_MS) continue // le temps que la coche revienne
        await faire(pages[k]!, m, gestes(m, lu.v, lu.d, valeur(entree, lu.v)))
        faits.set(cle, Date.now())
      }
    }
  }

  const arbitre = await ouvrir('/arbitre', 'arbitre')
  const joueurs: Page[] = []
  try {
    await arbitre.type('input[aria-label="Code d\'accès"]', CODE)
    await cliquer(arbitre, 'Entrer')
    await arbitre.waitForSelector('.arbitre__grille', { timeout: 5000 })
    // une partie laissée en cours, puis une équipe déjà nommée : on repart d'un accueil vide
    if (!(await arbitre.$(ACCUEIL))) { await cliquer(arbitre, 'Abandonner la partie'); await arbitre.waitForSelector(ACCUEIL) }
    if (await arbitre.$('button::-p-text("Nouvelle équipe")')) await cliquer(arbitre, 'Nouvelle équipe')
    for (const place of ['A', 'B', 'C']) joueurs.push(await ouvrir(`/jouer?place=${place}`, place))

    const equipes: string[] = []
    for (let n = 1; n <= PARTIES; n++) {
      const equipe = `Essai L11 ${Date.now().toString(36)} n°${n}`
      equipes.push(equipe)
      await passerDevant(arbitre)
      // fill, pas type : après une validation, le champ garde le nom de l'équipe précédente
      await arbitre.locator('input[aria-label="Nom de l\'équipe"]').fill(equipe)
      await cliquer(arbitre, 'Enregistrer')
      await arbitre.waitForSelector(`::-p-text("${equipe}")`)
      for (const [i, p] of joueurs.entries()) {
        await passerDevant(p)
        await p.waitForSelector('#prenom', { timeout: 10_000 })
        await p.type('#prenom', NOMS[i]!)
        await p.click('.accueil__bouton')
        await p.waitForSelector('.accueil__pret')
      }
      await passerDevant(arbitre)
      await cliquer(arbitre, 'Ouvrir la démo')
      await joueurs[0]!.waitForSelector('.ecran-joueur[data-phase="demo-free"]', { timeout: 10_000 })
      // la première partie joue toute la démo (60 s libres, puis guidée) ; les suivantes passent au lancement
      if (n > 1) await cliquer(arbitre, 'Passer au lancement')

      const debut = Date.now(), faits = new Map<string, number>()
      const finie = async () => (await Promise.all(joueurs.map((p) => p.$('.resultat__titre')))).every(Boolean)
      while (!(await finie())) {
        if (Date.now() - debut > 20 * 60_000) throw new Error(`partie ${n} : pas finie en 20 min`)
        // CL-21 : la reprise est une intervention de l'arbitre, que ce test ne fait pas
        if (await arbitre.$('::-p-text("En pause")')) throw new Error(`partie ${n} : en pause (CL-21), un onglet ou le serveur s'est tu plus de 2 s ; voir la ligne « pause » du journal`)
        await tour(joueurs, faits)
        await attendre(150)
      }
      for (const p of joueurs) assert.equal(await p.$eval('.resultat__titre', (e) => e.textContent?.trim()), 'Site en ligne', `partie ${n} livrée`)
      await capture(joueurs[0]!, `partie-${n}-resultat`)

      await passerDevant(arbitre)
      await arbitre.waitForSelector('.arbitre__resultat ::-p-text("Site en ligne")', { timeout: 5000 })
      const resume = (await arbitre.$eval('.arbitre__resultat p:nth-of-type(2)', (e) => e.textContent ?? '')).replace(/\s+/g, ' ').trim()
      console.log(`partie ${n} : ${resume} · jouée en ${Math.round((Date.now() - debut) / 1000)} s`)
      if (n === 3) await arbitre.locator('label::-p-text("Jouée au calme") input').click()
      await capture(arbitre, `partie-${n}-arbitre`)
      await cliquer(arbitre, 'Valider le résultat')
      await arbitre.waitForSelector(ACCUEIL, { timeout: 5000 })
    }

    // le classement public : les équipes validées, classées, la 3e « au calme »
    const classement = await ouvrir('/classement', 'classement')
    await classement.waitForSelector('tbody tr')
    const lignes = await classement.$$eval('tbody tr', (l) => l.map((x) => [...x.querySelectorAll('td')].map((c) => c.textContent?.trim() ?? '')))
    for (const [i, equipe] of equipes.entries()) {
      const l = lignes.find((x) => x[1]?.startsWith(equipe))
      assert.ok(l, `${equipe} au classement`)
      assert.match(l[0]!, /^\d+$/, `${equipe} a un rang`)
      assert.equal(l[2], 'livré')
      if (i === 2) assert.match(l[1]!, /au calme/)
    }
    await capture(classement, 'classement')
    assert.deepEqual(erreurs, [], 'aucune erreur dans les pages')
  } finally {
    await navigateur.close()
  }
})
