<script setup lang="ts">
/**
 * Page de démonstration : les 38 composants branchés sur leur plaque, à la taille choisie.
 * Chaque action est jugée par une règle d'exemple (en jeu : par le serveur) et allume le voyant.
 */
import { reactive, ref, computed } from 'vue'
import MpPlate from '../src/components/MpPlate.vue'
import type { LedStatus } from '../src/components/MpLed.vue'
import { catalogue, type Footprint } from '../src/catalogue'
import { rules } from './rules'

/** taille d'une case selon la grille */
const grids = { '4×3 (démo)': [317, 171], '6×5 (prod)': [210, 100], 'Grand (×2)': [420, 200] } as const
type GridName = keyof typeof grids
const grid = ref<GridName>('4×3 (démo)')
const cells: Record<Footprint, [number, number]> = { '1': [1, 1], '2v': [1, 2], '2x2': [2, 2] }
const size = (fp: Footprint) => {
  const [w, h] = grids[grid.value], [cw, ch] = cells[fp], gap = 12
  return { width: `${w * cw + gap * (cw - 1)}px`, height: `${h * ch + gap * (ch - 1)}px` }
}

const status = reactive<Record<number, LedStatus>>({})
const log = reactive<Record<number, string>>({})
const timers: Record<number, ReturnType<typeof setTimeout>> = {}
function onEvent(id: number, event: string, payload: Record<string, unknown> = {}) {
  log[id] = `${event} ${JSON.stringify(payload)}`
  const r = rules[id]
  if (!r) return
  const s = r.judge(payload, event)
  if (s === undefined) return
  status[id] = s
  clearTimeout(timers[id])
  if (s) timers[id] = setTimeout(() => { status[id] = null }, 1800)
}
const items = computed(() => catalogue)
</script>

<template>
  <main class="pg">
    <header class="pg__head">
      <h1>Mise en prod un vendredi · 38 composants</h1>
      <p>Chaque mécanisme est branché sur une <code>MpPlate</code>. Les règles d’exemple allument le voyant ; en jeu, c’est le serveur qui juge.</p>
      <div class="pg__sizes">
        <button v-for="(_, name) in grids" :key="name" :class="{ on: grid === name }" @click="grid = name">{{ name }}</button>
      </div>
    </header>
    <section class="pg__grid">
      <article v-for="it in items" :key="it.id" class="pg__item">
        <div class="pg__title"><b>{{ String(it.id).padStart(2, '0') }} · {{ it.name }}</b> <span>&lt;{{ it.tag }}&gt; · {{ it.logic }} · {{ it.footprint }}</span></div>
        <div class="pg__goal">{{ rules[it.id]?.goal ?? 'Écran : rien à manipuler' }}</div>
        <div :style="size(it.footprint)">
          <MpPlate :label="it.name" :status="status[it.id] ?? null" :show-led="it.led !== false">
            <component :is="it.component" @action="(p: Record<string, unknown>) => onEvent(it.id, 'action', p)" @complete="() => onEvent(it.id, 'complete')" />
          </MpPlate>
        </div>
        <div class="pg__log">{{ log[it.id] ?? '…' }}</div>
      </article>
    </section>
  </main>
</template>

<style>
body { margin: 0; background: radial-gradient(circle at 30% 20%, #1f2742, #171d31 55%, #121729); color: #fff; font-family: 'Baloo 2', system-ui, sans-serif; }
.pg { padding: 24px; }
.pg__head h1 { margin: 0; color: #ffd23f; font-size: 30px; }
.pg__head p { margin: 4px 0 12px; color: #c3cad8; }
.pg__sizes { display: flex; gap: 8px; }
.pg__sizes button { height: 32px; padding: 0 12px; border: 2px solid #121829; border-radius: 10px; background: #1b2238; color: #dfe4ee; font: 800 13px 'JetBrains Mono', monospace; cursor: pointer; }
.pg__sizes button.on { background: #ffd23f; color: #121829; }
.pg__grid { display: flex; flex-wrap: wrap; gap: 28px; margin-top: 20px; align-items: flex-start; }
.pg__title { font: 800 13px 'JetBrains Mono', monospace; }
.pg__title span { color: #8d97ad; font-weight: 600; }
.pg__goal { margin: 2px 0 10px; color: #ffd23f; font-size: 14px; }
.pg__log { margin-top: 10px; max-width: 320px; font: 600 11px 'JetBrains Mono', monospace; color: #7ef0bd; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style>
