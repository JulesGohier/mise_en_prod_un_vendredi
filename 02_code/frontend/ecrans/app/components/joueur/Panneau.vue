<script setup lang="ts">
/**
 * Composant panneau : la grille cols × rows (6 × 5 à toutes les étapes, REGLES.md § 3) qui place
 * les plaques envoyées par le serveur (message `panel`) à leur case (col, row). Chaque plaque prend
 * 1 case, quelle que soit son emprise au catalogue : tous les modules ont la même taille. Les
 * cases libres reçoivent une plaque vide.
 * Aucune position en pixels : la grille remplit la place qu'on lui donne, sans défilement.
 */
import { MpPlate } from 'mise-en-prod-ui'
import type { ModuleEnJeu } from '~/lib/etat'
import { casesLibres, placer } from '~/lib/grille'
import { empriseDe } from '~/lib/bibliotheque'
import Plaque from './Plaque.vue'

const props = defineProps<{ cols: number; rows: number; modules: ModuleEnJeu[]; disabled?: boolean }>()
const emit = defineEmits<{ action: [module: string, payload: Record<string, unknown>]; valeur: [module: string, valeur: unknown]; geste: [module: string, en: boolean] }>()

const placement = computed(() => placer(props.modules, props.cols, props.rows, empriseDe, true))
const vides = computed(() => casesLibres(placement.value.places, props.cols, props.rows))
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
      @action="(p) => emit('action', m.id, p)" @valeur="(v) => emit('valeur', m.id, v)" @geste="(en) => emit('geste', m.id, en)"
    />
    <div v-for="c in vides" :key="`vide-${c.col}-${c.row}`" class="plaque plaque--vide" :style="{ gridArea: `${c.row} / ${c.col}` }" aria-hidden="true">
      <MpPlate :show-led="false" />
    </div>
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
/* plaque vide : la case existe, mais sans commande ; plus sombre, sans voyant ni geste */
.plaque--vide { position: relative; min-width: 0; min-height: 0; opacity: .38; filter: saturate(.4); pointer-events: none; }
</style>
