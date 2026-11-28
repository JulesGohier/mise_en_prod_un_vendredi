/**
 * Client WebSocket d'un écran joueur (REGLES.md § 9 « La connexion WebSocket »).
 *
 * - une connexion par onglet ; à l'ouverture, `join` avec la place et le jeton de l'onglet ;
 * - le jeton reçu dans le `snapshot` est gardé dans l'onglet (sessionStorage) : un
 *   rafraîchissement retrouve la place et le panneau (CL-20) ;
 * - battement de cœur : un `ping` toutes les `pingMs`, `pong` à chaque `ping` reçu ;
 *   si le serveur se tait plus de `silenceMs`, la connexion est coupée et rouverte
 *   (une coupure réseau n'est pas toujours signalée par la connexion elle-même) ;
 * - reconnexion toutes les `reconnexionMs` tant que la page est ouverte ;
 * - une fermeture avec un code 4000 à 4999 vient du serveur et est définitive (place prise
 *   par un autre onglet, place inconnue…) : on ne réessaie pas, on affiche la raison.
 *
 * Aucune dépendance au navigateur au-delà de l'interface WebSocket : les tests passent
 * leur propre fabrique de sockets et leur propre stockage.
 */
import type { PlayerMessage, Seat, ServerMessage } from '../types/contrat.ts'

/** ce que le client utilise d'un WebSocket (celui du navigateur, ou celui de Node ≥ 22) */
export interface SocketMinimal {
  readonly readyState: number
  send(data: string): void
  close(code?: number, reason?: string): void
  onopen: ((ev: unknown) => void) | null
  onmessage: ((ev: { data: unknown }) => void) | null
  onclose: ((ev: { code: number; reason: string }) => void) | null
  onerror: ((ev: unknown) => void) | null
}

/** mémoire de l'onglet : le jeton de la place, et le dernier numéro d'envoi */
export interface MemoireOnglet {
  lire(cle: string): string | null
  ecrire(cle: string, valeur: string): void
}

export type EtatConnexion = 'connexion' | 'ouverte' | 'perdue' | 'refusee'

export interface OptionsConnexion {
  url: string
  seat: Seat
  memoire: MemoireOnglet
  reglages: { reconnexionMs: number; pingMs: number; silenceMs: number }
  surMessage: (m: ServerMessage) => void
  surEtat?: (etat: EtatConnexion, raison?: string) => void
  creerSocket?: (url: string) => SocketMinimal
  maintenant?: () => number
}

const OUVERT = 1

/**
 * Adresse du WebSocket à partir du réglage `wsUrl` :
 * - '/ws' (défaut) : même adresse que la page — le WAR sert écrans et WebSocket ensemble ;
 * - ':8081/ws' : même machine que la page, autre port (faux serveur en développement) ;
 * - 'ws://hote:port/ws' : adresse complète.
 */
