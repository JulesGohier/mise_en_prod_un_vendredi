/**
 * Partie factice pour l'écran joueur (lot L5) : elle suit le déroulé de REGLES.md (accueil,
 * démo libre puis guidée, lancement, compte à rebours, étapes, transitions, résultat) avec les
 * durées, pénalités et grilles de config/etapes.json, mais ses panneaux, ses ordres et son
 * jugement sont factices (le vrai moteur est le lot L6, le vrai serveur le lot L7).
 * Places, jetons et arbitre suivent le vrai serveur (SPEC_LOTS.md, L7) : code arbitre, onglet
 * en attente accepté par `admit`, ni ouverture de la démo ni reprise automatiques.
 *
 * Elle ne parle qu'en messages du contrat (02_code/contrat/). Le transport est à part
 * (serveur.ts) : on lui donne un `Lien` par connexion.
 */
import { randomInt, randomUUID } from 'node:crypto'
import type { OverviewMessage, Order, Phase, Progress, Seat, ServerMessage, Stage } from '../app/types/contrat.ts'
import { ranger } from '../app/lib/grille.ts'
import { FAUX, choisir, fauxComposant, type But, type FauxComposant, type Hasard, type Payload } from './composants.ts'
import { EXCLAMATIONS, LANCEMENTS, LEURRES, RESERVES, type Commande } from './libelles.ts'
import { GESTES, GESTE_LANCEMENT, repartirGestes } from './gestes.ts'

// ---------- configuration (forme de config/etapes.json) ----------
export interface ConfigEtape {
  id: string; name: string; cols: number; rows: number
  ordersPerPlayer: number; actionsPerOrder: number; orderMs: number | null; ordered: boolean
  split: { own: number; first: number; second: number }
  launch: { announcer: string; holder: string } | null
  /** ancienne règle (grilles 4 × 3) : sans effet depuis la grille fixe (5 × 4) */
  singleCell?: boolean
  /** au plus tant de fois le même geste sur un panneau : 1, ou 2 en prod (décision du 30 nov. 2026) */
  gestureMax: number
  /** pour l'équipe : { geste: nombre de commandes } (lot L1, décision du 30 nov. 2026) */
  composition: Record<string, number>
}
export interface ConfigJeu {
  penalties: { errorMs: number; expiredOrderMs: number; launchMs: number }
  timings: {
    tickMs: number; limitMs: number; launchOrderMs: number | null; launchCountdownMs: number; launchLockMs: number
    transitionMs: number; nextOrderDelayMs: number; correctionMs: number; repeatIgnoreMs: number
    spam: { errors: number; windowMs: number; freezeMs: number }
    ledMs: number; demoFreeMs: number; pingMs: number; pauseAfterMs: number; resumeCountdownMs: number
  }
  stages: ConfigEtape[]
}

export interface OptionsPartie {
  config: ConfigJeu
  graine?: number
  /** dernière étape jouée avant le résultat (1 à 6) */
  etapes?: number
  /** étape qui suit la démo (1 par défaut ; 6 pour essayer directement la prod) */
  depart?: number
  /** essais rapides : ouvre la démo dès que les trois joueurs sont prêts (le vrai serveur attend toujours openDemo) */
  ouvertureAuto?: boolean
  /** code de la page arbitre ; sinon MISEENPROD_CODE_ARBITRE, sinon 6 chiffres tirés et écrits au journal (comme L7) */
  code?: string
  /** ordres seulement sur des composants qu'un robot sait jouer au clavier (tests navigateur) */
  clavier?: boolean
  journal?: (ligne: string) => void
}

export interface Lien { envoyer(m: ServerMessage): void; fermer(code: number, raison: string): void }

/** une connexion : rien tant qu'elle n'a envoyé ni `join` ni `referee` */
interface Session { lien: Lien; poste: Poste | null; arbitre: boolean; attend: Seat | null }

// ---------- état ----------
const PLACES: readonly Seat[] = ['A', 'B', 'C']
const AUTRE_ONGLET = 'Cette place a été ouverte dans un autre onglet.'
const EN_JEU: readonly Phase[] = ['demo-free', 'demo-guided', 'countdown', 'playing', 'transition']

interface ModuleFaux {
  id: string; tag: string; label: string; col: number; row: number
  props: Record<string, unknown>; value: unknown
  commande: Commande
  role: 'normal' | 'lancement' | 'leurre'
  reserve: boolean
}
interface LigneFaux { cible: Seat; module: string; but: But; texte: string; done: boolean }
interface OrdreFaux { exclamation: string; lignes: LigneFaux[]; numbered: boolean; totalMs: number | null; resteMs: number | null; lancement: boolean; forme: Seat[] }

interface Poste {
  seat: Seat
  token: string | null
  name: string | null
  lien: Lien | null
  vu: number
  panneau: ModuleFaux[]
  ordre: OrdreFaux | null
  /** formes des ordres qu'il reste à lire dans l'étape (une forme = les places visées) */
  scenario: Seat[][]
  /** prochain ordre dans… (ms de jeu) après une réussite */
  prochainDans: number | null
  figeJusqua: number
  erreurs: number[]
  dernierGeste: Map<string, number>
  derniereErreur: Map<string, { avant: string; t: number }>
  leds: Map<string, ReturnType<typeof setTimeout>>
  /** modules validés dans l'étape : leur voyant reste vert jusqu'au panneau suivant */
  valides: Set<string>
  /** modules d'un ordre réussi dans l'étape : leur voyant reste vert même si un autre ordre expire */
  servis: Set<string>
}

