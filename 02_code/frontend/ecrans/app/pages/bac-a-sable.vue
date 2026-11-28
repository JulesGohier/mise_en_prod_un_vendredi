<script setup lang="ts">
/**
 * /bac-a-sable : chaque composant à sa vraie taille, sans serveur (lot L5).
 *
 * Même mise en page que l'écran joueur (bandeau 56 px, zone de l'ordre 128 px, panneau), avec
 * le vrai composant panneau et la grille fixe du jeu (6 × 5, REGLES.md § 3) : chaque module sur
 * 1 case, les cases libres en plaques vides. Pour chaque étape, autant de composants que de
 * commandes par joueur (12 en démo… 24 en prod), placés au hasard ; « 30 » remplit la grille.
 * Les planches font défiler les 38 composants, avec des libellés de 22 caractères. La valeur
 * devient simplement celle que le composant envoie ; chaque action allume le voyant (jusqu'au
 * changement de planche, comme en jeu jusqu'au panneau suivant) et le halo de 2 s.
 *
 * La zone de l'ordre affiche une mesure : taille de la fenêtre et d'une case, défilement,
 * libellés tronqués. La même mesure est posée en JSON sur `data-mesure` (tests navigateur).
 *
 * Adresse : /bac-a-sable?etape=prod&planche=2&libelles=courts (etape=tout : grille pleine)
 */
import { catalogue } from 'mise-en-prod-ui'
import type { ModuleEnJeu } from '~/lib/etat'
import { ranger } from '~/lib/grille'
import { LIBELLES_LONGS } from '~/lib/libelles'
import { reglages } from '~/lib/reglages'
import Panneau from '~/components/joueur/Panneau.vue'

useHead({ title: 'Bac à sable · Mise en prod un vendredi' })
const { ecran } = useAppConfig()
const route = useRoute()
const router = useRouter()

const grille = reglages.grille
const choix = [...reglages.etapes, { id: 'tout', nom: 'Grille pleine', commandes: grille.cols * grille.rows }]
const etape = computed(() => choix.find((e) => e.id === route.query.etape) ?? reglages.etapes[reglages.etapes.length - 1])
const nbPlanches = computed(() => Math.ceil(catalogue.length / etape.value.commandes))
const numero = computed(() => Math.min(nbPlanches.value, Math.max(1, Number(route.query.planche) || 1)))
const longs = computed(() => route.query.libelles !== 'courts')

/** hasard reproductible : la même planche retombe aux mêmes places */
const hasard = (graine: number) => () => { graine = (graine * 16807) % 2147483647; return (graine - 1) / 2147483646 }

const nomDe = new Map(catalogue.map((it) => [it.tag, it.name]))
const modules = ref<ModuleEnJeu[]>([])
watch([etape, numero, longs], () => {
  const n = etape.value.commandes
  const tags = catalogue.slice((numero.value - 1) * n, numero.value * n).map((it) => it.tag)
  const places = ranger(tags.map(() => '1' as const), grille.cols, grille.rows, hasard(1 + numero.value * 31 + n))
  modules.value = tags.map((tag, i) => ({
    id: `s-${String(i + 1).padStart(2, '0')}`,
    component: tag,
    label: longs.value ? LIBELLES_LONGS[i % LIBELLES_LONGS.length] : nomDe.get(tag) ?? tag,
    col: places[i]?.col ?? 1, row: places[i]?.row ?? 1, props: {}, value: null, status: null, flash: 0,
  }))
}, { immediate: true })

const aller = (q: Record<string, string | number>) => router.replace({ query: { ...route.query, ...q } })

// sans serveur : la valeur est celle que le composant envoie, et chaque geste fini allume le voyant
const derniere = ref('')
function action(id: string, payload: Record<string, unknown>) {
  const m = modules.value.find((x) => x.id === id)
  if (!m) return
  derniere.value = `${m.component} · ${JSON.stringify(payload)}`
  m.status = 'ok'
  m.flash++
}
function valeur(id: string, v: unknown) {
  const m = modules.value.find((x) => x.id === id)
  if (m) m.value = v
}

