/**
 * La partie vue d'un poste : l'état (appliqué message par message) et sa connexion WebSocket.
 * Une instance par écran joueur ; la connexion vit tant que le composant est monté.
 */
import type { Seat } from '~/types/contrat'
import { Connexion, adresseServeur, type EtatConnexion, type MemoireOnglet } from '~/lib/connexion'
import { appliquer, creerEtat, type EtatJeu } from '~/lib/etat'
import { reglages } from '~/lib/reglages'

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

  const c = new Connexion({
    url: adresseServeur(useRuntimeConfig().public.wsUrl, window.location),
    seat,
    memoire: memoireOnglet,
    reglages,
    surMessage: (m) => {
      const pris = appliquer(etat, m, Date.now())
      if (!pris && (m.type === 'value' || m.type === 'status' || m.type === 'props')) console.warn(`Message ${m.type} pour un module inconnu : ${m.module}`)
    },
    surEtat: (e, r) => {
      connexion.value = e
      raison.value = r ?? ''
      if (e === 'ouverte') dejaConnecte.value = true
    },
  })
  etat.token = c.jeton

  onMounted(() => c.demarrer())
  onBeforeUnmount(() => c.arreter())

  return {
    etat,
    connexion,
    raison,
    dejaConnecte,
    /** geste fini sur une plaque */
    action: (module: string, payload: Record<string, unknown>) => c.action(module, payload),
    /** valeur provisoire pendant le geste : affichée tout de suite, recalée par le `value` du serveur */
    valeurProvisoire: (module: string, valeur: unknown) => {
      const m = etat.modules.find((x) => x.id === module)
      if (m) m.value = valeur
    },
    pret: (name: string) => c.pret(name),
  }
}
