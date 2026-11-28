<script setup lang="ts">
/**
 * /bac-a-sable : chaque composant à sa vraie taille, sans serveur (lot L5).
 *
 * Même mise en page que l'écran joueur (bandeau 56 px, zone de l'ordre 128 px, panneau),
 * avec le vrai composant panneau. Tous les composants du catalogue sont rangés en planches
 * pleines, pour chaque grille des étapes, avec des libellés de 22 caractères. La valeur devient
 * simplement celle que le composant envoie ; chaque action allume le voyant 3 s et le halo.
 *
 * La zone de l'ordre affiche une mesure : taille de la fenêtre et d'une case, défilement,
 * libellés tronqués. La même mesure est posée en JSON sur `data-mesure` (tests navigateur).
 *
 * Adresse : /bac-a-sable?grille=prod&planche=2&libelles=courts
 */
import { catalogue } from 'mise-en-prod-ui'
import type { ModuleEnJeu } from '~/lib/etat'
import { LIBELLES_LONGS } from '~/lib/libelles'
import { planches } from '~/lib/planches'
import { reglages } from '~/lib/reglages'
import Panneau from '~/components/joueur/Panneau.vue'

useHead({ title: 'Bac à sable · Mise en prod un vendredi' })
const { ecran } = useAppConfig()
const route = useRoute()
const router = useRouter()

// une grille par taille (la démo et le cahier des charges sont toutes deux en 4 × 3)
const grilles = reglages.grilles
  .filter((g, i, t) => t.findIndex((x) => x.cols === g.cols && x.rows === g.rows) === i)
  .map((g) => ({ ...g, nom: reglages.grilles.filter((x) => x.cols === g.cols && x.rows === g.rows).map((x) => x.nom).join(', ') }))
const grille = computed(() => {
  const demandee = reglages.grilles.find((g) => g.id === route.query.grille)
  return grilles.find((g) => demandee && g.cols === demandee.cols && g.rows === demandee.rows) ?? grilles[grilles.length - 1]
})
const lesPlanches = computed(() => planches(catalogue.map((it) => ({ tag: it.tag, emprise: grille.value.uneCase ? '1' as const : it.footprint })), grille.value.cols, grille.value.rows))
const numero = computed(() => Math.min(lesPlanches.value.length, Math.max(1, Number(route.query.planche) || 1)))
const longs = computed(() => route.query.libelles !== 'courts')

const nomDe = new Map(catalogue.map((it) => [it.tag, it.name]))
const modules = ref<ModuleEnJeu[]>([])
watch([lesPlanches, numero, longs], () => {
  modules.value = (lesPlanches.value[numero.value - 1] ?? []).map((p, i) => ({
    id: `s-${String(i + 1).padStart(2, '0')}`,
    component: p.tag,
    label: longs.value ? LIBELLES_LONGS[i % LIBELLES_LONGS.length] : nomDe.get(p.tag) ?? p.tag,
    col: p.col, row: p.row, props: {}, value: null, status: null, flash: 0,
  }))
}, { immediate: true })

const aller = (q: Record<string, string | number>) => router.replace({ query: { ...route.query, ...q } })

// sans serveur : la valeur est celle que le composant envoie, et chaque geste fini allume le voyant
const derniere = ref('')
const minuteries = new Map<string, ReturnType<typeof setTimeout>>()
function action(id: string, payload: Record<string, unknown>) {
  const m = modules.value.find((x) => x.id === id)
  if (!m) return
  derniere.value = `${m.component} · ${JSON.stringify(payload)}`
  m.status = 'ok'
  m.flash++
  clearTimeout(minuteries.get(id))
  minuteries.set(id, setTimeout(() => { m.status = null }, 3000))
}
function valeur(id: string, v: unknown) {
  const m = modules.value.find((x) => x.id === id)
  if (m) m.value = v
}
onBeforeUnmount(() => minuteries.forEach(clearTimeout))

// mesure de la mise en page
interface Mesure { fenetre: string; case: string; defilement: boolean; horsCadre: number; tronques: number; policeMin: number }
const mesure = ref<Mesure | null>(null)
const racine = ref<HTMLElement | null>(null)
function mesurer() {
  const r = racine.value
  if (!r) return
  const plaques = [...r.querySelectorAll<HTMLElement>('.plaque')]
  const simple = plaques.find((p) => grille.value.uneCase || catalogue.find((c) => c.tag === p.dataset.composant)?.footprint === '1')
  const b = simple?.getBoundingClientRect()
  const gravures = [...r.querySelectorAll<HTMLElement>('.mp-engraving')]
  const de = document.documentElement
  mesure.value = {
    fenetre: `${window.innerWidth} × ${window.innerHeight}`,
    case: b ? `${Math.round(b.width)} × ${Math.round(b.height)}` : '—',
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
      <div class="bac__choix" role="group" aria-label="Grille">
        <button v-for="g in grilles" :key="g.id" type="button" :title="g.nom" :class="{ on: g.id === grille.id }" @click="aller({ grille: g.id, planche: 1 })">{{ g.cols }}×{{ g.rows }}</button>
      </div>
      <div class="bac__choix" role="group" aria-label="Planche">
        <button v-for="n in lesPlanches.length" :key="n" type="button" :class="{ on: n === numero }" @click="aller({ planche: n })">planche {{ n }}</button>
      </div>
      <button type="button" class="bac__bascule" @click="aller({ libelles: longs ? 'courts' : 'longs' })">{{ longs ? 'libellés de 22 car.' : 'noms des composants' }}</button>
    </header>

    <section class="bac__infos">
      <p><b>{{ grille.nom }}</b> · grille {{ grille.cols }} × {{ grille.rows }} · planche {{ numero }}/{{ lesPlanches.length }} · {{ modules.length }} plaques</p>
      <p v-if="mesure">
        fenêtre {{ mesure.fenetre }} · case {{ mesure.case }} ·
        <span :class="{ ko: mesure.defilement }">défilement : {{ mesure.defilement ? 'oui' : 'non' }}</span> ·
        <span :class="{ ko: mesure.horsCadre }">hors cadre : {{ mesure.horsCadre }}</span> ·
        <span :class="{ ko: mesure.tronques }">libellés tronqués : {{ mesure.tronques }}</span> ·
        gravure ≥ {{ mesure.policeMin.toFixed(1) }} px
      </p>
      <p class="bac__derniere">{{ derniere || 'Manipule un composant : son action s’affiche ici.' }}</p>
    </section>

    <main class="ecran-joueur__panneau">
      <Panneau :cols="grille.cols" :rows="grille.rows" :modules="modules" :une-case="grille.uneCase" @action="action" @valeur="valeur" />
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
