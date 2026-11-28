<script setup lang="ts">
// Page de preuve du lot L0 : un mécanisme de mise-en-prod-ui rendu dans l'app Nuxt.
import { MpPlate, MpVanne } from 'mise-en-prod-ui'

const crans = ref(4)
</script>

<template>
  <main class="preuve">
    <!-- taille d'une plaque « 2 en hauteur » en grille 6 × 5 sur 1366 × 768 -->
    <div class="case">
      <MpPlate label="pipeline de données">
        <MpVanne v-model="crans" :max-crans="10" :green-zone="[6, 8]" />
      </MpPlate>
    </div>
    <p>Crans : {{ crans }}</p>
  </main>
</template>

<style scoped>
.preuve { padding: 24px; font-family: monospace; }
.case { width: 210px; height: 206px; }
</style>
