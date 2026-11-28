<script setup lang="ts">
/** Résultat (REGLES.md § 2) : « Site en ligne » ou « Déploiement annulé », temps, pénalités, statistiques. */
import type { ResultMessage } from '~/types/contrat'
import { chrono, secondes } from '~/lib/temps'

defineProps<{ result: Omit<ResultMessage, 'type'> | null }>()
</script>

<template>
  <section class="resultat">
    <template v-if="result">
      <h1 class="resultat__titre" :class="result.delivered ? 'resultat__titre--livre' : 'resultat__titre--annule'">
        {{ result.delivered ? 'Site en ligne' : 'Déploiement annulé' }}
      </h1>
      <p class="resultat__final">Temps final <strong>{{ chrono(result.finalMs) }}</strong></p>
      <dl class="resultat__stats">
        <div><dt>Chrono</dt><dd>{{ chrono(result.timeMs) }}</dd></div>
        <div><dt>Pénalités</dt><dd>+{{ secondes(result.penaltyMs) }}</dd></div>
        <div><dt>Erreurs</dt><dd>{{ result.errors }}</dd></div>
        <div><dt>Ordres expirés</dt><dd>{{ result.expired }}</dd></div>
        <div><dt>Actions réussies</dt><dd>{{ result.actions }}</dd></div>
      </dl>
      <p class="resultat__suite">L'arbitre valide le résultat, puis le poste repart pour l'équipe suivante.</p>
    </template>
    <p v-else class="resultat__suite">Partie terminée. En attente du résultat…</p>
  </section>
</template>

<style>
.resultat { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 20px; color: #eef1f6; font-family: var(--mp-font-mono); }
.resultat__titre { margin: 0; font-family: var(--mp-font-engrave); font-size: 76px; }
.resultat__titre--livre { color: #7ef0bd; }
.resultat__titre--annule { color: #ff6b6b; }
.resultat__final { margin: 0; font-size: 24px; }
.resultat__final strong { font-size: 44px; }
.resultat__stats { display: flex; gap: 36px; margin: 0; }
.resultat__stats div { display: flex; flex-direction: column; align-items: center; gap: 4px; }
.resultat__stats dt { font-size: 16px; color: #8d97ad; }
.resultat__stats dd { margin: 0; font-size: 30px; font-weight: 800; }
.resultat__suite { margin: 0; font-size: 18px; color: #c3cad8; }
</style>
