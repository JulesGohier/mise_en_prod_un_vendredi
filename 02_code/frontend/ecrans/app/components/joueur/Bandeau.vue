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
.bandeau {
  display: grid;
  grid-template-columns: minmax(250px, 1.1fr) minmax(300px, 1.4fr) minmax(220px, auto) minmax(170px, auto);
  align-items: center;
  gap: 22px;
  padding: 0 18px;
  background: linear-gradient(#1b2238, #141a2c);
  border-bottom: 2px solid #070a14;
  color: #eef1f6;
  font-family: var(--mp-font-mono);
  min-width: 0;
}
.bandeau__etape { display: flex; align-items: baseline; gap: 12px; min-width: 0; white-space: nowrap; }
.bandeau__numero { font-size: 14px; font-weight: 800; color: #ffd23f; text-transform: uppercase; letter-spacing: .06em; }
.bandeau__nom { font-family: var(--mp-font-engrave); font-size: 24px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; }
.bandeau__progres { display: flex; align-items: center; gap: 12px; min-width: 0; }
.bandeau__etiquette { font-size: 14px; color: #c3cad8; }
.bandeau__barre { flex: 1; height: 14px; border-radius: 7px; background: #070a14; border: 1px solid #2a3150; overflow: hidden; }
.bandeau__rempli { display: block; height: 100%; background: linear-gradient(90deg, #5b8cff, #7aa2ff); transition: width .4s; }
.bandeau__compte { font-size: 16px; font-weight: 800; min-width: 64px; text-align: right; }
.bandeau__chrono { display: flex; align-items: baseline; justify-content: flex-end; gap: 12px; white-space: nowrap; }
.bandeau__temps { font-size: 30px; font-weight: 800; font-variant-numeric: tabular-nums; }
.bandeau__penalite { font-size: 16px; font-weight: 800; color: #ff9a4d; }
.bandeau__penalite small { font-size: 14px; font-weight: 600; }
.bandeau__penalite--vide { color: #8d97ad; }
.bandeau__hors { font-size: 16px; color: #c3cad8; }
.bandeau__poste { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; font-size: 14px; white-space: nowrap; }
.bandeau__place { font-weight: 800; }
.bandeau__connexion::before { content: '●'; margin-right: 6px; }
.bandeau__connexion--ouverte { color: #7ef0bd; }
.bandeau__connexion--connexion, .bandeau__connexion--perdue { color: #ffd23f; }
.bandeau__connexion--refusee { color: #ff6b6b; }
</style>
