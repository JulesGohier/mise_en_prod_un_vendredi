<script setup lang="ts">
/**
 * Zone de l'ordre (REGLES.md § 3 et § 4) : l'ordre à annoncer, ses actions cochées au fur et
 * à mesure, et son compte à rebours s'il en a un (aucun depuis le 30 nov. 2026 : l'ordre prend
 * alors toute la largeur). Jamais l'identifiant des modules visés (le serveur ne l'envoie pas).
 * Sans action : « Reste à l'écoute ». En prod, actions numérotées.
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
  <section class="ordre" :class="{ 'ordre--urgent': urgent && !toutFait, 'ordre--sans-limite': resteMs === null }" aria-live="polite">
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
      <div v-if="resteMs !== null" class="ordre__temps">
        <span class="ordre__secondes">{{ secondesRestantes(resteMs) }}<small> s</small></span>
        <span class="ordre__jauge"><span class="ordre__reste" :style="{ width: `${(part ?? 0) * 100}%` }" /></span>
      </div>
    </template>
  </section>
</template>

<style>
/* Aspect terminal (30 nov. 2026) : comme le bandeau, avec l'invite « $ » avant l'exclamation et
   un curseur clignotant après la dernière action (pseudo-éléments : le texte lu ne change pas). */
.ordre {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 190px;
  align-items: center;
  gap: 24px;
  padding: 10px 22px;
  background-color: var(--mp-screen, #05070e);
  background-image:
    repeating-linear-gradient(to bottom, rgba(126, 240, 189, .04) 0 1px, transparent 1px 3px),
    radial-gradient(ellipse at 30% 0%, rgba(126, 240, 189, .09), transparent 70%);
  border-bottom: 2px solid #070a14;
  box-shadow: inset 0 -1px 0 rgba(126, 240, 189, .28);
  color: var(--mp-screen-text, #7ef0bd);
  text-shadow: 0 0 8px rgba(126, 240, 189, .35);
  font-family: var(--mp-font-mono);
  overflow: hidden;
  min-height: 0;
}
.ordre__corps { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.ordre__exclamation { font-size: 20px; font-weight: 800; line-height: 1; color: #ffd23f; text-shadow: 0 0 8px rgba(255, 210, 63, .4); white-space: nowrap; }
.ordre__exclamation::before { content: '$ '; color: var(--mp-screen-text, #7ef0bd); }
.ordre__lignes { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.ordre__ligne { display: flex; align-items: baseline; gap: 12px; line-height: 1.15; }
.ordre__lignes--grand .ordre__ligne { font-size: 30px; }
.ordre__lignes--moyen .ordre__ligne { font-size: 25px; }
.ordre__lignes--petit .ordre__ligne { font-size: 21px; }
.ordre__coche { flex: none; min-width: 1.4em; font-weight: 800; opacity: .6; }
/* jamais tronqué : le lecteur doit pouvoir tout lire ; passe à la ligne au besoin */
.ordre__texte { font-weight: 700; color: #c9ffe8; overflow-wrap: anywhere; }
.ordre__ligne:last-child .ordre__texte::after { content: '▌'; margin-left: 6px; color: var(--mp-screen-text, #7ef0bd); animation: ordre-curseur 1.1s steps(1) infinite; }
@keyframes ordre-curseur { 50% { opacity: 0; } }
.ordre__ligne--faite .ordre__coche { opacity: 1; }
.ordre__ligne--faite .ordre__texte { color: #3f6b58; text-shadow: none; text-decoration: line-through; text-decoration-thickness: 2px; }
.ordre__temps { display: flex; flex-direction: column; align-items: flex-end; gap: 8px; }
.ordre__secondes { font-size: 44px; font-weight: 800; font-variant-numeric: tabular-nums; line-height: 1; }
.ordre__secondes small { font-size: 20px; }
.ordre__jauge { width: 100%; height: 16px; padding: 2px; box-sizing: border-box; background: #08140f; border: 1px solid rgba(126, 240, 189, .5); overflow: hidden; }
.ordre__reste { display: block; height: 100%; background: repeating-linear-gradient(90deg, var(--mp-screen-text, #7ef0bd) 0 8px, transparent 8px 11px); transition: width .1s linear; }
/* sans compte à rebours (30 nov. 2026) : pas de colonne des secondes */
.ordre--sans-limite { grid-template-columns: minmax(0, 1fr); }
.ordre--urgent .ordre__secondes { color: #ff6b6b; text-shadow: 0 0 10px rgba(255, 107, 107, .6); animation: ordre-urgent .5s ease-in-out infinite alternate; }
.ordre--urgent .ordre__jauge { border-color: rgba(255, 107, 107, .7); }
.ordre--urgent .ordre__reste { background: repeating-linear-gradient(90deg, #ff6b6b 0 8px, transparent 8px 11px); }
@keyframes ordre-urgent { to { opacity: .45; } }
.ordre__message { grid-column: 1 / -1; display: flex; flex-direction: column; gap: 6px; }
.ordre__message strong { font-size: 34px; font-weight: 800; color: #ffd23f; text-shadow: 0 0 10px rgba(255, 210, 63, .4); }
.ordre__message strong::before { content: '> '; color: var(--mp-screen-text, #7ef0bd); }
.ordre__message span { font-size: 18px; opacity: .85; }
.ordre__message--calme span { font-size: 20px; opacity: .65; }
.ordre__message--calme span::after { content: '▌'; margin-left: 6px; animation: ordre-curseur 1.1s steps(1) infinite; }
</style>