/** générateur reproductible (mulberry32) */
function hasard(graine: number): Hasard {
  let a = graine >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
function melanger<T>(r: Hasard, t: T[]): T[] {
  for (let i = t.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [t[i], t[j]] = [t[j], t[i]] }
  return t
}
const minuscule = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)


export class FaussePartie {
  readonly o: Required<OptionsPartie>
  readonly cfg: ConfigJeu
  private r: Hasard
  postes: Record<Seat, Poste>
  phase: Phase = 'lobby'
  /** phase interrompue par la pause, et ce qu'il lui restait */
  private enPause: { phase: Phase; reste: number } | null = null
  /** le compte à rebours en cours est celui d'une reprise */
  private reprise = false
  /** index dans config.stages : 0 = démo, puis 1 à 6 */
  etape = 0
  private restePhase = 0
  chrono = 0
  penalites = 0
  erreurs = 0
  expires = 0
  actions = 0
  fait = 0
  total = 0
  private roles: Record<string, Seat> = { A: 'A', B: 'B', C: 'C' }
  lancement: { annonceur: Seat; porteur: Seat; module: string; actif: boolean; verrouJusqua: number } | null = null
  private libellesEtapePrecedente = new Set<string>()
  private dernierTic = Date.now()
  private tic: ReturnType<typeof setInterval>
  private battement: ReturnType<typeof setInterval>
  private resync = 0
  private ouverture: ReturnType<typeof setTimeout> | null = null

  constructor(options: OptionsPartie) {
    const code = options.code ?? (process.env.MISEENPROD_CODE_ARBITRE || null)
    this.o = { graine: Date.now() % 1e9, etapes: options.config.stages.length - 1, depart: 1, ouvertureAuto: false, clavier: false, journal: (l) => console.log(l), ...options, code: code ?? String(randomInt(1_000_000)).padStart(6, '0') }
    if (code === null) this.o.journal(`code arbitre : ${this.o.code}`)
    this.cfg = options.config
    this.r = hasard(this.o.graine)
    this.postes = Object.fromEntries(PLACES.map((s) => [s, this.nouveauPoste(s)])) as Record<Seat, Poste>
    this.tic = setInterval(() => this.tiquer(), this.cfg.timings.tickMs)
    this.battement = setInterval(() => this.battre(), this.cfg.timings.pingMs)
    this.vueArbitre = setInterval(() => this.envoyerVue(), 500)
    this.o.journal(`faux serveur : graine ${this.o.graine}, étapes ${this.o.depart} à ${this.o.etapes} après la démo${this.o.clavier ? ', ordres jouables au clavier' : ''}`)
  }

  private nouveauPoste(seat: Seat): Poste {
    return { seat, token: null, name: null, lien: null, vu: 0, panneau: [], ordre: null, scenario: [], prochainDans: null, figeJusqua: 0, erreurs: [], dernierGeste: new Map(), derniereErreur: new Map(), leds: new Map(), valides: new Set(), servis: new Set() }
  }

  arreter() {
    clearInterval(this.tic)
    clearInterval(this.battement)
    clearInterval(this.vueArbitre)
    if (this.ouverture) clearTimeout(this.ouverture)
    for (const p of Object.values(this.postes)) p.leds.forEach(clearTimeout)
  }

  // ---------- connexions ----------
  /** toutes les connexions ouvertes : chacune reçoit le `ping` */
  private liens = new Set<Lien>()
  /** onglets qui attendent que l'arbitre les accepte sur une place tenue (CL-22, CL-24) */
  private attente: Record<Seat, Session[]> = { A: [], B: [], C: [] }

  /** une connexion s'ouvre : rien tant qu'elle n'a envoyé ni `join` ni `referee` */
  connecter(lien: Lien) {
    const session: Session = { lien, poste: null, arbitre: false, attend: null }
    this.liens.add(lien)
    return {
      recevoir: (brut: string) => this.recevoir(session, brut),
      fermer: () => {
        this.liens.delete(lien)
        this.arbitres.delete(lien)
        if (session.attend) { this.attente[session.attend] = this.attente[session.attend].filter((s) => s !== session); this.envoyerVue() }
        if (session.poste && session.poste.lien === lien) { session.poste.lien = null; this.o.journal(`place ${session.poste.seat} déconnectée`) }
      },
    }
  }

  // ---------- arbitre (page /faux-arbitre, en attendant le lot L10) ----------
  /** connexions qui ont donné le code : elles reçoivent `overview` et envoient les messages d'arbitre du contrat */
  private arbitres = new Set<Lien>()
  private vueArbitre: ReturnType<typeof setInterval>
  equipe: string | null = null

  private authentifier(session: Session, code: unknown) {
    if (code !== this.o.code) { this.o.journal('code arbitre refusé'); session.lien.fermer(4003, 'Code arbitre refusé'); return }
    session.arbitre = true
    this.arbitres.add(session.lien)
    this.o.journal('arbitre connecté')
    session.lien.envoyer(this.vue())
  }