// mesure de la mise en page
interface Mesure { fenetre: string; case: string; taillesDeCase: number; vides: number; defilement: boolean; horsCadre: number; tronques: number; policeMin: number }
const mesure = ref<Mesure | null>(null)
const racine = ref<HTMLElement | null>(null)
function mesurer() {
  const r = racine.value
  if (!r) return
  const plaques = [...r.querySelectorAll<HTMLElement>('.plaque')]
  const tailles = new Set(plaques.map((p) => { const q = p.getBoundingClientRect(); return `${Math.round(q.width)}×${Math.round(q.height)}` }))
  const b = plaques[0]?.getBoundingClientRect()
  const gravures = [...r.querySelectorAll<HTMLElement>('.mp-engraving')]
  const de = document.documentElement
  mesure.value = {
    fenetre: `${window.innerWidth} × ${window.innerHeight}`,
    case: b ? `${Math.round(b.width)} × ${Math.round(b.height)}` : '—',
    taillesDeCase: tailles.size,
    vides: r.querySelectorAll('.plaque--vide').length,
    defilement: de.scrollHeight > window.innerHeight || de.scrollWidth > window.innerWidth,
    horsCadre: plaques.filter((p) => { const q = p.getBoundingClientRect(); return q.right > window.innerWidth + 0.5 || q.bottom > window.innerHeight + 0.5 || q.width < 1 || q.height < 1 }).length,
    tronques: gravures.filter((g) => g.scrollWidth > g.clientWidth + 1).length,
    policeMin: Math.min(...gravures.map((g) => parseFloat(getComputedStyle(g).fontSize))),
  }
}
let observateur: ResizeObserver | null = null
onMounted(() => {
  observateur = new ResizeObserver(() => mesurer())
  if (racine.value) observateur.observe(racine.value)
  document.fonts?.ready.then(mesurer)
})
watch(modules, () => nextTick(() => requestAnimationFrame(mesurer)), { flush: 'post' })
onBeforeUnmount(() => observateur?.disconnect())
</script>

<template>
  <div ref="racine" class="bac ecran-joueur" :style="{ '--bandeau': `${ecran.bandeau}px`, '--ordre': `${ecran.ordre}px` }" :data-mesure="mesure ? JSON.stringify(mesure) : ''">
    <header class="bac__bandeau">
      <strong class="bac__titre">Bac à sable</strong>
      <div class="bac__choix" role="group" aria-label="Étape">
        <button v-for="e in choix" :key="e.id" type="button" :title="e.nom" :class="{ on: e.id === etape.id }" @click="aller({ etape: e.id, planche: 1 })">{{ e.id === 'tout' ? '30' : `${e.nom.split(' ')[0]} ${e.commandes}` }}</button>
      </div>
      <div class="bac__choix" role="group" aria-label="Planche">
        <button v-for="n in nbPlanches" :key="n" type="button" :class="{ on: n === numero }" @click="aller({ planche: n })">{{ n }}</button>
      </div>
      <button type="button" class="bac__bascule" @click="aller({ libelles: longs ? 'courts' : 'longs' })">{{ longs ? 'libellés de 22 car.' : 'noms des composants' }}</button>
    </header>

    <section class="bac__infos">
      <p><b>{{ etape.nom }}</b> · grille {{ grille.cols }} × {{ grille.rows }} · planche {{ numero }}/{{ nbPlanches }} · {{ modules.length }} composants, {{ mesure?.vides ?? '…' }} plaques vides</p>
      <p v-if="mesure">
        fenêtre {{ mesure.fenetre }} · case {{ mesure.case }}<span :class="{ ko: mesure.taillesDeCase > 1 }"> ({{ mesure.taillesDeCase === 1 ? 'toutes pareilles' : `${mesure.taillesDeCase} tailles` }})</span> ·
        <span :class="{ ko: mesure.defilement }">défilement : {{ mesure.defilement ? 'oui' : 'non' }}</span> ·
        <span :class="{ ko: mesure.horsCadre }">hors cadre : {{ mesure.horsCadre }}</span> ·
        <span :class="{ ko: mesure.tronques }">libellés tronqués : {{ mesure.tronques }}</span> ·
        gravure ≥ {{ mesure.policeMin.toFixed(1) }} px
      </p>
      <p class="bac__derniere">{{ derniere || 'Manipule un composant : son action s’affiche ici.' }}</p>
    </section>

    <main class="ecran-joueur__panneau">
      <Panneau :cols="grille.cols" :rows="grille.rows" :modules="modules" @action="action" @valeur="valeur" />
    </main>
  </div>
</template>

<style>
.bac__bandeau { display: flex; align-items: center; gap: 18px; padding: 0 18px; background: linear-gradient(#1b2238, #141a2c); border-bottom: 2px solid #070a14; overflow: hidden; }
.bac__titre { font: 700 24px var(--mp-font-engrave); color: #ffd23f; white-space: nowrap; }
.bac__choix { display: flex; gap: 6px; }
.bac button { height: 32px; padding: 0 10px; border: 2px solid #070a14; border-radius: 9px; background: #1b2238; color: #dfe4ee; font: 800 13px var(--mp-font-mono); cursor: pointer; white-space: nowrap; }
.bac button.on { background: #ffd23f; color: #121829; }
.bac__bascule { margin-left: auto; }
.bac__infos { display: flex; flex-direction: column; justify-content: center; gap: 6px; padding: 0 22px; background: var(--mp-screen); border-bottom: 2px solid #070a14; font: 600 15px var(--mp-font-mono); color: #c3cad8; overflow: hidden; }
.bac__infos p { margin: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bac__infos b { color: #fff; }
.bac__infos .ko { color: #ff6b6b; font-weight: 800; }
.bac__derniere { color: var(--mp-screen-text); }
</style>
