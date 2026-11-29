/**
 * Client WebSocket de la page arbitre (lot L10, REGLES.md § 9 ; serveur : lot L7).
 *
 * - à l'ouverture, `referee` avec le code ; le serveur répond par l'`overview`, puis l'envoie après chaque
 *   événement et chaque seconde, et le `result` quand la partie finit (ou dès la connexion si elle est finie) ;
 * - code faux : le serveur ferme en 4003 ; c'est définitif, on ne réessaie pas (code 4000 à 4999) ;
 * - sinon, reconnexion toutes les `reconnexionMs`, et coupure si le serveur se tait plus de `silenceMs`
 *   (il envoie un `ping` chaque seconde).
 *
 * À part de connexion.ts (écran joueur, lot L5) : pas de place ni de jeton ici.
 */
import type { OverviewMessage, RefereeMessage, ResultMessage } from '../types/contrat.ts'
import type { SocketMinimal } from './connexion.ts'

export type EtatArbitre = 'connexion' | 'ouverte' | 'perdue' | 'refusee'

export interface OptionsArbitre {
  url: string
  code: string
  reglages: { reconnexionMs: number; pingMs: number; silenceMs: number }
  surMessage: (m: OverviewMessage | ResultMessage) => void
  surEtat: (etat: EtatArbitre, raison: string) => void
  creerSocket?: (url: string) => SocketMinimal
  maintenant?: () => number
}

const OUVERT = 1

export class ConnexionArbitre {
  etat: EtatArbitre = 'connexion'
  private socket: SocketMinimal | null = null
  private arrete = false
  private dernierRecu = 0
  private reessai: ReturnType<typeof setTimeout> | null = null
  private readonly veille: ReturnType<typeof setInterval>
  private readonly o: Required<OptionsArbitre>

  /** se connecte tout de suite */
  constructor(options: OptionsArbitre) {
    this.o = {
      creerSocket: (url) => new WebSocket(url) as unknown as SocketMinimal,
      maintenant: () => Date.now(),
      ...options,
    }
    this.veille = setInterval(() => this.surveiller(), this.o.reglages.pingMs)
    this.ouvrir()
  }

  /** une commande d'arbitre ; perdue si la connexion n'est pas ouverte (l'overview suivant le montrera) */
  envoyer(m: RefereeMessage): boolean {
    const s = this.socket
    if (!s || s.readyState !== OUVERT || this.etat !== 'ouverte') return false
    s.send(JSON.stringify(m))
    return true
  }

  arreter() {
    this.arrete = true
    clearInterval(this.veille)
    if (this.reessai) clearTimeout(this.reessai)
    this.reessai = null
    this.lacher()
  }

  private changer(etat: EtatArbitre, raison = '') {
    if (etat === this.etat && !raison) return
    this.etat = etat
    this.o.surEtat(etat, raison)
  }

  private ouvrir() {
    if (this.arrete) return
    this.changer('connexion')
    let s: SocketMinimal
    try { s = this.o.creerSocket(this.o.url) } catch { this.perdue(); return }
    this.socket = s
    this.dernierRecu = this.o.maintenant()
    s.onopen = () => {
      if (this.socket !== s) return
      this.dernierRecu = this.o.maintenant()
      s.send(JSON.stringify({ type: 'referee', code: this.o.code }))
    }
    s.onmessage = (ev) => {
      if (this.socket !== s) return
      this.dernierRecu = this.o.maintenant()
      let m: { type?: unknown }
      try { m = JSON.parse(String(ev.data)) as { type?: unknown } } catch { return }
      if (m?.type !== 'overview' && m?.type !== 'result') return // ping : il suffit de l'avoir reçu
      if (m.type === 'overview') this.changer('ouverte') // le code est accepté
      this.o.surMessage(m as OverviewMessage | ResultMessage)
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
      this.perdue()
    }
  }

  private perdue() {
    if (this.arrete) return
    this.changer('perdue')
    if (this.reessai) clearTimeout(this.reessai)
    this.reessai = setTimeout(() => { this.reessai = null; this.ouvrir() }, this.o.reglages.reconnexionMs)
  }

  /** serveur muet : une coupure réseau n'est pas toujours signalée par la connexion elle-même */
  private surveiller() {
    if (!this.socket || this.o.maintenant() - this.dernierRecu <= this.o.reglages.silenceMs) return
    this.lacher()
    this.perdue()
  }

  private lacher() {
    const s = this.socket
    this.socket = null
    if (!s) return
    s.onopen = null
    s.onmessage = null
    s.onclose = null
    s.onerror = null
    try { s.close() } catch { /* déjà fermée */ }
  }
}
