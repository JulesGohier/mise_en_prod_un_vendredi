<script setup lang="ts">
/**
 * L'écran complet d'un joueur (REGLES.md § 3 « L'écran d'un joueur ») :
 * bandeau (56 px), ordre (128 px), panneau (le reste), sans défilement ;
 * accueil avant la partie, résultat à la fin, et les voiles de la partie
 * (nouveau panneau, compte à rebours, pause, gel, connexion perdue, CL-25).
 */
import type { Seat } from '~/types/contrat'
import { bullesVisibles, chronoMs, estFige, panneauJouable, resteOrdreMs, restePhaseMs } from '~/lib/etat'
import { messageTaille, voileRetourPleinEcran } from '~/lib/ecran'
import { proteger } from '~/lib/protection'
import { reglages, uneCase } from '~/lib/reglages'
import { secondesRestantes } from '~/lib/temps'
import Bandeau from './Bandeau.vue'
import Ordre from './Ordre.vue'
import Panneau from './Panneau.vue'
import Accueil from './Accueil.vue'
import Resultat from './Resultat.vue'
import Voile from './Voile.vue'

const props = defineProps<{ seat: Seat }>()

const { ecran } = useAppConfig()
const jeu = useJeu(props.seat)
const { etat, connexion, raison, dejaConnecte } = jeu
const maintenant = useHorloge()
const { fenetre, pleinEcranVu, min, passerEnPleinEcran } = useFenetre()

const phase = computed(() => etat.stage.phase)
const vue = computed(() => (phase.value === 'lobby' ? 'accueil' : phase.value === 'finished' ? 'resultat' : 'jeu'))

const taille = computed(() => messageTaille(fenetre.value, min))
const voileFenetre = computed(() => voileRetourPleinEcran({ enPartie: vue.value === 'jeu', fenetre: fenetre.value, min, pleinEcranVu: pleinEcranVu.value }))
const voileConnexion = computed(() => connexion.value === 'refusee' || (dejaConnecte.value && connexion.value !== 'ouverte' && vue.value !== 'accueil'))

const fige = computed(() => estFige(etat, maintenant.value))
const actif = computed(() => connexion.value === 'ouverte' && panneauJouable(etat, maintenant.value) && !voileFenetre.value)
const bulles = computed(() => bullesVisibles(etat, maintenant.value))

const reste = (duree: number) => String(Math.max(1, secondesRestantes(restePhaseMs(etat, duree, maintenant.value))))
const nomEtape = computed(() => (etat.stage.stage > 0 ? `Étape ${etat.stage.stage}/${reglages.nbEtapes} · ${etat.stage.name}` : etat.stage.name))
const reprise = computed(() => etat.phasePrecedente === 'paused')

function pret(name: string) {
  passerEnPleinEcran()
  jeu.pret(name)
}

let retirer: (() => void) | null = null
onMounted(() => { retirer = proteger(document) })
onBeforeUnmount(() => retirer?.())
</script>

<template>
  <div class="ecran-joueur" :style="{ '--bandeau': `${ecran.bandeau}px`, '--ordre': `${ecran.ordre}px` }" :data-phase="phase" :data-vue="vue">
    <Bandeau
      :stage="etat.stage" :progress="etat.progress" :chrono-ms="chronoMs(etat, maintenant)" :nb-etapes="reglages.nbEtapes"
      :seat="etat.seat" :name="etat.name" :connexion="connexion"
    />

    <Accueil v-if="vue === 'accueil'" class="ecran-joueur__corps" :seat="seat" :name="etat.name" :connexion="connexion" :message-taille="taille" @pret="pret" />

    <Resultat v-else-if="vue === 'resultat'" class="ecran-joueur__corps" :result="etat.result" />

    <template v-else>
      <Ordre class="ecran-joueur__ordre" :order="etat.order" :reste-ms="resteOrdreMs(etat, maintenant)" :phase="phase" />

      <main class="ecran-joueur__panneau">
        <Panneau
          v-if="etat.panel" :cols="etat.panel.cols" :rows="etat.panel.rows" :modules="etat.modules" :disabled="!actif"
          :une-case="uneCase(reglages, etat.panel.stage)"
          @action="jeu.action" @valeur="jeu.valeurProvisoire"
        />
        <div class="ecran-joueur__bulles" aria-live="assertive">
          <p v-for="b in bulles" :key="b.id" class="bulle" :class="`bulle--${b.kind}`">{{ b.message }}</p>
        </div>
        <Voile v-if="fige" ton="alerte" titre="Panneau figé" :texte="etat.figeMessage" :grand="String(Math.max(1, secondesRestantes(etat.figeJusqua - maintenant)))" />
      </main>

      <div v-if="phase === 'transition'" class="ecran-joueur__voile-corps">
        <Voile ton="calme" titre="Nouveau panneau" :texte="`${nomEtape} — chrono arrêté`" :grand="reste(reglages.transitionMs)" />
      </div>
      <div v-else-if="phase === 'countdown'" class="ecran-joueur__voile-corps">
        <Voile
          :titre="reprise ? 'Reprise' : 'C\'est parti !'"
          :texte="reprise ? 'La partie reprend.' : `${nomEtape} — le chrono démarre.`"
          :grand="reste(reprise ? reglages.repriseMs : reglages.compteAReboursMs)"
        />
      </div>
      <div v-else-if="phase === 'paused'" class="ecran-joueur__voile-corps">
        <Voile ton="calme" titre="Partie en pause" texte="L'arbitre va la reprendre. Ne touchez à rien." />
      </div>
    </template>

    <div v-if="voileFenetre" class="ecran-joueur__voile-tout">
      <Voile ton="alerte" titre="Reviens en plein écran" texte="La fenêtre est trop petite ou n'est plus en plein écran. Le chrono continue !">
        <button type="button" @click="passerEnPleinEcran">Plein écran</button>
      </Voile>
    </div>
    <div v-else-if="voileConnexion" class="ecran-joueur__voile-tout">
      <Voile v-if="connexion === 'refusee'" ton="alerte" titre="Connexion refusée" :texte="raison" />
      <Voile v-else ton="alerte" titre="Connexion perdue" texte="Reconnexion en cours… ne ferme pas cet onglet." />
    </div>
  </div>
</template>

<style>
.ecran-joueur__bulles {
  position: absolute;
  top: 10px;
  left: 50%;
  z-index: 15;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  pointer-events: none;
}
.bulle {
  margin: 0;
  padding: 12px 28px;
  border: 2px solid #070a14;
  border-radius: 14px;
  font: 800 24px var(--mp-font-mono);
  box-shadow: 0 8px 24px rgba(0, 0, 0, .45);
  animation: bulle-entree .18s ease-out;
}
.bulle--error { background: #ff9a4d; color: #121829; }
.bulle--success { background: #7ef0bd; color: #121829; }
@keyframes bulle-entree { from { transform: translateY(-8px); opacity: 0; } }
</style>