  private arbitrer(m: Record<string, unknown>) {
    switch (m.type) {
      case 'setup':
        if (typeof m.team === 'string') { this.equipe = m.team.trim().slice(0, 40) || null; this.o.journal(`arbitre : équipe ${this.equipe}`) }
        break
      case 'penalty':
        if (typeof m.ms === 'number' && m.ms > 0 && m.ms <= 60000) {
          this.o.journal(`arbitre : pénalité de ${m.ms / 1000} s (${String(m.reason ?? '')})`)
          this.penaliser(m.ms)
        }
        break
      case 'openDemo': case 'skipToLaunch': case 'restartDemo': case 'pause': case 'resume': case 'abort': case 'validate':
        this.commande(m.type)
        break
      case 'admit':
        if (PLACES.includes(m.seat as Seat)) this.admettre(m.seat as Seat)
        break
    }
    this.envoyerVue()
  }

  /** `overview` : état des postes, avancement, rôles du lancement (REGLES.md § 9) */
  vue(): OverviewMessage {
    return {
      type: 'overview',
      team: this.equipe,
      stage: this.stage(),
      progress: this.progres(),
      seats: this.liste().map((p) => ({ seat: p.seat, name: p.name, connected: this.present(p), ready: p.name !== null, waiting: this.attente[p.seat].length > 0 })),
      launch: this.lancement ? { announcer: this.lancement.annonceur, holder: this.lancement.porteur } : null,
    }
  }

  private envoyerVue() {
    if (!this.arbitres.size) return
    const v = this.vue()
    for (const l of this.arbitres) l.envoyer(v)
  }

  private recevoir(session: Session, brut: string) {
    let m: { type?: unknown; [k: string]: unknown }
    try { m = JSON.parse(brut) } catch { return }
    if (!m || typeof m !== 'object') return
    const p = session.poste
    const joueur = p !== null && p.lien === session.lien
    if (joueur) p.vu = Date.now()
    const libre = !session.poste && !session.attend && !session.arbitre
    switch (m.type) {
      case 'join': if (libre) this.rejoindre(session, m); return
      case 'referee': if (libre) this.authentifier(session, m.code); return
      case 'ping': return session.lien.envoyer({ type: 'pong' })
      case 'pong': return
      case 'ready':
        if (joueur && typeof m.name === 'string') this.pret(p, m.name)
        return
      case 'action':
        if (joueur && typeof m.module === 'string' && m.payload && typeof m.payload === 'object') this.agir(p, m.module, m.payload as Payload)
        return
      default:
        if (session.arbitre) this.arbitrer(m)
    }
  }

  private rejoindre(session: Session, m: Record<string, unknown>) {
    const seat = m.seat as Seat
    if (!PLACES.includes(seat)) { session.lien.fermer(4002, 'Place inconnue'); return }
    const p = this.postes[seat]
    if (p.token === null || m.token === p.token) this.prendre(session, seat, p.token === null) // CL-20
    else if (this.phase === 'lobby') { this.o.journal(`place ${seat} reprise par un nouvel onglet`); this.prendre(session, seat, true) } // CL-24 : à l'accueil, le dernier remplace l'autre
    else { // CL-22, CL-24 : en cours de partie, l'arbitre décide
      session.attend = seat
      this.attente[seat].push(session)
      session.lien.envoyer({ type: 'waiting' })
      this.o.journal(`place ${seat} demandée par un nouvel onglet : en attente de l'arbitre`)
      this.envoyerVue()
    }
  }

  private prendre(session: Session, seat: Seat, nouveauJeton: boolean) {
    const p = this.postes[seat]
    if (nouveauJeton) p.token = randomUUID()
    if (p.lien && p.lien !== session.lien) p.lien.fermer(4001, AUTRE_ONGLET)
    session.attend = null
    p.lien = session.lien
    p.vu = Date.now()
    session.poste = p
    this.o.journal(`place ${seat} connectée${p.name ? ` (${p.name})` : ''}`)
    this.envoyer(p, this.instantane(p))
    // le snapshot ne porte pas les voyants : on rallume ceux des modules déjà validés
    for (const id of p.valides) this.envoyer(p, { type: 'status', module: id, status: 'ok' })
    this.envoyerVue()
  }

  /** l'arbitre accepte le dernier onglet qui attend cette place ; les autres sont fermés */
  private admettre(seat: Seat) {
    const file = this.attente[seat]
    const s = file.pop()
    if (!s) return
    this.attente[seat] = []
    for (const autre of file) autre.lien.fermer(4001, AUTRE_ONGLET)
    this.prendre(s, seat, true)
  }

  private pret(p: Poste, nom: string) {
    if (this.phase !== 'lobby') return
    const n = nom.trim().slice(0, 20)
    if (!n) return
    p.name = n
    this.o.journal(`place ${p.seat} prête : ${n}`)
    this.envoyer(p, this.instantane(p))
    if (this.o.ouvertureAuto && PLACES.every((s) => this.postes[s].name)) {
      if (this.ouverture) clearTimeout(this.ouverture)
      this.ouverture = setTimeout(() => { this.ouverture = null; if (this.phase === 'lobby') this.commande('openDemo') }, 1500)
    }
  }

  // ---------- commandes de l'arbitre (clavier du faux serveur) ----------
  commande(c: 'openDemo' | 'skipToLaunch' | 'restartDemo' | 'pause' | 'resume' | 'abort' | 'validate') {
    this.o.journal(`arbitre : ${c}`)
    switch (c) {
      case 'openDemo': if (this.phase === 'lobby') this.ouvrirDemo(); break
      case 'restartDemo': if (this.etape === 0 && this.phase !== 'lobby') this.ouvrirDemo(); break
      case 'skipToLaunch':
        if (this.etape === 0 && (this.phase === 'demo-free' || this.phase === 'demo-guided')) {
          this.changerPhase('demo-guided')
          for (const p of this.liste()) { this.libererOrdre(p); p.scenario = []; p.prochainDans = null }
          this.verifierFinOrdres()
        }
        break
      case 'pause': if (EN_JEU.includes(this.phase)) this.mettreEnPause(); break
      case 'resume': if (this.phase === 'paused') this.reprendre(); break
      case 'abort': this.remettreAZero(true); break
      case 'validate': if (this.phase === 'finished') { this.equipe = null; this.remettreAZero(false) } break
    }
  }

