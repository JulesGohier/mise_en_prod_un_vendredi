/**
 * La partie vue d'un poste : l'état (appliqué message par message) et sa connexion WebSocket.
 * Une instance par écran joueur ; la connexion vit tant que le composant est monté.
 */
import type { Seat } from '~/types/contrat'
import { Connexion, adresseServeur, type EtatConnexion, type MemoireOnglet } from '~/lib/connexion'
import { appliquer, creerEtat, type EtatJeu } from '~/lib/etat'
import { reglages } from '~/lib/reglages'
import { creerRetenue, debutGeste, finGeste, liberer, mettreDeCote, vider } from '~/lib/retenue'
import { creerAttente, garder, prendre, type Payload } from '~/lib/attente'
import type { ServerMessage } from '~/types/contrat'

/** messages qui changent tout l'écran : ce qui était retenu s'applique avant eux (lib/retenue.ts) */
const SANS_ATTENTE: ReadonlySet<ServerMessage['type']> = new Set(['snapshot', 'panel', 'stage', 'result', 'waiting'])

/** sessionStorage : propre à l'onglet, garde le jeton après un rafraîchissement (CL-20) */
const memoireOnglet: MemoireOnglet = {
  lire: (cle) => { try { return sessionStorage.getItem(cle) } catch { return null } },
  ecrire: (cle, valeur) => { try { sessionStorage.setItem(cle, valeur) } catch { /* stockage indisponible */ } },
}

