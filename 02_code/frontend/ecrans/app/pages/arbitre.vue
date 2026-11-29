<script setup lang="ts">
// Page de l'arbitre (lot L10 ; REGLES.md § 2 « Déroulé à un poste », § 5 et § 9) : code d'accès, nom de l'équipe,
// démo, pause, reprise, pénalité, abandon, validation du résultat, onglets en attente (CL-22, CL-24), état des
// places et avancement. Elle ne parle qu'au serveur du jeu (lot L7), par les messages d'arbitre du contrat.
import etapes from '../../../../config/etapes.json' with { type: 'json' }
import type { OverviewMessage, Phase, RefereeMessage, ResultMessage, Seat } from '~/types/contrat'
import { ConnexionArbitre, type EtatArbitre } from '~/lib/arbitre'
import { adresseServeur } from '~/lib/connexion'
import { reglages } from '~/lib/reglages'
import { chrono, secondes } from '~/lib/temps'

useHead({ title: 'Arbitre · Mise en prod un vendredi' })

/** le code reste dans l'onglet : un rafraîchissement se reconnecte sans le redemander */
const CLE = 'mise-en-prod:arbitre:code'
/** REGLES.md § 4 : écran montré à un coéquipier, décidé par l'arbitre */
const PENALITE_MS = etapes.penalties.screenShownMs
const PHASES: Record<Phase, string> = {
  lobby: 'Accueil : en attente des joueurs', 'demo-free': 'Démo libre', 'demo-guided': 'Démo guidée',
  countdown: 'Compte à rebours', playing: 'Étape en cours', transition: 'Nouveau panneau', paused: 'En pause', finished: 'Partie terminée',
}
const EN_JEU: Phase[] = ['demo-free', 'demo-guided', 'countdown', 'playing', 'transition']

const url = adresseServeur(useRuntimeConfig().public.wsUrl, window.location)
const saisie = ref('')
const etat = ref<EtatArbitre | null>(null)
const raison = ref('')
const vue = ref<OverviewMessage | null>(null)
const resultat = ref<ResultMessage | null>(null)
const equipe = ref('')
const horsClassement = ref(false)
const auCalme = ref(false)
let connexion: ConnexionArbitre | null = null

function lireCode(): string | null { try { return sessionStorage.getItem(CLE) } catch { return null } }
function garderCode(code: string | null) {
  try { if (code === null) sessionStorage.removeItem(CLE); else sessionStorage.setItem(CLE, code) } catch { /* stockage indisponible */ }
}

function connecter(code: string) {
  connexion?.arreter()
  raison.value = ''
  etat.value = 'connexion'
  connexion = new ConnexionArbitre({
    url, code, reglages,
    surMessage: (m) => {
      if (m.type === 'result') { resultat.value = m; return }
      vue.value = m
      if (m.stage.phase !== 'finished') { resultat.value = null; horsClassement.value = false; auCalme.value = false }
    },
    surEtat: (e, r) => {
      etat.value = e
      if (e === 'ouverte') garderCode(code)
      if (e === 'refusee') { garderCode(null); raison.value = r; vue.value = null; connexion = null }
    },
  })
}

function entrer() {
  const code = saisie.value.trim()
  if (code) connecter(code)
  saisie.value = ''
}

onMounted(() => { const code = lireCode(); if (code) connecter(code) })
onBeforeUnmount(() => connexion?.arreter())

const envoyer = (m: RefereeMessage) => connexion?.envoyer(m)
const phase = computed<Phase>(() => vue.value?.stage.phase ?? 'lobby')
const etape = computed(() => vue.value?.stage.stage ?? 0)
const enJeu = computed(() => EN_JEU.includes(phase.value))
const enDemo = computed(() => etape.value === 0 && (phase.value === 'demo-free' || phase.value === 'demo-guided'))
const tousPrets = computed(() => vue.value?.seats.every((s) => s.ready) ?? false)
const libelleEtape = computed(() => {
  const v = vue.value
  if (!v || phase.value === 'lobby') return ''
  return v.stage.stage === 0 ? 'Démo (hors chrono)' : `Étape ${v.stage.stage}/${reglages.nbEtapes} · ${v.stage.name}`
})

function nommer() {
  const team = equipe.value.trim()
  if (team) envoyer({ type: 'setup', team })
}

function admettre(seat: Seat) { envoyer({ type: 'admit', seat }) }

function abandonner() {
  if (confirm('Abandonner la partie ? Aucun résultat n\'est gardé ; la même équipe rejoue depuis l\'accueil, avec un nouveau tirage (ou « Nouvelle équipe » si elle s\'en va).')) envoyer({ type: 'abort' })
}

