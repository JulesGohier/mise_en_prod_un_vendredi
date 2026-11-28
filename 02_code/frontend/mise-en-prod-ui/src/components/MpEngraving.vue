<script setup lang="ts">
/**
 * MpEngraving : le nom gravé dans le métal de la plaque.
 * Une seule ligne, en capitales ; la taille est la plus grande qui tient dans le bandeau
 * (calcul en CSS avec les unités de conteneur, aucun JavaScript).
 * Le slot par défaut remplace le texte (icône, mise en forme particulière…).
 */
import { computed } from 'vue'
const props = withDefaults(defineProps<{ label?: string }>(), { label: '' })
const len = computed(() => String(Math.max(1, props.label.length)))
</script>

<template>
  <span class="mp-engraving" :style="{ '--mp-len': len }"><slot>{{ label }}</slot></span>
</template>

<style>
.mp-engraving {
  max-width: calc(100cqw - 190cqh);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--mp-font-engrave, 'Barlow Condensed', sans-serif);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: .07em;
  line-height: 1;
  /* la plus grande taille qui tient : hauteur du bandeau, ou largeur libre / nombre de lettres */
  font-size: max(7px, min(56cqh, calc((100cqw - 190cqh) / (var(--mp-len, 10) * .78))));
  /* la plaque est vue de biais : la gravure est écrasée comme elle */
  transform: scaleY(.7);
  color: var(--mp-engrave, #2a3150);
  /* effet gravé : arête claire en bas, ombre en haut */
  text-shadow: 0 1px 0 rgba(255, 255, 255, .95), 0 -1px 0 rgba(8, 12, 24, .55);
  pointer-events: none;
}
</style>
