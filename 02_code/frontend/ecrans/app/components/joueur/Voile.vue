<script setup lang="ts">
/** Voile posé sur une zone de l'écran : il bloque les gestes en dessous et affiche un message. */
withDefaults(defineProps<{ ton?: 'info' | 'alerte' | 'calme'; titre: string; texte?: string; grand?: string }>(), { ton: 'info', texte: '', grand: '' })
</script>

<template>
  <div class="voile" :class="`voile--${ton}`" role="alert">
    <div class="voile__boite">
      <strong class="voile__titre">{{ titre }}</strong>
      <span v-if="grand" class="voile__grand">{{ grand }}</span>
      <span v-if="texte" class="voile__texte">{{ texte }}</span>
      <slot />
    </div>
  </div>
</template>

<style>
.voile {
  position: absolute;
  inset: 0;
  z-index: 10;
  display: grid;
  place-items: center;
  background: rgba(7, 10, 20, .78);
  backdrop-filter: blur(3px);
}
.voile__boite {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  max-width: 760px;
  padding: 28px 44px;
  border: 2px solid #2a3150;
  border-radius: 18px;
  background: #121829;
  color: #eef1f6;
  text-align: center;
  font-family: var(--mp-font-mono);
  box-shadow: 0 12px 40px rgba(0, 0, 0, .5);
}
.voile__titre { font-family: var(--mp-font-engrave); font-size: 40px; color: #ffd23f; }
.voile--alerte .voile__titre { color: #ff6b6b; }
.voile--calme .voile__titre { color: #7aa2ff; }
.voile__grand { font-size: 96px; font-weight: 800; line-height: 1; font-variant-numeric: tabular-nums; }
.voile__texte { font-size: 18px; color: #c3cad8; }
.voile button {
  margin-top: 6px;
  height: 48px;
  padding: 0 26px;
  border: 2px solid #070a14;
  border-radius: 12px;
  background: #ffd23f;
  color: #121829;
  font: 800 18px var(--mp-font-mono);
  cursor: pointer;
}
</style>