  // ---------- déroulé ----------
  private liste() { return PLACES.map((s) => this.postes[s]) }

  private ouvrirDemo() {
    this.etape = 0
    this.enPause = null
    this.reprise = false
    this.chrono = this.penalites = this.erreurs = this.expires = this.actions = 0
    // places A, B et C de la rotation du lancement, tirées au sort à chaque partie (REGLES.md § 2)
    const perm = melanger(this.r, [...PLACES])
    this.roles = { A: perm[0], B: perm[1], C: perm[2] }
    const [a, b] = melanger(this.r, [...PLACES])
    this.preparerEtape({ annonceur: a, porteur: b })
    this.changerPhase('demo-free', this.cfg.timings.demoFreeMs)
  }

  /** panneaux et scénarios de l'étape `this.etape` ; envoie les panneaux */
  private preparerEtape(roles?: { annonceur: Seat; porteur: Seat }) {
    const e = this.cfg.stages[this.etape]
    const lancement = roles ?? (e.launch ? { annonceur: this.roles[e.launch.announcer], porteur: this.roles[e.launch.holder] } : null)
    const utilises = new Set<string>()
    let gestes = null
    for (let essai = 0; !gestes && essai < 100; essai++) gestes = repartirGestes(e.composition, e.gestureMax, this.r)
    if (!gestes) throw new Error(`étape ${e.id} : composition impossible à répartir (etapes.json)`)
    // un gros bouton leurre par étape, à partir de l'étape 1, sur le « appuyer » d'un joueur qui n'a pas le bouton
    const leurreChez = this.etape > 0 ? this.liste().find((p) => p.seat !== lancement?.porteur)?.seat : undefined
    for (const p of this.liste()) {
      this.libererOrdre(p)
      p.ordre = null
      p.prochainDans = null
      p.panneau = this.panneau(e, gestes[p.seat], p.seat === lancement?.porteur, p.seat === leurreChez, utilises)
      p.scenario = this.scenario(e, p.seat)
      p.figeJusqua = 0
      p.erreurs = []
      this.eteindre(p)
    }
    this.libellesEtapePrecedente = utilises
    this.fait = 0
    this.total = this.liste().reduce((n, p) => n + p.scenario.reduce((k, f) => k + f.length, 0), 0)
    if (lancement) {
      const porteur = this.postes[lancement.porteur]
      const bouton = porteur.panneau.find((m) => m.role === 'lancement')
      this.lancement = { ...lancement, module: bouton?.id ?? '', actif: false, verrouJusqua: 0 }
    } else this.lancement = null
    for (const p of this.liste()) this.envoyer(p, this.messagePanneau(p))
    this.envoyerProgres()
    this.o.journal(`étape ${this.etape} (${e.name}) : ${this.liste()[0].panneau.length} commandes par joueur sur ${this.grille.cols} × ${this.grille.rows}, lancement annoncé par ${lancement?.annonceur}, bouton chez ${lancement?.porteur}`)
  }

  /**
   * Panneau d'un joueur selon ses gestes (gestes.ts, comme le tirage du vrai serveur) : un créneau par
   * commande, le bouton de lancement (02, MpChampignon) en plus chez son porteur, hors composition, et sur le
   * « appuyer » d'un autre joueur un gros bouton leurre, qu'aucun ordre ne demande (`leurre`). Grille fixe (REGLES.md § 3) : chaque module
   * sur 1 case, les cases libres restent vides. Le composant est choisi parmi ceux du geste.
   * Composants et libellés factices ; placement tiré au hasard (le vrai : lot L2).
   */
  private panneau(e: ConfigEtape, gestes: Record<string, number>, porteBouton: boolean, leurre: boolean, utilises: Set<string>): ModuleFaux[] {
    const { cols, rows } = this.grille
    const creneaux: { geste: string; role: ModuleFaux['role'] }[] = []
    for (const [geste, n] of Object.entries(gestes)) for (let i = 0; i < n; i++) creneaux.push({ geste, role: 'normal' })
    const appuis = melanger(this.r, creneaux.filter((c) => c.geste === GESTE_LANCEMENT))
    if (leurre && appuis.length) appuis.shift()!.role = 'leurre'
    if (porteBouton) creneaux.push({ geste: GESTE_LANCEMENT, role: 'lancement' })
    const choisis = melanger(this.r, creneaux).map((c) => ({ ...c, f: c.role === 'normal' ? this.composantPour(c.geste) : fauxComposant('MpChampignon')! }))
    // chaque module sur 1 case, à une case tirée au hasard parmi les 20
    const pos = ranger(choisis.map(() => '1' as const), cols, rows, this.r)
    const modules: ModuleFaux[] = []
    choisis.forEach(({ f, role }, i) => {
      const place = pos[i]
      if (!place) return
      const commande = this.commande_(f, role, utilises)
      const props = { ...(f.props?.(this.r) ?? {}) }
      if (role === 'lancement') props.color = 'var(--mp-launch)'
      if (role === 'leurre') props.color = 'rgb(214 60 60)'
      modules.push({
        id: `m-${String(modules.length + 1).padStart(2, '0')}`, tag: f.tag, label: commande.label, col: place.col, row: place.row,
        props, value: f.depart(props, this.r), commande, role, reserve: false,
      })
    })
    return modules
  }