export function adresseServeur(reglage: string, page: { protocol: string; host: string; hostname: string }): string {
  if (/^wss?:\/\//.test(reglage)) return reglage
  const proto = page.protocol === 'https:' ? 'wss:' : 'ws:'
  if (reglage.startsWith(':')) return `${proto}//${page.hostname}${reglage}`
  return `${proto}//${page.host}${reglage.startsWith('/') ? reglage : '/' + reglage}`
}

export class Connexion {
  etat: EtatConnexion = 'connexion'
  /** raison d'un refus définitif du serveur (code 4000–4999) */
  raison = ''
  private socket: SocketMinimal | null = null
  private arrete = true
  private dernierRecu = 0
  private seq: number
  private minuterieBattement: ReturnType<typeof setInterval> | null = null
  private minuterieReessai: ReturnType<typeof setTimeout> | null = null
  private readonly o: Required<OptionsConnexion>

  constructor(options: OptionsConnexion) {
    this.o = {
      surEtat: () => {},
      creerSocket: (url) => new WebSocket(url) as unknown as SocketMinimal,
      maintenant: () => Date.now(),
      ...options,
    }
    this.seq = Number(this.o.memoire.lire(this.cle('seq')) ?? 0) || 0
  }

  private cle(nom: string) { return `mise-en-prod:${nom}:${this.o.seat}` }

  get jeton(): string | null { return this.o.memoire.lire(this.cle('jeton')) }

  demarrer() {
    if (!this.arrete) return
    this.arrete = false
    this.ouvrir()
    this.minuterieBattement = setInterval(() => this.battement(), this.o.reglages.pingMs)
  }

  arreter() {
    this.arrete = true
    if (this.minuterieBattement) clearInterval(this.minuterieBattement)
    if (this.minuterieReessai) clearTimeout(this.minuterieReessai)
    this.minuterieBattement = this.minuterieReessai = null
    const s = this.socket
    this.socket = null
    if (s) { s.onclose = null; s.onmessage = null; s.onerror = null; try { s.close() } catch { /* déjà fermée */ } }
  }

  /** envoie un message si la connexion est ouverte ; sinon il est perdu (le snapshot recalera tout) */
  envoyer(m: PlayerMessage): boolean {
    const s = this.socket
    if (!s || s.readyState !== OUVERT || this.etat !== 'ouverte') return false
    s.send(JSON.stringify(m))
    return true
  }

  /** geste fini sur une plaque : `payload` est l'objet émis par le composant, tel quel */
  action(module: string, payload: Record<string, unknown>): boolean {
    if (this.etat !== 'ouverte') return false
    this.seq++
    this.o.memoire.ecrire(this.cle('seq'), String(this.seq))
    return this.envoyer({ type: 'action', module, payload, seq: this.seq })
  }

  pret(name: string): boolean { return this.envoyer({ type: 'ready', name }) }

  private changer(etat: EtatConnexion, raison = '') {
    this.etat = etat
    this.raison = raison
    this.o.surEtat(etat, raison)
  }

  private ouvrir() {
    if (this.arrete) return
    this.changer('connexion')
    let s: SocketMinimal
    try { s = this.o.creerSocket(this.o.url) } catch { this.reessayer(); return }
    this.socket = s
    this.dernierRecu = this.o.maintenant()
    s.onopen = () => {
      if (this.socket !== s) return
      this.dernierRecu = this.o.maintenant()
      this.changer('ouverte')
      this.envoyer({ type: 'join', seat: this.o.seat, token: this.jeton })
    }
    s.onmessage = (ev) => {
      if (this.socket !== s) return
      this.dernierRecu = this.o.maintenant()
      let m: ServerMessage
      try { m = JSON.parse(String(ev.data)) as ServerMessage } catch { return }
      if (!m || typeof m !== 'object' || typeof m.type !== 'string') return
      if (m.type === 'ping') { this.envoyer({ type: 'pong' }); return }
      if (m.type === 'pong') return
      if (m.type === 'snapshot' && m.token) this.o.memoire.ecrire(this.cle('jeton'), m.token)
      this.o.surMessage(m)
    }
    s.onerror = () => { /* la fermeture suit toujours une erreur */ }
    s.onclose = (ev) => {
      if (this.socket !== s) return
      this.socket = null
      if (ev.code >= 4000 && ev.code <= 4999) {
        this.arreter()
        this.changer('refusee', ev.reason || 'Connexion refusée par le serveur')
        return
      }
      this.reessayer()
    }
  }

  private reessayer() {
    if (this.arrete) return
    this.changer('perdue')
    if (this.minuterieReessai) clearTimeout(this.minuterieReessai)
    this.minuterieReessai = setTimeout(() => { this.minuterieReessai = null; this.ouvrir() }, this.o.reglages.reconnexionMs)
  }

  private battement() {
    const s = this.socket
    if (!s) return
    if (this.o.maintenant() - this.dernierRecu > this.o.reglages.silenceMs) {
      // serveur muet : on abandonne cette socket et on en rouvre une
      this.socket = null
      s.onclose = null; s.onmessage = null; s.onerror = null; s.onopen = null
      try { s.close() } catch { /* déjà fermée */ }
      this.reessayer()
      return
    }
    if (this.etat === 'ouverte') this.envoyer({ type: 'ping' })
  }
}
