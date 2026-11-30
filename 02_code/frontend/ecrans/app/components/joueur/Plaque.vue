<script setup lang="ts">
/**
 * Une plaque du panneau : MpPlate (nom gravé, voyant) et le mécanisme demandé par le serveur.
 * - la valeur affichée est celle du serveur ; pendant un geste, la valeur provisoire du
 *   composant remonte (`valeur`) et sera recalée par le prochain `value` ;
 * - le geste fini remonte tel quel (`action`), c'est ce qui part au serveur ;
 * - chaque `status: ok` allume le voyant vert, qui reste allumé jusqu'au panneau suivant
 *   (le serveur décide), et un halo vert de 2 s autour de la plaque (`flashMs`, app.config.ts) ;
 * - un geste commence (doigt posé, touche enfoncée) et finit (`geste`) : pendant ce temps et
 *   l'attente du verdict, le voyant est orange (`enCours`, lib/retenue.ts, REGLES.md § 4).
 */
import { MpPlate } from 'mise-en-prod-ui'
import type { ModuleEnJeu } from '~/lib/etat'
import { aUnModele, composantDe } from '~/lib/bibliotheque'

const props = defineProps<{ module: ModuleEnJeu; zone: string; disabled: boolean }>()
const { ecran } = useAppConfig()
const emit = defineEmits<{ action: [payload: Record<string, unknown>]; valeur: [valeur: unknown]; geste: [en: boolean] }>()

// début et fin d'un geste : doigt posé sur la plaque puis levé n'importe où, ou touche de jeu
let finDuDoigt: (() => void) | null = null
function doigt(ev: PointerEvent) {
  if (props.disabled || ev.button > 0 || finDuDoigt) return
  emit('geste', true)
  finDuDoigt = () => {
    window.removeEventListener('pointerup', finDuDoigt!, true)
    window.removeEventListener('pointercancel', finDuDoigt!, true)
    finDuDoigt = null
    emit('geste', false)
  }
  window.addEventListener('pointerup', finDuDoigt, true)
  window.addEventListener('pointercancel', finDuDoigt, true)
}
const TOUCHES = new Set(['Enter', ' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])
function touche(ev: KeyboardEvent, en: boolean) {
  if (props.disabled || !TOUCHES.has(ev.key) || (en && ev.repeat)) return
  emit('geste', en)
}
onBeforeUnmount(() => finDuDoigt?.())

const item = computed(() => composantDe(props.module.component))
const liaison = computed(() => {
  const it = item.value
  const modele = it && aUnModele(it)
    ? { modelValue: props.module.value, 'onUpdate:modelValue': (v: unknown) => emit('valeur', v) }
    : {}
  return { ...props.module.props, ...modele, disabled: props.disabled || props.module.props.disabled === true }
})
</script>

<template>
  <div class="plaque" :style="{ gridArea: zone }" :data-module="module.id" :data-composant="module.component"
    @pointerdown.capture="doigt" @keydown.capture="touche($event, true)" @keyup.capture="touche($event, false)">
    <MpPlate :label="module.label" :status="module.enCours ? 'busy' : module.status" :show-led="item?.led !== false">
      <component :is="item.component" v-if="item" v-bind="liaison" @action="(p: Record<string, unknown>) => emit('action', p)" />
      <div v-else class="plaque__inconnu">{{ module.component }} ?</div>
    </MpPlate>
    <span v-if="module.flash" :key="module.flash" class="plaque__halo" :style="{ animationDuration: `${ecran.flashMs}ms` }" aria-hidden="true" />
  </div>
</template>

<style>
.plaque { position: relative; min-width: 0; min-height: 0; }
.plaque__inconnu { display: grid; place-items: center; font: 700 14px var(--mp-font-mono); color: var(--mp-engrave); }
.plaque__halo {
  position: absolute;
  inset: -7px;
  border-radius: 16px;
  pointer-events: none;
  opacity: 0;
  box-shadow: 0 0 0 4px var(--mp-ok), 0 0 22px 8px var(--mp-ok);
  animation: plaque-halo 2s ease-out;
}
/* bien visible, puis s'efface sur la fin */
@keyframes plaque-halo { 0%, 55% { opacity: 1; } 100% { opacity: 0; } }
</style>