  /** un composant factice pour un créneau : un de ce geste, de préférence avec un but qu'on sait jouer */
  private composantPour(geste: string): FauxComposant {
    const candidats = FAUX.filter((f) => GESTES[f.tag] === geste)
    const jouables = candidats.filter((f) => f.but && (!this.o.clavier || f.clavier))
    if (jouables.length && this.r() < (this.o.clavier ? 0.9 : 0.8)) return choisir(this.r, jouables)
    return choisir(this.r, candidats.length ? candidats : FAUX)
  }

  private commande_(f: FauxComposant, role: ModuleFaux['role'], utilises: Set<string>): Commande {
    if (role === 'lancement') return { article: '', label: LANCEMENTS[this.etape] ?? 'Lancer' }
    const reserve = role === 'leurre' ? LEURRES.map((l) => ({ article: 'le bouton ', label: l })) : RESERVES[f.reserve] ?? RESERVES.decor
    const libres = reserve.filter((c) => !utilises.has(c.label) && !this.libellesEtapePrecedente.has(c.label))
    const parmi = libres.length ? libres : reserve.filter((c) => !utilises.has(c.label))
    const c = parmi.length ? choisir(this.r, parmi) : { ...choisir(this.r, reserve), label: `${choisir(this.r, reserve).label} ${utilises.size}`.slice(0, 22) }
    utilises.add(c.label)
    return c
  }

  /** formes des ordres d'un lecteur : places visées, selon la répartition de l'étape (REGLES.md § 4) */
  private scenario(e: ConfigEtape, lecteur: Seat): Seat[][] {
    const i = PLACES.indexOf(lecteur)
    const premier = PLACES[(i + 1) % 3], second = PLACES[(i + 2) % 3]
    const cibles = [...Array<Seat>(e.split.own).fill(lecteur), ...Array<Seat>(e.split.first).fill(premier), ...Array<Seat>(e.split.second).fill(second)]
    for (let essai = 0; essai < 20; essai++) {
      melanger(this.r, cibles)
      const formes = Array.from({ length: e.ordersPerPlayer }, (_, k) => cibles.slice(k * e.actionsPerOrder, (k + 1) * e.actionsPerOrder)).filter((f) => f.length)
      // en prod, un même ordre vise au moins deux joueurs différents
      if (!e.ordered || formes.every((f) => new Set(f).size >= 2)) return formes
    }
    return Array.from({ length: e.ordersPerPlayer }, (_, k) => cibles.slice(k * e.actionsPerOrder, (k + 1) * e.actionsPerOrder))
  }

  private changerPhase(phase: Phase, duree = 0) {
    this.phase = phase
    this.restePhase = duree
    const e = this.cfg.stages[this.etape]
    for (const p of this.liste()) this.envoyer(p, { type: 'stage', stage: this.etape, name: e.name, phase })
  }

  private demarrerOrdres() {
    for (const p of this.liste()) this.ordreSuivant(p)
  }

  private ordreSuivant(p: Poste) {
    p.prochainDans = null
    const forme = p.scenario.shift()
    if (!forme) {
      p.ordre = { exclamation: '', lignes: [], numbered: false, totalMs: null, resteMs: null, lancement: false, forme: [] }
      this.envoyerOrdre(p)
      this.verifierFinOrdres()
      return
    }
    this.creerOrdre(p, forme)
  }

  private creerOrdre(p: Poste, forme: Seat[]) {
    const e = this.cfg.stages[this.etape]
    const lignes: LigneFaux[] = []
    for (const cible of forme) {
      const poste = this.postes[cible]
      const libres = poste.panneau.filter((m) => m.role === 'normal' && !m.reserve && !lignes.some((l) => l.cible === cible && l.module === m.id) && this.butPossible(m))
      const m = libres.length ? choisir(this.r, libres) : poste.panneau.find((x) => x.role === 'normal' && this.butPossible(x))
      if (!m) continue
      const f = fauxComposant(m.tag)!
      const but = f.but!(m.props, m.value, this.r)
      m.reserve = true
      lignes.push({ cible, module: m.id, but, texte: `Faut ${but.phrase(m.commande)} !`, done: false })
    }
    const ms = this.etape === 0 ? null : e.orderMs
    p.ordre = { exclamation: choisir(this.r, EXCLAMATIONS), lignes, numbered: e.ordered, totalMs: ms, resteMs: ms, lancement: false, forme }
    this.envoyerOrdre(p)
  }

  private butPossible(m: ModuleFaux) {
    const f = fauxComposant(m.tag)
    return !!f?.but && (!this.o.clavier || !!f.clavier)
  }

  private libererOrdre(p: Poste) {
    for (const l of p.ordre?.lignes ?? []) {
      const m = this.postes[l.cible].panneau.find((x) => x.id === l.module)
      if (m) m.reserve = false
    }
  }

