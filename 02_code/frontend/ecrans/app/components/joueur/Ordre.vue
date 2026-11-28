<script setup lang="ts">
/**
 * Zone de l'ordre (REGLES.md § 3 et § 4) : l'ordre à annoncer, ses actions cochées au fur et
 * à mesure, et son compte à rebours. Jamais l'identifiant des modules visés (le serveur ne
 * l'envoie pas). Sans action : « Reste à l'écoute ». En prod, actions numérotées.
 */
import type { Order, Phase } from '~/types/contrat'
import { secondesRestantes } from '~/lib/temps'

const props = defineProps<{ order: Order | null; resteMs: number | null; phase: Phase }>()

const lignes = computed(() => props.order?.lines ?? [])
const part = computed(() => {
  const o = props.order
  if (!o || o.totalMs === null || props.resteMs === null || o.totalMs <= 0) return null
  return Math.max(0, Math.min(1, props.resteMs / o.totalMs))
})
const urgent = computed(() => props.resteMs !== null && props.resteMs <= 5000)
/** taille du texte selon le nombre d'actions : tout tient dans les 128 px */
const taille = computed(() => (lignes.value.length >= 3 ? 'petit' : lignes.value.length === 2 ? 'moyen' : 'grand'))
const toutFait = computed(() => lignes.value.length > 0 && lignes.value.every((l) => l.done))
</script>

<template>
  <section class="ordre" :class="{ 'ordre--urgent': urgent && !toutFait }" aria-live="polite">
    <template v-if="phase === 'demo-free'">
      <div class="ordre__message">
        <strong>Touchez à tout !</strong>
        <span>Prenez le panneau en main : aucun ordre pour l'instant, rien ne compte.</span>
      </div>
    </template>

    <template v-else-if="!order">
      <div class="ordre__message ordre__message--calme"><span>En attente du prochain ordre…</span></div>
    </template>

    <template v-else-if="!lignes.length">
      <div class="ordre__message">
        <strong>Reste à l'écoute</strong>
        <span>Tu n'as plus d'ordre à lire. Tes coéquipiers peuvent encore avoir besoin de toi.</span>
      </div>
    </template>

    <template v-else>
      <div class="ordre__corps">
        <div class="ordre__exclamation">{{ order.exclamation }}</div>
        <component :is="order.numbered ? 'ol' : 'ul'" class="ordre__lignes" :class="`ordre__lignes--${taille}`">
          <li v-for="(l, i) in lignes" :key="i" class="ordre__ligne" :class="{ 'ordre__ligne--faite': l.done }">
            <span class="ordre__coche" :aria-label="l.done ? 'fait' : 'à faire'">{{ l.done ? '✓' : order.numbered ? `${i + 1}.` : '•' }}</span>
            <span class="ordre__texte">{{ l.text }}</span>
          </li>
        </component>
      </div>
      <div class="ordre__temps">
        <template v-if="resteMs !== null">
          <span class="ordre__secondes">{{ secondesRestantes(resteMs) }}<small> s</small></span>
          <span class="ordre__jauge"><span class="ordre__reste" :style="{ width: `${(part ?? 0) * 100}%` }" /></span>
        </template>
        <span v-else class="ordre__illimite">sans limite</span>
      </div>
    </template>
  </section>
</template>

<style>
.ordre {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 190px;
  align-items: center;
  gap: 24px;
  padding: 10px 22px;
  background: radial-gradient(ellipse at 30% 0%, #0d1424, var(--mp-screen) 70%);
  border-bottom: 2px solid #070a14;
  color: #f4f6fb;
  font-family: var(--mp-font-mono);
  overflow: hidden;
  min-height: 0;
}
.ordre__corps { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.ordre__exclamation { font-family: var(--mp-font-engrave); font-size: 22px; font-weight: 700; line-height: 1; color: #ffd23f; white-space: nowrap; }
.ordre__lignes { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.ordre__ligne { display: flex; align-items: baseline; gap: 12px; line-height: 1.15; }
.ordre__lignes--grand .ordre__ligne { font-size: 30px; }
.ordre__lignes--moyen .ordre__ligne { font-size: 25px; }
.ordre__lignes--petit .ordre__ligne { font-size: 21px; }
.ordre__coche { flex: none; min-width: 1.4em; font-weight: 800; color: #8d97ad; }
/* jamais tronqué : le lecteur doit pouvoir tout lire ; passe à la ligne au besoin */
.ordre__texte { font-weight: 700; overflow-wrap: anywhere; }
.ordre__ligne--faite .ordre__coche { color: var(--mp-screen-text); }
.ordre__ligne--faite .ordre__texte { color: #8d97ad; text-decoration: line-through; text-decoration-thickness: 2px; }
.ordre__temps { display: flex; flex-direction: column; align-items: flex-end; gap: 8px; }
.ordre__secondes { font-size: 44px; font-weight: 800; font-variant-numeric: tabular-nums; line-height: 1; }
.ordre__secondes small { font-size: 20px; }
.ordre__jauge { width: 100%; height: 12px; border-radius: 6px; background: #1b2238; overflow: hidden; }
.ordre__reste { display: block; height: 100%; background: #7aa2ff; transition: width .1s linear; }
.ordre__illimite { font-size: 16px; color: #8d97ad; }
.ordre--urgent .ordre__secondes { color: #ff6b6b; animation: ordre-urgent .5s ease-in-out infinite alternate; }
.ordre--urgent .ordre__reste { background: #ff6b6b; }
@keyframes ordre-urgent { to { opacity: .45; } }
.ordre__message { grid-column: 1 / -1; display: flex; flex-direction: column; gap: 6px; }
.ordre__message strong { font-family: var(--mp-font-engrave); font-size: 38px; color: #ffd23f; }
.ordre__message span { font-size: 18px; color: #c3cad8; }
.ordre__message--calme span { font-size: 20px; color: #8d97ad; }
</style>
