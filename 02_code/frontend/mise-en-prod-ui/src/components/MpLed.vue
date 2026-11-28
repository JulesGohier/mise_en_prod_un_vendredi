<script lang="ts">
/** état du voyant de validation */
export type LedStatus = 'ok' | 'ko' | 'off' | null
</script>

<script setup lang="ts">
/**
 * MpLed : le voyant de validation, un seul par plaque.
 * 'ok' = vert (c'est bon), 'ko' = orange (raté), null ou 'off' = éteint.
 * C'est le serveur qui décide : le composant ne fait qu'afficher.
 * Les couleurs viennent des jetons --mp-ok et --mp-ko (surchargeables par props).
 */
import { computed } from 'vue'
const props = withDefaults(defineProps<{ status?: LedStatus; okColor?: string; koColor?: string }>(), { status: null, okColor: '', koColor: '' })
const color = computed(() => (props.status === 'ok' ? props.okColor || 'var(--mp-ok, #6ee7b0)' : props.koColor || 'var(--mp-ko, #ffab5e)'))
const lit = computed(() => props.status === 'ok' || props.status === 'ko')
</script>

<template>
  <span class="mp-led" :class="{ 'mp-led--on': lit }" :style="{ '--mp-led-color': color }" role="status"
    :aria-label="status === 'ok' ? 'validé' : status === 'ko' ? 'raté' : 'en attente'" />
</template>

<style>
.mp-led {
  position: relative;
  display: inline-block;
  box-sizing: border-box;
  aspect-ratio: 1 / .7;
  border-radius: 50%;
  border: 1px solid var(--mp-ink, #121829);
  background: radial-gradient(circle at 40% 32%, #ffffff, #b9c1d1 55%, #737d94);
  box-shadow: 0 1px 0 rgba(18, 24, 41, .25);
}
.mp-led::before {
  content: '';
  position: absolute;
  inset: 16%;
  border-radius: 50%;
  border: 1px solid var(--mp-ink, #121829);
  background: radial-gradient(circle at 40% 32%, #5c6582, #262d47 70%, #161b2e);
  transition: background .14s, box-shadow .14s;
}
.mp-led::after {
  content: '';
  position: absolute;
  left: 30%; top: 24%;
  width: 18%; height: 14%;
  border-radius: 50%;
  background: #ffffff;
  opacity: .85;
}
.mp-led--on::before {
  background: radial-gradient(circle at 40% 32%, #ffffff, var(--mp-led-color) 45%, var(--mp-led-color));
  box-shadow: 0 0 6px 2px var(--mp-led-color), 0 0 14px 4px color-mix(in srgb, var(--mp-led-color) 55%, transparent);
}
</style>