  /** tous les ordres de l'étape sont réussis : l'annonceur reçoit l'ordre de lancement */
  private verifierFinOrdres() {
    if (!this.lancement || this.lancement.actif) return
    if (this.phase !== 'demo-guided' && this.phase !== 'playing') return
    const fini = this.liste().every((p) => !p.scenario.length && p.prochainDans === null && (!p.ordre || p.ordre.lignes.every((l) => l.done)))
    if (!fini) return
    this.lancement.actif = true
    const annonceur = this.postes[this.lancement.annonceur]
    const ms = this.etape === 0 ? null : this.cfg.timings.launchOrderMs
    annonceur.ordre = {
      exclamation: this.etape === 0 ? 'C\'est parti !' : 'Les gars !',
      lignes: [{ cible: this.lancement.porteur, module: this.lancement.module, but: { phrase: () => '', atteint: () => true, geste: { hits: 1 }, touches: ['Enter'] }, texte: `Faut ${minuscule(LANCEMENTS[this.etape] ?? 'lancer')} !`, done: false }],
      numbered: false, totalMs: ms, resteMs: ms, lancement: true, forme: [this.lancement.porteur],
    }
    this.envoyerOrdre(annonceur)
    this.o.journal(`ordre de lancement pour ${annonceur.seat}, bouton chez ${this.lancement.porteur}`)
  }

  private lancer() {
    const derniere = this.etape >= this.o.etapes
    this.actions++
    for (const p of this.liste()) { this.libererOrdre(p); p.ordre = null; p.scenario = []; p.prochainDans = null }
    if (this.etape === 0) {
      this.etape = Math.min(Math.max(1, this.o.depart), this.cfg.stages.length - 1)
      this.preparerEtape()
      this.changerPhase('countdown', this.cfg.timings.launchCountdownMs)
    } else if (derniere) {
      this.finir(true)
    } else {
      this.etape++
      this.preparerEtape()
      this.changerPhase('transition', this.cfg.timings.transitionMs)
    }
  }

  private finir(livre: boolean) {
    for (const p of this.liste()) { this.libererOrdre(p); p.ordre = null; p.scenario = [] }
    this.lancement = null
    this.changerPhase('finished')
    for (const p of this.liste()) {
      this.envoyer(p, { type: 'result', delivered: livre, timeMs: Math.round(this.chrono), penaltyMs: this.penalites, finalMs: Math.round(this.chrono) + this.penalites, errors: this.erreurs, expired: this.expires, actions: this.actions })
    }
    this.o.journal(`partie finie : ${livre ? 'site livré' : 'déploiement annulé'}, ${Math.round(this.chrono / 1000)} s + ${this.penalites / 1000} s`)
  }

  private remettreAZero(garderNoms: boolean) {
    this.phase = 'lobby'
    this.etape = 0
    this.lancement = null
    this.enPause = null
    this.reprise = false
    this.chrono = this.penalites = this.erreurs = this.expires = this.actions = this.fait = this.total = 0
    for (const p of this.liste()) {
      this.libererOrdre(p)
      Object.assign(p, { ordre: null, scenario: [], panneau: [], prochainDans: null, figeJusqua: 0, erreurs: [] })
      this.eteindre(p)
      if (!garderNoms) p.name = null
      this.envoyer(p, this.instantane(p))
    }
    if (garderNoms && this.o.ouvertureAuto && PLACES.every((s) => this.postes[s].name)) this.ouverture = setTimeout(() => { this.ouverture = null; if (this.phase === 'lobby') this.commande('openDemo') }, 1500)
  }

  private mettreEnPause() {
    // une pause pendant le compte à rebours de reprise garde la phase interrompue d'origine
    if (!this.reprise || !this.enPause) this.enPause = { phase: this.phase, reste: this.restePhase }
    this.reprise = false
    this.changerPhase('paused')
  }

  /** CL-21 : l'arbitre reprend, avec un compte à rebours de 3 s */
  private reprendre() {
    this.reprise = true
    this.changerPhase('countdown', this.cfg.timings.resumeCountdownMs)
  }

  private present(p: Poste) { return p.lien !== null && Date.now() - p.vu <= this.cfg.timings.pauseAfterMs }

  // ---------- horloge ----------
  private tiquer() {
    const t = Date.now(), dt = t - this.dernierTic
    this.dernierTic = t
    switch (this.phase) {
      case 'demo-free':
        this.restePhase -= dt
        if (this.restePhase <= 0) { this.changerPhase('demo-guided'); this.demarrerOrdres() }
        break
      case 'countdown':
        this.restePhase -= dt
        if (this.restePhase <= 0) {
          const interrompue = this.reprise ? this.enPause : null
          this.reprise = false
          this.enPause = null
          if (interrompue) { this.changerPhase(interrompue.phase, interrompue.reste); return }
          this.changerPhase('playing')
          this.demarrerOrdres()
        }
        break
      case 'transition':
        this.restePhase -= dt
        if (this.restePhase <= 0) { this.changerPhase('playing'); this.demarrerOrdres() }
        break
      case 'demo-guided':
        this.avancerOrdres(dt, false)
        break
      case 'playing':
        this.chrono += dt
        this.avancerOrdres(dt, true)
        if (this.chrono >= this.cfg.timings.limitMs) { this.finir(false); return }
        this.resync += dt
        if (this.resync >= 5000) { this.resync = 0; this.envoyerProgres() }
        break
    }
  }

