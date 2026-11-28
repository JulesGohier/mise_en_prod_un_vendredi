<script setup lang="ts">
/**
 * Composant panneau : la grille cols × rows qui place les plaques envoyées par le serveur
 * (message `panel`) selon leur case (col, row) et l'emprise du catalogue de mise-en-prod-ui
 * (1 case pour toutes dans les étapes `singleCell`).
 * Aucune position en pixels : la grille remplit la place qu'on lui donne, sans défilement.
 */
import type { ModuleEnJeu } from '~/lib/etat'
import { placer } from '~/lib/grille'
import { empriseDe } from '~/lib/bibliotheque'
import Plaque from './Plaque.vue'

const props = defineProps<{
  cols: number; rows: number; modules: ModuleEnJeu[]; disabled?: boolean
  /** toutes les plaques sur 1 case (étapes `singleCell` de etapes.json : grilles 4 × 3) */
  uneCase?: boolean
}>()
const emit = defineEmits<{ action: [module: string, payload: Record<string, unknown>]; valeur: [module: string, valeur: unknown] }>()

const placement = computed(() => placer(props.modules, props.cols, props.rows, empriseDe, props.uneCase))
const zones = computed(() => new Map(placement.value.places.map((p) => [p.id, p.zone])))
watch(() => placement.value.erreurs, (e) => { if (e.length) console.error(`Panneau : ${e.join(' ; ')}`) }, { immediate: true })
</script>

<template>
  <div
    class="panneau"
    :data-grille="`${cols}x${rows}`"
    :style="{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }"
  >
    <Plaque
      v-for="m in modules" :key="m.id" :module="m" :zone="zones.get(m.id) ?? 'auto'" :disabled="!!disabled"
      @action="(p) => emit('action', m.id, p)" @valeur="(v) => emit('valeur', m.id, v)"
    />
  </div>
</template>

<style>
.panneau {
  display: grid;
  gap: 14px;
  /* la rainure du pupitre déborde de 5 px autour de chaque plaque, et de 9 px dessous */
  padding: 10px 14px 16px;
  height: 100%;
  box-sizing: border-box;
  min-height: 0;
}
</style>
