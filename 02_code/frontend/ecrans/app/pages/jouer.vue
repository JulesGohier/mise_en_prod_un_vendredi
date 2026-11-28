<script setup lang="ts">
/**
 * /jouer?place=A : l'écran d'un joueur. La place vient de l'adresse : chaque PC garde la
 * sienne en marque-page (décision du 28 nov.) ; le PC de secours ouvre la même (CL-22).
 * Sans place valide, la page propose de choisir A, B ou C.
 */
import type { Seat } from '~/types/contrat'
import EcranJoueur from '~/components/joueur/EcranJoueur.vue'

const PLACES: readonly Seat[] = ['A', 'B', 'C']
const route = useRoute()
const seat = computed<Seat | null>(() => {
  const q = String(route.query.place ?? '').toUpperCase()
  return (PLACES as readonly string[]).includes(q) ? (q as Seat) : null
})
useHead({ title: () => (seat.value ? `Place ${seat.value} · Mise en prod un vendredi` : 'Mise en prod un vendredi') })
</script>

<template>
  <EcranJoueur v-if="seat" :key="seat" :seat="seat" />
  <main v-else class="choix-place">
    <h1>Mise en prod un vendredi</h1>
    <p>Quelle place pour ce poste ?</p>
    <nav>
      <NuxtLink v-for="p in PLACES" :key="p" :to="{ path: '/jouer', query: { place: p } }">Place {{ p }}</NuxtLink>
    </nav>
    <p class="choix-place__aide">Garde l'adresse en marque-page : ce poste rouvrira toujours la même place.</p>
  </main>
</template>

<style>
.choix-place { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 20px; height: 100vh; color: #eef1f6; font-family: var(--mp-font-mono); }
.choix-place h1 { margin: 0; font-family: var(--mp-font-engrave); font-size: 56px; color: #ffd23f; }
.choix-place p { margin: 0; font-size: 20px; }
.choix-place nav { display: flex; gap: 18px; }
.choix-place a { padding: 18px 34px; border: 2px solid #070a14; border-radius: 14px; background: #ffd23f; color: #121829; font: 800 26px var(--mp-font-mono); text-decoration: none; }
.choix-place__aide { color: #8d97ad; font-size: 16px !important; }
</style>