  private avancerOrdres(dt: number, chrono: boolean) {
    for (const p of this.liste()) {
      if (p.prochainDans !== null) {
        p.prochainDans -= dt
        if (p.prochainDans <= 0) this.ordreSuivant(p)
        continue
      }
      const o = p.ordre
      if (!chrono || !o || o.resteMs === null || !o.lignes.length || o.lignes.every((l) => l.done)) continue
      o.resteMs -= dt
      if (o.resteMs > 0) continue
      if (o.lancement) {
        // CL-14 : 10 s de pénalité, et le même ordre repart avec 15 s
        this.penaliser(this.cfg.penalties.launchMs)
        o.resteMs = o.totalMs
        this.envoyerOrdre(p)
      } else {
        // ordre expiré : 5 s, et un ordre de même forme avec d'autres commandes ; ses actions cochées ne comptent
        // plus, leur voyant vert s'éteint, sauf module déjà servi par un ordre réussi (décision du 29 nov., L6)
        for (const l of o.lignes) {
          const cible = this.postes[l.cible]
          if (!l.done || cible.servis.has(l.module)) continue
          cible.valides.delete(l.module)
          if (!cible.leds.has(l.module)) this.envoyer(cible, { type: 'status', module: l.module, status: null })
        }
        this.expires++
        this.penaliser(this.cfg.penalties.expiredOrderMs)
        this.libererOrdre(p)
        this.creerOrdre(p, o.forme)
      }
    }
  }

  private battre() {
    for (const l of this.liens) l.envoyer({ type: 'ping' })
    // CL-21 : un poste silencieux plus de 2 s met la partie en pause ; la reprise reste une commande de l'arbitre
    if (EN_JEU.includes(this.phase) && this.liste().some((p) => !this.present(p))) {
      this.o.journal(`pause : place ${this.liste().filter((p) => !this.present(p)).map((p) => p.seat).join(', ')} absente`)
      this.mettreEnPause()
    }
  }

  // ---------- actions ----------
  private agir(p: Poste, id: string, payload: Payload) {
    const m = p.panneau.find((x) => x.id === id)
    if (!m) return // CL-26 : module inconnu sur ce panneau
    const t = Date.now()
    const f = fauxComposant(m.tag)!
    const renvoyer = () => { if (m.value !== null) this.envoyer(p, { type: 'value', module: m.id, value: m.value }) }
    // CL-06 (gel), CL-08 (après le lancement), CL-04 (répétition, sur tous les modules) : ignorée, et l'écran se recale
    const precedent = p.dernierGeste.get(id)
    if (!['demo-free', 'demo-guided', 'playing'].includes(this.phase) || t < p.figeJusqua || (precedent !== undefined && t - precedent < this.cfg.timings.repeatIgnoreMs)) { renvoyer(); return }
    p.dernierGeste.set(id, t)

    if (m.role === 'lancement') { this.appuiLancement(p, m); return }
    const avant = JSON.stringify(m.value)
    const valeur = f.appliquer ? f.appliquer(m.props, m.value, payload) : m.value
    if (m.value !== null && JSON.stringify(valeur) === avant) return // CL-05 : réglé sur sa valeur du moment, rien ne se passe
    m.value = valeur
    if (this.phase === 'demo-free') { renvoyer(); this.allumer(p, m, 'ok', true); return }

    // une ligne d'ordre en cours vise-t-elle ce module ?
    for (const lecteur of this.liste()) {
      const o = lecteur.ordre
      if (!o || o.lancement) continue
      const ligne = o.lignes.find((l, i) => !l.done && l.cible === p.seat && l.module === id && (!o.numbered || o.lignes.slice(0, i).every((x) => x.done)))
      if (!ligne || !ligne.but.atteint(payload, valeur)) continue
      ligne.done = true
      // en prod, une bascule déjà à la bonne valeur est validée toute seule quand son tour arrive
      if (o.numbered) for (const l of o.lignes) { if (l.done) continue; const cm = this.postes[l.cible].panneau.find((x) => x.id === l.module); if (cm && l.but.etat?.(cm.value)) l.done = true; else break }
      renvoyer()
      this.allumer(p, m, 'ok')
      if (o.lignes.every((l) => l.done)) this.ordreReussi(lecteur)
      else this.envoyerOrdre(lecteur)
      return
    }
    // CL-03 : retour à la valeur d'avant une erreur, dans les 3 s : aucune pénalité
    const err = p.derniereErreur.get(id)
    if (valeur !== null && err && t - err.t <= this.cfg.timings.correctionMs && JSON.stringify(valeur) === err.avant) { p.derniereErreur.delete(id); renvoyer(); return }
    renvoyer()
    this.erreur(p, m, avant)
  }

  private appuiLancement(p: Poste, m: ModuleFaux) {
    const l = this.lancement
    if (!l || l.module !== m.id || l.porteur !== p.seat) return
    if (Date.now() < l.verrouJusqua) return // CL-12 : appuis ignorés 3 s
    if (!l.actif) {
      this.allumer(p, m, 'ko')
      if (this.etape === 0) { this.envoyer(p, { type: 'feedback', kind: 'error', message: 'Pas encore !', ms: 2000 }); return } // CL-15
      l.verrouJusqua = Date.now() + this.cfg.timings.launchLockMs
      this.envoyer(p, { type: 'feedback', kind: 'error', message: 'Pipeline cassé', ms: 2500 })
      this.penaliser(this.cfg.penalties.launchMs)
      return
    }
    this.allumer(p, m, 'ok')
    const annonceur = this.postes[l.annonceur]
    if (annonceur.ordre) { annonceur.ordre.lignes.forEach((x) => { x.done = true }); this.envoyerOrdre(annonceur) }
    this.lancer()
  }

