<script setup lang="ts">
/**
 * Une plaque du panneau : MpPlate (nom gravé, voyant) et le mécanisme demandé par le serveur.
 * - la valeur affichée est celle du serveur ; pendant un geste, la valeur provisoire du
 *   composant remonte (`valeur`) et sera recalée par le prochain `value` ;
 * - le geste fini remonte tel quel (`action`), c'est ce qui part au serveur ;
 * - chaque `status: ok` allume le voyant vert, qui reste allumé jusqu'au panneau suivant
 *   (le serveur décide), et un halo vert de 2 s autour de la plaque (`flashMs`, app.config.ts).
 */
import { MpPlate } from 'mise-en-prod-ui'
import type { ModuleEnJeu } from '~/lib/etat'
import { aUnModele, composantDe } from '~/lib/bibliotheque'

const props = defineProps<{ module: ModuleEnJeu; zone: string; disabled: boolean }>()
const { ecran } = useAppConfig()
const emit = defineEmits<{ action: [payload: Record<string, unknown>]; valeur: [valeur: unknown] }>()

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
  <div class="plaque" :style="{ gridArea: zone }" :data-module="module.id" :data-composant="module.component">
    <MpPlate :label="module.label" :status="module.status" :show-led="item?.led !== false">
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
