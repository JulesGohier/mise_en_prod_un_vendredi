<script setup lang="ts">
// Classement (lot L10, REGLES.md § 4 ; § 9 : un serveur par poste, le classement commun en important les fichiers
// de résultats des autres postes). Le serveur du jeu trie (route /resultats) ; la page affiche, importe et exporte.
// Lecture sans code ; import et export avec le code de l'arbitre.
import type { ResultMessage } from '~/types/contrat'
import { chrono } from '~/lib/temps'

useHead({ title: 'Classement · Mise en prod un vendredi' })

/** un résultat validé, tel que GET /resultats le donne (sans prénoms ni graine) */
interface Classe { rank: number | null; id: string; poste: string; team: string | null; unranked: boolean; calm: boolean; result: ResultMessage }

const ROUTE = '/resultats'
/** le même que la page arbitre : saisi une fois dans l'onglet */
const CLE = 'mise-en-prod:arbitre:code'

const liste = ref<Classe[]>([])
const erreur = ref('')
const code = ref('')
const messages = ref<string[]>([])
const premierHors = computed(() => liste.value.findIndex((r) => r.unranked))

function garderCode() { try { sessionStorage.setItem(CLE, code.value) } catch { /* stockage indisponible */ } }

async function charger() {
  try {
    const r = await fetch(ROUTE, { cache: 'no-store' })
    if (!r.ok) throw new Error(String(r.status))
    liste.value = (await r.json()) as Classe[]
    erreur.value = ''
  } catch {
    erreur.value = 'Résultats injoignables : cette page doit être servie par le serveur du jeu.'
  }
}

onMounted(() => {
  try { code.value = sessionStorage.getItem(CLE) ?? '' } catch { /* stockage indisponible */ }
  void charger()
})

/** chaque fichier choisi part au serveur, qui ignore les résultats déjà connus */
async function importer(ev: Event) {
  const champ = ev.target as HTMLInputElement
  const fichiers = [...(champ.files ?? [])]
  champ.value = ''
  messages.value = []
  for (const f of fichiers) {
    let r: Response
    try {
      r = await fetch(ROUTE, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Code-Arbitre': code.value }, body: await f.text() })
    } catch {
      messages.value.push(`${f.name} : serveur injoignable`)
      break
    }
    if (r.ok) {
      const { added, known } = (await r.json()) as { added: number; known: number }
      messages.value.push(`${f.name} : ${added} ajouté${added > 1 ? 's' : ''}, ${known} déjà connu${known > 1 ? 's' : ''}`)
      garderCode()
    } else {
      messages.value.push(`${f.name} : ${await r.text()}`)
      if (r.status === 403) break // code faux : le serveur refuse tout pendant une seconde
    }
  }
  await charger()
}

/** tout ce que ce serveur connaît (résultats importés compris), prénoms et graines compris */
async function exporter() {
  messages.value = []
  let r: Response
  try {
    r = await fetch(ROUTE, { headers: { 'X-Code-Arbitre': code.value }, cache: 'no-store' })
  } catch {
    messages.value = ['Serveur injoignable']
    return
  }
  if (!r.ok) { messages.value = [await r.text()]; return }
  garderCode()
  const nom = /filename="([^"]+)"/.exec(r.headers.get('Content-Disposition') ?? '')?.[1] ?? 'resultats.json'
  const lien = document.createElement('a')
  lien.href = URL.createObjectURL(await r.blob())
  lien.download = nom
  lien.click()
  setTimeout(() => URL.revokeObjectURL(lien.href), 1000)
}

const nom = (r: Classe) => r.team ?? '(équipe sans nom)'
</script>