/** à l'accueil, après un abandon, si l'équipe ne rejoue pas : le serveur efface l'équipe et les prénoms */
function nouvelleEquipe() {
  if (!confirm('Nouvelle équipe ? Le nom de l\'équipe et les trois prénoms sont effacés ; chaque joueur entre à nouveau le sien.')) return
  envoyer({ type: 'validate', unranked: false, calm: false })
  equipe.value = ''
}

function valider() {
  const r = resultat.value
  const resume = r ? `${r.delivered ? 'site livré' : 'site non livré'}, temps final ${chrono(r.finalMs)}` : 'résultat'
  const marques = [horsClassement.value ? 'hors classement' : 'classée', auCalme.value ? 'jouée au calme' : ''].filter(Boolean).join(', ')
  if (confirm(`Valider « ${vue.value?.team ?? 'équipe sans nom'} » : ${resume} ; ${marques} ?`))
    envoyer({ type: 'validate', unranked: horsClassement.value, calm: auCalme.value })
}
</script>

<template>
  <main class="arbitre">
    <header class="arbitre__tete">
      <h1>Arbitre</h1>
      <span v-if="etat === 'ouverte'" class="oui">● en ligne</span>
      <span v-else-if="etat === 'connexion' || etat === 'perdue'" class="non">● connexion au serveur…</span>
      <NuxtLink to="/classement" target="_blank">Classement</NuxtLink>
    </header>

    <form v-if="etat === null || etat === 'refusee'" class="carte arbitre__code" @submit.prevent="entrer">
      <h2>Code d'accès</h2>
      <p class="doux">Le code est affiché dans la console du serveur au démarrage (ou fixé par MISEENPROD_CODE_ARBITRE).</p>
      <div class="ligne">
        <input v-model="saisie" type="password" inputmode="numeric" autocomplete="off" aria-label="Code d'accès" placeholder="Code">
        <button type="submit" :disabled="!saisie.trim()">Entrer</button>
      </div>
      <p v-if="raison" class="non" role="alert">{{ raison }}. Attendez une seconde avant de réessayer.</p>
    </form>

    <div v-else-if="vue" class="arbitre__grille">
      <section class="carte">
        <h2>Équipe</h2>
        <p class="gros">{{ vue.team ?? '—' }}</p>
        <form class="ligne" @submit.prevent="nommer">
          <input v-model="equipe" maxlength="40" aria-label="Nom de l'équipe" placeholder="Nom de l'équipe" :disabled="phase !== 'lobby'">
          <button type="submit" :disabled="phase !== 'lobby' || !equipe.trim()">Enregistrer</button>
        </form>
        <p v-if="phase !== 'lobby'" class="doux">Le nom se change à l'accueil.</p>
        <div v-else-if="vue.team || vue.seats.some((s) => s.name)" class="ligne">
          <button type="button" class="danger" @click="nouvelleEquipe">Nouvelle équipe</button>
          <span class="doux">efface le nom et les trois prénoms</span>
        </div>
      </section>

      <section class="carte">
        <h2>Partie</h2>
        <p class="gros">{{ PHASES[phase] }}</p>
        <p>{{ libelleEtape }}</p>
        <p>Chrono <b>{{ chrono(vue.progress.elapsedMs) }}</b> · pénalités <b>{{ secondes(vue.progress.penaltyMs) }}</b></p>
        <p>Déploiement <b>{{ vue.progress.done }} / {{ vue.progress.total }}</b></p>
        <div class="barre"><span :style="{ width: `${vue.progress.total ? (100 * vue.progress.done) / vue.progress.total : 0}%` }" /></div>
        <p v-if="vue.launch">Lancement : annoncé par {{ vue.launch.announcer }}, bouton chez {{ vue.launch.holder }}</p>
      </section>

      <section class="carte">
        <h2>Places</h2>
        <table>
          <thead><tr><th>Place</th><th>Prénom</th><th>Connectée</th><th>Prête</th><th>Nouvel onglet</th></tr></thead>
          <tbody>
            <tr v-for="s in vue.seats" :key="s.seat">
              <td><b>{{ s.seat }}</b></td>
              <td>{{ s.name ?? '—' }}</td>
              <td :class="s.connected ? 'oui' : 'non'">{{ s.connected ? 'oui' : 'non' }}</td>
              <td :class="s.ready ? 'oui' : 'non'">{{ s.ready ? 'oui' : 'non' }}</td>
              <td><button v-if="s.waiting" type="button" @click="admettre(s.seat)">Accepter l'onglet</button></td>
            </tr>
          </tbody>
        </table>
      </section>

      <section class="carte">
        <h2>Commandes</h2>
        <div class="ligne">
          <button type="button" :disabled="phase !== 'lobby' || !vue.team || !tousPrets" @click="envoyer({ type: 'openDemo' })">Ouvrir la démo</button>
          <button type="button" :disabled="!enDemo" @click="envoyer({ type: 'skipToLaunch' })">Passer au lancement</button>
          <button type="button" :disabled="!enDemo" @click="envoyer({ type: 'restartDemo' })">Recommencer la démo</button>
        </div>
        <p v-if="phase === 'lobby' && (!vue.team || !tousPrets)" class="doux">La démo s'ouvre quand l'équipe a un nom et que les trois places sont prêtes.</p>
        <div class="ligne">
          <button type="button" class="calme" :disabled="!enJeu" @click="envoyer({ type: 'pause' })">Pause</button>
          <button type="button" class="calme" :disabled="phase !== 'paused'" @click="envoyer({ type: 'resume' })">Reprise</button>
          <button type="button" :disabled="!(enJeu || phase === 'paused') || etape === 0"
            @click="envoyer({ type: 'penalty', ms: PENALITE_MS, reason: 'Écran montré à un coéquipier' })">
            Pénalité {{ secondes(PENALITE_MS) }} (écran montré)
          </button>
        </div>
        <div class="ligne">
          <button type="button" class="danger" :disabled="phase === 'lobby'" @click="abandonner">Abandonner la partie</button>
        </div>
      </section>

      <section v-if="phase === 'finished'" class="carte arbitre__resultat">
        <h2>Résultat</h2>
        <template v-if="resultat">
          <p class="gros" :class="resultat.delivered ? 'oui' : 'non'">{{ resultat.delivered ? 'Site en ligne' : 'Déploiement annulé' }}</p>
          <p>
            Temps final <b>{{ chrono(resultat.finalMs) }}</b> (chrono {{ chrono(resultat.timeMs) }} + {{ secondes(resultat.penaltyMs) }})
            · erreurs <b>{{ resultat.errors }}</b> · ordres expirés <b>{{ resultat.expired }}</b> · actions <b>{{ resultat.actions }}</b>
          </p>
        </template>
        <label class="ligne"><input v-model="horsClassement" type="checkbox"> Hors classement : un volontaire complète l'équipe (CL-30, CL-32)</label>
        <label class="ligne"><input v-model="auCalme" type="checkbox"> Jouée au calme (CL-34)</label>
        <div class="ligne"><button type="button" @click="valider">Valider le résultat</button></div>
      </section>
    </div>

    <p v-else class="doux">Connexion au serveur…</p>
  </main>
