<script setup lang="ts">
/**
 * MpPlate : la plaque générique sur laquelle on branche n'importe quel mécanisme.
 *
 * Elle prend toute la place de sa case de grille (largeur et hauteur à 100 %) et
 * se met en page toute seule : bandeau du nom gravé en haut (≈ 20 % de la hauteur),
 * voyant de validation à droite du bandeau, mécanisme centré dans ce qui reste.
 *
 *   <MpPlate label="pipeline de données" :status="status">
 *     <MpVanne v-model="crans" @action="envoyer" />
 *   </MpPlate>
 */
import MpEngraving from './MpEngraving.vue'
import MpLed from './MpLed.vue'
import type { LedStatus } from './MpLed.vue'

withDefaults(defineProps<{
  /** nom gravé (donné par le serveur, jamais écrit sur la pièce) */
  label?: string
  /** voyant de validation : 'ok' vert, 'ko' orange, null éteint */
  status?: LedStatus
  /** false pour les composants sans voyant (écrans) : la vis du coin revient */
  showLed?: boolean
  /** vis aux coins */
  screws?: boolean
}>(), { label: '', status: null, showLed: true, screws: true })
</script>

<template>
  <div class="mp-plate" :class="{ 'mp-plate--no-screws': !screws }">
    <div class="mp-plate__band">
      <span v-if="screws" class="mp-plate__screw mp-plate__screw--tl" aria-hidden="true" />
      <!-- slot « label » : remplacer la gravure par un contenu sur mesure -->
      <slot name="label"><MpEngraving :label="label" /></slot>
      <MpLed v-if="showLed" class="mp-plate__led" :status="status" />
      <span v-else-if="screws" class="mp-plate__screw mp-plate__screw--tr" aria-hidden="true" />
    </div>
    <div class="mp-plate__area"><slot /></div>
    <template v-if="screws">
      <span class="mp-plate__screw mp-plate__screw--bl" aria-hidden="true" />
      <span class="mp-plate__screw mp-plate__screw--br" aria-hidden="true" />
    </template>
  </div>
</template>

<style>
.mp-plate {
  container-type: size;
  position: relative;
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  border: 2px solid var(--mp-ink, #121829);
  border-radius: var(--mp-plate-radius, 12px);
  background: linear-gradient(135deg, var(--mp-plate-hi, #eef1f6), var(--mp-plate, #dfe4ee) 35%, #f2f4f8 50%, #d4dae5 70%, var(--mp-plate-lo, #c3cad8));
  box-shadow: 0 0 0 5px var(--mp-console, #070a14), 0 4px 0 5px var(--mp-console, #070a14),
    inset 0 1.5px 0 rgba(255, 255, 255, .75), inset 0 -4px 0 var(--mp-plate-edge, #737d94);
}
.mp-plate__band {
  position: relative;
  container-type: size;
  height: clamp(16px, 20cqh, 64px);
  display: flex;
  align-items: center;
  justify-content: center;
}
.mp-plate__area { position: relative; min-height: 0; padding: 0 4cqw 3cqh; }
.mp-plate__area > * { width: 100%; height: 100%; }
.mp-plate__led { position: absolute; right: 30cqh; top: 50%; width: 55cqh; height: 55cqh; transform: translateY(-50%); }
.mp-plate__screw {
  position: absolute;
  width: clamp(6px, 4.2cqmin, 16px);
  aspect-ratio: 1 / .7;
  border-radius: 50%;
  border: 1px solid var(--mp-ink, #121829);
  background: radial-gradient(circle at 38% 30%, #ffffff, #c3cad8 50%, #6b7489);
  box-shadow: 1px 1px 0 rgba(18, 24, 41, .18);
}
.mp-plate__screw::after {
  content: '';
  position: absolute;
  left: 18%; right: 18%; top: 50%;
  height: 16%;
  transform: translateY(-50%) rotate(28deg);
  background: var(--mp-ink, #121829);
  box-shadow: 0 1px 0 rgba(255, 255, 255, .7);
}
.mp-plate__band .mp-plate__screw { width: clamp(6px, 30cqh, 16px); top: 50%; transform: translateY(-50%); }
.mp-plate__screw--tl { left: 28cqh; }
.mp-plate__screw--tr { right: 28cqh; }
.mp-plate__screw--bl { left: 3cqmin; bottom: 2.5cqmin; }
.mp-plate__screw--br { right: 3cqmin; bottom: 2.5cqmin; }
</style>