<template>
  <main class="classement">
    <header class="classement__tete">
      <h1>Classement</h1>
      <button type="button" class="calme" @click="charger">Rafraîchir</button>
    </header>

    <p v-if="erreur" class="non" role="alert">{{ erreur }}</p>
    <p v-else-if="!liste.length" class="doux">Aucun résultat validé pour l'instant.</p>

    <!-- le serveur envoie les équipes classées d'abord, puis celles hors classement -->
    <table v-if="liste.length">
      <thead>
        <tr><th>Rang</th><th>Équipe</th><th>Site</th><th>Temps final</th><th>Actions</th><th>Erreurs</th><th>Ordres expirés</th><th>Poste</th></tr>
      </thead>
      <tbody>
        <template v-for="(r, i) in liste" :key="r.id">
          <tr v-if="i === premierHors"><th colspan="8" class="separation">Hors classement : équipes complétées par un volontaire (CL-30, CL-32)</th></tr>
          <tr>
            <td class="rang">{{ r.rank ?? '—' }}</td>
            <td>{{ nom(r) }} <span v-if="r.calm" class="marque">au calme</span></td>
            <td :class="r.result.delivered ? 'oui' : 'non'">{{ r.result.delivered ? 'livré' : 'non livré' }}</td>
            <td>{{ r.result.delivered ? chrono(r.result.finalMs) : '—' }}</td>
            <td>{{ r.result.actions }}</td>
            <td>{{ r.result.errors }}</td>
            <td>{{ r.result.expired }}</td>
            <td class="doux">{{ r.poste }}</td>
          </tr>
        </template>
      </tbody>
    </table>

    <section class="carte">
      <h2>Résultats des autres postes</h2>
      <p class="doux">
        Un serveur par poste : exportez le fichier de chaque poste, puis importez-les ici. Un résultat déjà connu
        n'est pas ajouté deux fois. Il faut le code de l'arbitre de ce serveur.
      </p>
      <div class="ligne">
        <input v-model="code" type="password" inputmode="numeric" autocomplete="off" aria-label="Code de l'arbitre" placeholder="Code de l'arbitre">
        <label class="bouton" :class="{ inactif: !code }">
          Importer des fichiers…
          <input type="file" accept=".json,application/json" multiple :disabled="!code" @change="importer">
        </label>
        <button type="button" :disabled="!code" @click="exporter">Exporter ce poste</button>
      </div>
      <ul v-if="messages.length" aria-live="polite"><li v-for="(m, i) in messages" :key="i">{{ m }}</li></ul>
    </section>
  </main>
</template>

<style scoped>
.classement { min-height: 100vh; box-sizing: border-box; padding: 24px 32px; font: 600 18px var(--mp-font-mono); }
.classement__tete { display: flex; align-items: center; gap: 20px; margin-bottom: 16px; }
.classement__tete h1 { margin: 0; color: #ffd23f; font: 700 48px var(--mp-font-engrave); }
.classement__tete button { margin-left: auto; }
h2 { margin: 28px 0 8px; color: #8d97ad; font-size: 15px; text-transform: uppercase; letter-spacing: .06em; }
table { width: 100%; border-collapse: collapse; }
td, th { padding: 10px 8px; border-bottom: 1px solid #2a3150; text-align: left; }
th { color: #8d97ad; font-size: 14px; }
.rang { width: 3em; color: #ffd23f; font-size: 26px; font-weight: 800; }
.separation { padding-top: 28px; text-transform: uppercase; letter-spacing: .06em; }
.marque { margin-left: 8px; padding: 2px 8px; border-radius: 8px; background: #2a3150; color: #c3cad8; font-size: 13px; }
.oui { color: #7ef0bd; }
.non { color: #ff6b6b; }
.doux { color: #8d97ad; font-size: 14px; }
.carte { margin-top: 36px; padding: 16px 18px; border: 2px solid #2a3150; border-radius: 14px; background: #1b2238; }
.carte h2 { margin-top: 0; }
.ligne { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
input[type="password"] { height: 40px; padding: 0 12px; border: 2px solid #2a3150; border-radius: 10px; background: #070a14; color: #fff; font: inherit; }
button, .bouton { position: relative; display: inline-flex; align-items: center; height: 40px; box-sizing: border-box; padding: 0 14px; border: 2px solid #070a14; border-radius: 10px; background: #ffd23f; color: #121829; font: 800 15px var(--mp-font-mono); cursor: pointer; }
/* le champ fichier reste atteignable au clavier : masqué à l'œil, pas retiré */
.bouton input { position: absolute; width: 1px; height: 1px; opacity: 0; }
.bouton:focus-within { outline: 2px solid #fff; outline-offset: 2px; }
button.calme { background: #7aa2ff; }
button:disabled, .bouton.inactif { background: #4a5270; color: #8d97ad; cursor: not-allowed; }
</style>