</template>

<style scoped>
.arbitre { min-height: 100vh; box-sizing: border-box; padding: 24px; font: 600 16px var(--mp-font-mono); }
.arbitre__tete { display: flex; align-items: baseline; gap: 20px; margin-bottom: 20px; }
.arbitre__tete h1 { margin: 0; color: #ffd23f; font: 700 36px var(--mp-font-engrave); }
.arbitre__tete a { margin-left: auto; color: #ffd23f; }
.arbitre__grille { display: grid; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); gap: 16px; }
.arbitre__code { max-width: 520px; }
.arbitre__resultat { grid-column: 1 / -1; }
.carte { padding: 16px 18px; border: 2px solid #2a3150; border-radius: 14px; background: #1b2238; }
.carte p { margin: 6px 0; }
h2 { margin: 0 0 12px; color: #8d97ad; font-size: 15px; text-transform: uppercase; letter-spacing: .06em; }
.gros { font-size: 26px; font-weight: 800; }
.doux { color: #8d97ad; font-size: 14px; }
.oui { color: #7ef0bd; }
.non { color: #ff6b6b; }
.ligne { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin: 8px 0; }
table { width: 100%; border-collapse: collapse; }
td, th { padding: 6px 4px; border-bottom: 1px solid #2a3150; text-align: left; }
th { color: #8d97ad; font-size: 13px; }
input:not([type="checkbox"]) { height: 40px; padding: 0 12px; border: 2px solid #2a3150; border-radius: 10px; background: #070a14; color: #fff; font: inherit; }
input[type="checkbox"] { width: 20px; height: 20px; }
button { height: 40px; padding: 0 14px; border: 2px solid #070a14; border-radius: 10px; background: #ffd23f; color: #121829; font: 800 15px var(--mp-font-mono); cursor: pointer; }
button.danger { background: #ff6b6b; }
button.calme { background: #7aa2ff; }
button:disabled { background: #4a5270; color: #8d97ad; cursor: not-allowed; }
.barre { height: 12px; margin-top: 8px; overflow: hidden; border-radius: 6px; background: #070a14; }
.barre span { display: block; height: 100%; background: #7aa2ff; transition: width .3s; }
</style>
