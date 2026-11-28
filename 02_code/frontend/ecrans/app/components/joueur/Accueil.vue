<script setup lang="ts">
/**
 * Accueil d'un poste (REGLES.md § 2 « Déroulé à un poste ») : le joueur entre son prénom et
 * clique sur « Prêt ». Si la fenêtre est trop petite (REGLES.md § 3), l'accueil le dit et
 * « Prêt » reste grisé. Un clic sur « Prêt » demande aussi le plein écran au navigateur.
 */
import type { Seat } from '~/types/contrat'
import type { EtatConnexion } from '~/lib/connexion'

const props = defineProps<{ seat: Seat; name: string | null; connexion: EtatConnexion; messageTaille: string | null }>()
const emit = defineEmits<{ pret: [name: string] }>()

/** longueur maximale du prénom affiché dans le bandeau */
const MAX_PRENOM = 20
const prenom = ref('')
const envoye = ref(false)
const valide = computed(() => prenom.value.trim().length > 0)
const possible = computed(() => valide.value && !props.messageTaille && props.connexion === 'ouverte' && !envoye.value)
watch(() => props.name, () => { envoye.value = false })

function pret() {
  if (!possible.value) return
  envoye.value = true
  emit('pret', prenom.value.trim().slice(0, MAX_PRENOM))
}
</script>

<template>
  <section class="accueil">
    <h1 class="accueil__titre">Mise en prod un vendredi</h1>
    <p class="accueil__place">Place <strong>{{ seat }}</strong></p>

    <p v-if="messageTaille" class="accueil__alerte" role="alert">{{ messageTaille }}</p>

    <template v-if="connexion !== 'ouverte'">
      <p class="accueil__attente">Connexion au serveur du jeu…</p>
    </template>

    <template v-else-if="name">
      <p class="accueil__pret">C'est noté, <strong>{{ name }}</strong> !</p>
      <p class="accueil__attente">En attente de tes coéquipiers et de l'arbitre.</p>
    </template>

    <form v-else class="accueil__formulaire" @submit.prevent="pret">
      <label class="accueil__etiquette" for="prenom">Ton prénom</label>
      <input id="prenom" v-model="prenom" class="accueil__champ" type="text" autocomplete="off" :maxlength="MAX_PRENOM" autofocus>
      <button class="accueil__bouton" type="submit" :disabled="!possible">Prêt</button>
    </form>

    <p class="accueil__regle">Personne ne regarde l'écran d'un autre. On a le droit de tout dire.</p>
  </section>
</template>

<style>
.accueil {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 18px;
  padding: 24px;
  color: #eef1f6;
  font-family: var(--mp-font-mono);
  text-align: center;
}
.accueil__titre { margin: 0; font-family: var(--mp-font-engrave); font-size: 56px; color: #ffd23f; }
.accueil__place { margin: 0; font-size: 22px; }
.accueil__place strong { font-size: 30px; }
.accueil__alerte { max-width: 760px; margin: 0; padding: 14px 20px; border: 2px solid #ff6b6b; border-radius: 12px; font-size: 18px; color: #ffd0d0; background: rgba(255, 107, 107, .12); }
.accueil__attente { margin: 0; font-size: 20px; color: #c3cad8; }
.accueil__pret { margin: 0; font-size: 28px; }
.accueil__formulaire { display: flex; align-items: center; gap: 14px; }
.accueil__etiquette { font-size: 20px; }
.accueil__champ {
  width: 320px;
  height: 52px;
  padding: 0 16px;
  border: 2px solid #2a3150;
  border-radius: 12px;
  background: #070a14;
  color: #fff;
  font: 700 22px var(--mp-font-mono);
  user-select: text;
}
.accueil__champ:focus { outline: 3px solid #7aa2ff; }
.accueil__bouton {
  height: 52px;
  padding: 0 34px;
  border: 2px solid #070a14;
  border-radius: 12px;
  background: #ffd23f;
  color: #121829;
  font: 800 22px var(--mp-font-mono);
  cursor: pointer;
}
.accueil__bouton:disabled { background: #4a5270; color: #8d97ad; cursor: not-allowed; }
.accueil__regle { margin: 12px 0 0; font-size: 16px; color: #8d97ad; }
</style>