export function useJeu(seat: Seat) {
  const etat = reactive(creerEtat(seat)) as EtatJeu
  const connexion = ref<EtatConnexion>('connexion')
  const raison = ref('')
  /** la connexion a été ouverte au moins une fois (avant : simple « connexion au serveur… ») */
  const dejaConnecte = ref(false)

  // REGLES.md § 4 : chez celui qui agit, le verdict attend la fin du geste puis verdictMs
  const retenue = creerRetenue()
  /** voyant rouge : heure avant laquelle il ne s'éteint pas, par plaque (au moins rougeMs à l'écran) */
  const rougeJusqua = new Map<string, number>()
  const minuteries = new Set<ReturnType<typeof setTimeout>>()
  let liberation: ReturnType<typeof setTimeout> | undefined
  const plus = (ms: number, fn: () => void) => { const t = setTimeout(() => { minuteries.delete(t); fn() }, ms); minuteries.add(t) }
  const montrerEnCours = () => { for (const m of etat.modules) m.enCours = retenue.enCours.has(m.id) }

  // REGLES.md § 4 (30 nov. 2026) : sur un composant à plusieurs clics, seul l'état final part, après attenteMs sans contact
  const attente = creerAttente()
  const minuteriesAttente = new Map<string, ReturnType<typeof setTimeout>>()
  /** plaques sous le doigt (ou sous une touche) en ce moment */
  const doigts = new Set<string>()
  const composantDe = (module: string) => etat.modules.find((m) => m.id === module)?.component ?? ''
  function armer(module: string) {
    clearTimeout(minuteriesAttente.get(module))
    minuteriesAttente.set(module, setTimeout(() => envoyerAttente(module), reglages.attenteMs))
  }
  /** l'état final part ; le verdict attend encore la réponse du serveur (reponseMs au plus) */
  function envoyerAttente(module: string) {
    clearTimeout(minuteriesAttente.get(module))
    minuteriesAttente.delete(module)
    const etats = prendre(attente, module)
    if (!etats.length) return
    for (const p of etats) c.action(module, p)
    finGeste(retenue, module, Date.now(), reglages.reponseMs)
    montrerEnCours()
    relacher()
  }
  /** nouveau panneau, nouvelle étape, reprise : ce qui attendait n'a plus de plaque où aller */
  function oublierAttente() {
    minuteriesAttente.forEach(clearTimeout)
    minuteriesAttente.clear()
    attente.clear()
    doigts.clear()
  }

  function poser(m: ServerMessage, recu: number) {
    const maintenant = Date.now()
    if (m.type === 'status') {
      const rouge = rougeJusqua.get(m.module) ?? 0
      // un rouge reste à l'écran rougeMs, même affiché en retard : ce qui le remplace attend
      if (m.status !== 'ko' && maintenant < rouge) { plus(rouge - maintenant, () => { if ((rougeJusqua.get(m.module) ?? 0) === rouge) poser(m, recu) }); return }
      if (m.status === 'ko') rougeJusqua.set(m.module, maintenant + reglages.rougeMs)
      else rougeJusqua.delete(m.module)
    }
    const pris = appliquer(etat, m, recu)
    if (!pris && (m.type === 'value' || m.type === 'status' || m.type === 'props')) console.warn(`Message ${m.type} pour un module inconnu : ${m.module}`)
  }
  function relacher() {
    clearTimeout(liberation)
    const reste = retenue.jusqua - Date.now()
    if (retenue.gestes.size || reste <= 0) {
      const file = liberer(retenue, Date.now())
      if (file) for (const x of file) poser(x.m, x.recu)
      montrerEnCours()
      return
    }
    liberation = setTimeout(relacher, reste + 5)
  }

  const c = new Connexion({
    url: adresseServeur(useRuntimeConfig().public.wsUrl, window.location),
    seat,
    memoire: memoireOnglet,
    reglages,
    surMessage: (m) => {
      const maintenant = Date.now()
      if (mettreDeCote(retenue, m, maintenant)) return
      if (SANS_ATTENTE.has(m.type)) oublierAttente()
      if (SANS_ATTENTE.has(m.type) || (m.type === 'feedback' && m.kind === 'freeze')) {
        clearTimeout(liberation)
        for (const x of vider(retenue)) poser(x.m, x.recu)
        rougeJusqua.clear()
      } else if (retenue.file.length) relacher() // attente finie mais file pas encore vidée : elle passe avant
      poser(m, maintenant)
      montrerEnCours()
    },
    surEtat: (e, r) => {
      connexion.value = e
      raison.value = r ?? ''
      if (e === 'ouverte') dejaConnecte.value = true
    },
  })
  etat.token = c.jeton

  onMounted(() => c.demarrer())
  onBeforeUnmount(() => { c.arreter(); clearTimeout(liberation); minuteries.forEach(clearTimeout); oublierAttente() })

  return {
    etat,
    connexion,
    raison,
    dejaConnecte,
    /**
     * geste fini sur une plaque : part au serveur, et le verdict attend verdictMs. Sur un composant à plusieurs
     * clics, l'état est gardé et ne part qu'après attenteMs sans contact (voyant orange jusque-là).
     */
    action: (module: string, payload: Payload) => {
      const composant = composantDe(module)
      if (reglages.aAttendre.has(composant)) {
        garder(attente, module, composant, payload)
        debutGeste(retenue, module) // le verdict reste retenu tant que l'état attend
        if (!doigts.has(module)) armer(module)
        montrerEnCours()
        return
      }
      // ce qui attend ailleurs part d'abord : en prod, l'ordre des actions compte
      for (const autre of [...attente.keys()]) envoyerAttente(autre)
      c.action(module, payload)
      finGeste(retenue, module, Date.now(), reglages.verdictMs)
      montrerEnCours()
      relacher()
    },
    /** début (true) ou fin (false) d'un geste sur une plaque : voyant orange, verdict retenu */
    geste: (module: string, en: boolean) => {
      if (en) doigts.add(module)
      else doigts.delete(module)
      if (attente.has(module)) { // la plaque attend son état final : toucher repousse l'envoi, lâcher relance l'attente
        if (en) clearTimeout(minuteriesAttente.get(module))
        else armer(module)
        return
      }
      if (en) debutGeste(retenue, module)
      else finGeste(retenue, module, Date.now(), reglages.verdictMs)
      montrerEnCours()
      relacher()
    },
    /** valeur provisoire pendant le geste : affichée tout de suite, recalée par le `value` du serveur */
    valeurProvisoire: (module: string, valeur: unknown) => {
      const m = etat.modules.find((x) => x.id === module)
      if (m) m.value = valeur
    },
    pret: (name: string) => c.pret(name),
  }
}
