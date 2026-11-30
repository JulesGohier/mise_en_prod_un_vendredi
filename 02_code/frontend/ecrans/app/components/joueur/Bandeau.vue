<script setup lang="ts">
/**
 * Bandeau (REGLES.md § 3) : étape, progression du déploiement, chrono et pénalités.
 * Les couleurs ne portent jamais seules une information : tout est aussi écrit.
 */
import type { Phase, Progress, Seat, Stage } from '~/types/contrat'
import type { EtatConnexion } from '~/lib/connexion'
import { chrono, secondes } from '~/lib/temps'

const props = defineProps<{
  stage: Stage
  progress: Progress
  chronoMs: number
  nbEtapes: number
  seat: Seat | null
  name: string | null
  connexion: EtatConnexion
}>()

const PHASES_DEMO: readonly Phase[] = ['demo-free', 'demo-guided']
const enDemo = computed(() => props.stage.stage === 0 && (PHASES_DEMO.includes(props.stage.phase) || props.stage.phase === 'countdown'))
const avantPartie = computed(() => props.stage.phase === 'lobby')
const etape = computed(() => {
  if (avantPartie.value) return { numero: 'Accueil', nom: 'Mise en prod un vendredi' }
  if (props.stage.stage === 0) return { numero: 'Démo', nom: props.stage.name || 'Prise en main' }
  return { numero: `Étape ${props.stage.stage}/${props.nbEtapes}`, nom: props.stage.name }
})
const part = computed(() => (props.progress.total > 0 ? Math.min(1, props.progress.done / props.progress.total) : 0))
const libelleConnexion: Record<EtatConnexion, string> = { connexion: 'connexion…', ouverte: 'en ligne', perdue: 'reconnexion…', refusee: 'refusé' }
</script>

<template>
  <header class="bandeau">
    <div class="bandeau__etape">
      <span class="bandeau__numero">{{ etape.numero }}</span>
      <span class="bandeau__nom">{{ etape.nom }}</span>
    </div>

    <div v-if="!avantPartie" class="bandeau__progres" :aria-label="`Déploiement : ${progress.done} sur ${progress.total}`">
      <span class="bandeau__etiquette">Déploiement</span>
      <span class="bandeau__barre"><span class="bandeau__rempli" :style="{ width: `${part * 100}%` }" /></span>
      <span class="bandeau__compte">{{ progress.done }} / {{ progress.total }}</span>
    </div>
    <div v-else class="bandeau__progres" />

    <div class="bandeau__chrono">
      <template v-if="enDemo"><span class="bandeau__hors">hors chrono</span></template>
      <template v-else-if="!avantPartie">
        <span class="bandeau__temps">{{ chrono(chronoMs) }}</span>
        <span class="bandeau__penalite" :class="{ 'bandeau__penalite--vide': !progress.penaltyMs }">+{{ secondes(progress.penaltyMs) }}<small> pénalités</small></span>
      </template>
    </div>

    <div class="bandeau__poste">
      <span class="bandeau__place">{{ seat ? `Place ${seat}` : '' }}<template v-if="name"> · {{ name }}</template></span>
      <span class="bandeau__connexion" :class="`bandeau__connexion--${connexion}`">{{ libelleConnexion[connexion] }}</span>
    </div>
  </header>
</template>

<style>
/* Aspect terminal (30 nov. 2026) : fond d'écran, texte phosphore (--mp-screen-text), lignes de
   balayage, barre de progression en blocs. Crochets, invites et préfixes en pseudo-éléments :
   le texte lu par les lecteurs d'écran et les tests ne change pas. */
.bandeau {
  display: grid;
  grid-template-columns: minmax(250px, 1.1fr) minmax(300px, 1.4fr) minmax(220px, auto) minmax(170px, auto);
  align-items: center;
  gap: 22px;
  padding: 0 18px;
  background-color: var(--mp-screen, #05070e);
  background-image: repeating-linear-gradient(to bottom, rgba(126, 240, 189, .035) 0 1px, transparent 1px 3px);
  border-bottom: 2px solid #070a14;
  box-shadow: inset 0 -1px 0 rgba(126, 240, 189, .28);
  color: var(--mp-screen-text, #7ef0bd);
  text-shadow: 0 0 6px rgba(126, 240, 189, .35);
  font-family: var(--mp-font-mono);
  min-width: 0;
}
.bandeau__etape { display: flex; align-items: baseline; gap: 12px; min-width: 0; white-space: nowrap; }
.bandeau__numero { font-size: 14px; font-weight: 800; color: #ffd23f; text-shadow: 0 0 6px rgba(255, 210, 63, .4); text-transform: uppercase; letter-spacing: .06em; }
.bandeau__numero::before { content: '['; margin-right: 2px; }
.bandeau__numero::after { content: ']'; margin-left: 2px; }
.bandeau__nom { font-size: 21px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; }
.bandeau__progres { display: flex; align-items: center; gap: 12px; min-width: 0; }
.bandeau__etiquette { font-size: 14px; opacity: .8; }
.bandeau__etiquette::before { content: '> '; }
.bandeau__barre { flex: 1; height: 18px; padding: 2px; box-sizing: border-box; background: #08140f; border: 1px solid rgba(126, 240, 189, .5); overflow: hidden; }
.bandeau__rempli { display: block; height: 100%; background: repeating-linear-gradient(90deg, var(--mp-screen-text, #7ef0bd) 0 9px, transparent 9px 12px); box-shadow: 0 0 8px rgba(126, 240, 189, .5); transition: width .4s; }
.bandeau__compte { font-size: 16px; font-weight: 800; min-width: 64px; text-align: right; }
.bandeau__chrono { display: flex; align-items: baseline; justify-content: flex-end; gap: 12px; white-space: nowrap; }
.bandeau__temps { font-size: 30px; font-weight: 800; font-variant-numeric: tabular-nums; }
.bandeau__temps::before { content: 'T+'; font-size: 15px; font-weight: 700; opacity: .65; margin-right: 4px; }
.bandeau__penalite { font-size: 16px; font-weight: 800; color: #ff9a4d; text-shadow: 0 0 6px rgba(255, 154, 77, .4); }
.bandeau__penalite small { font-size: 14px; font-weight: 600; }
.bandeau__penalite--vide { color: #4f7d69; text-shadow: none; }
.bandeau__hors { font-size: 16px; opacity: .8; }
.bandeau__poste { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; font-size: 14px; white-space: nowrap; }
.bandeau__place { font-weight: 800; }
.bandeau__connexion::before { content: '●'; margin-right: 6px; }
.bandeau__connexion--ouverte { color: var(--mp-screen-text, #7ef0bd); }
.bandeau__connexion--connexion, .bandeau__connexion--perdue { color: #ffd23f; }
.bandeau__connexion--refusee { color: #ff6b6b; }
</style>