  private ordreReussi(lecteur: Poste) {
    const o = lecteur.ordre!
    this.fait += o.lignes.length
    this.actions += o.lignes.length
    for (const l of o.lignes) this.postes[l.cible].servis.add(l.module)
    this.libererOrdre(lecteur)
    this.envoyerOrdre(lecteur)
    this.envoyerProgres()
    lecteur.prochainDans = this.cfg.timings.nextOrderDelayMs
  }

  private erreur(p: Poste, m: ModuleFaux, avant: string) {
    this.allumer(p, m, 'ko')
    if (this.etape === 0) return // la démo : ni chrono, ni pénalité
    const t = Date.now()
    p.derniereErreur.set(m.id, { avant, t })
    this.erreurs++
    this.penaliser(this.cfg.penalties.errorMs)
    const s = this.cfg.timings.spam
    p.erreurs = [...p.erreurs.filter((x) => t - x < s.windowMs), t]
    if (p.erreurs.length >= s.errors) {
      p.erreurs = []
      p.figeJusqua = t + s.freezeMs
      this.envoyer(p, { type: 'feedback', kind: 'freeze', message: 'Trop d\'erreurs : panneau figé', ms: s.freezeMs })
    }
  }

  private penaliser(ms: number) {
    this.penalites += ms
    this.envoyerProgres()
  }

  /**
   * Voyant (décision du 28 nov. 2026) : vert dès qu'une action est validée, jusqu'au panneau
   * suivant ; orange pendant ledMs après une erreur, puis vert si le module était déjà validé,
   * éteint sinon. `bref` : vert pendant ledMs seulement (démo libre, rien n'y est demandé).
   */
  private allumer(p: Poste, m: ModuleFaux, s: 'ok' | 'ko', bref = false) {
    this.envoyer(p, { type: 'status', module: m.id, status: s })
    clearTimeout(p.leds.get(m.id))
    p.leds.delete(m.id)
    if (s === 'ok' && !bref) { p.valides.add(m.id); return }
    p.leds.set(m.id, setTimeout(() => {
      p.leds.delete(m.id)
      this.envoyer(p, { type: 'status', module: m.id, status: p.valides.has(m.id) ? 'ok' : null })
    }, this.cfg.timings.ledMs))
  }

  /** nouveau panneau : plus aucun voyant allumé, plus aucune minuterie en cours */
  private eteindre(p: Poste) {
    p.leds.forEach(clearTimeout)
    p.leds.clear()
    p.valides.clear()
    p.servis.clear()
    // les identifiants m-01, m-02… repartent à chaque panneau : CL-04 ne doit pas lier deux modules différents
    p.dernierGeste.clear()
  }

  // ---------- messages ----------
  private envoyer(p: Poste, m: ServerMessage) { p.lien?.envoyer(m) }

  private stage(): Stage { return { stage: this.etape, name: this.phase === 'lobby' ? '' : this.cfg.stages[this.etape].name, phase: this.phase } }
  private progres(): Progress { return { done: this.fait, total: this.total, elapsedMs: Math.round(this.chrono), penaltyMs: this.penalites } }
  private envoyerProgres() { for (const p of this.liste()) this.envoyer(p, { type: 'progress', ...this.progres() }) }

  /** grille de toutes les étapes : celle de la prod (5 × 4) */
  get grille() { const prod = this.cfg.stages[this.cfg.stages.length - 1]; return { cols: prod.cols, rows: prod.rows } }

  private panneauVu(p: Poste) {
    const { cols, rows } = this.grille
    return { stage: this.etape, cols, rows, modules: p.panneau.map((m) => ({ id: m.id, component: m.tag, label: m.label, col: m.col, row: m.row, props: m.props, value: m.value })) }
  }
  private messagePanneau(p: Poste): ServerMessage { return { type: 'panel', ...this.panneauVu(p) } }

  private ordreVu(p: Poste): Order | null {
    const o = p.ordre
    if (!o) return null
    return { exclamation: o.exclamation, lines: o.lignes.map((l) => ({ text: l.texte, done: l.done })), numbered: o.numbered, remainingMs: o.resteMs === null ? null : Math.max(0, Math.round(o.resteMs)), totalMs: o.totalMs }
  }
  private envoyerOrdre(p: Poste) { const o = this.ordreVu(p); if (o) this.envoyer(p, { type: 'order', ...o }) }

  private instantane(p: Poste): ServerMessage {
    return { type: 'snapshot', token: p.token ?? '', seat: p.seat, name: p.name, stage: this.stage(), progress: this.progres(), panel: p.panneau.length ? this.panneauVu(p) : null, order: this.ordreVu(p) }
  }

  // ---------- pour les robots des tests ----------
  /** ce qu'il faut faire, et où, pour avancer : chaque ligne d'ordre en cours, et le bouton de lancement */
  solutions(): { lecteur: Seat; seat: Seat; module: string; label: string; geste: Payload; touches?: string[]; texte: string }[] {
    const out: ReturnType<FaussePartie['solutions']> = []
    for (const lecteur of this.liste()) {
      const o = lecteur.ordre
      if (!o) continue
      for (const l of o.lignes) {
        if (l.done) continue
        const m = this.postes[l.cible].panneau.find((x) => x.id === l.module)
        out.push({ lecteur: lecteur.seat, seat: l.cible, module: l.module, label: m?.label ?? '', geste: l.but.geste, touches: l.but.touches, texte: l.texte })
        if (o.numbered) break
      }
    }
    return out
  }
}
