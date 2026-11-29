<script setup lang="ts">
// Sommaire des écrans (remplace la page de preuve du lot L0).
useHead({ title: 'Mise en prod un vendredi' })
</script>

<template>
  <main class="sommaire">
    <h1>Mise en prod un vendredi</h1>
    <nav>
      <NuxtLink :to="{ path: '/jouer', query: { place: 'A' } }">Jouer · place A</NuxtLink>
      <NuxtLink :to="{ path: '/jouer', query: { place: 'B' } }">Jouer · place B</NuxtLink>
      <NuxtLink :to="{ path: '/jouer', query: { place: 'C' } }">Jouer · place C</NuxtLink>
      <NuxtLink to="/bac-a-sable">Bac à sable</NuxtLink>
      <NuxtLink to="/arbitre">Arbitre</NuxtLink>
      <NuxtLink to="/classement">Classement</NuxtLink>
    </nav>
  </main>
</template>

<style>
.sommaire { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 28px; height: 100vh; color: #eef1f6; font-family: var(--mp-font-mono); }
.sommaire h1 { margin: 0; font-family: var(--mp-font-engrave); font-size: 56px; color: #ffd23f; }
.sommaire nav { display: flex; flex-wrap: wrap; justify-content: center; gap: 16px; }
.sommaire a { padding: 14px 24px; border: 2px solid #2a3150; border-radius: 12px; background: #1b2238; color: #eef1f6; font: 800 18px var(--mp-font-mono); text-decoration: none; }
.sommaire a:hover { border-color: #ffd23f; }
</style>
