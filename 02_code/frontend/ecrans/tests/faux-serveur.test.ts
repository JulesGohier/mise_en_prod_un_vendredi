// Le faux serveur reste fidèle à la bibliothèque et aux règles d'affichage.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FAUX, LOGIQUES, type But } from '../faux-serveur/composants.ts'
import { FaussePartie } from '../faux-serveur/partie.ts'
import { GESTES, repartirGestes } from '../faux-serveur/gestes.ts'
import { placer } from '../app/lib/grille.ts'
import { LANCEMENTS, LEURRES, RESERVES } from '../faux-serveur/libelles.ts'
import { LONGUEUR_MAX_LIBELLE } from '../app/lib/libelles.ts'
import { CONFIG, empriseCatalogue, logiqueCatalogue } from './outils.ts'

test('chaque composant factice existe dans le catalogue, avec la même emprise', () => {
  const cat = empriseCatalogue()
  for (const f of FAUX) assert.equal(f.emprise, cat.get(f.tag), f.tag)
  assert.equal(new Set(FAUX.map((f) => f.tag)).size, 38, 'les 38 composants')
})

test('logique de chaque composant : la même que dans le catalogue', () => {
  assert.deepEqual(new Map(Object.entries(LOGIQUES)), logiqueCatalogue())
})

test('panneaux factices : les gestes de etapes.json, au plus gestureMax fois chacun, sur la grille fixe de 5 × 4, lancement en plus sur 02', () => {
  const emprises = empriseCatalogue()
  const partie = new FaussePartie({ config: CONFIG, graine: 9, journal: () => {} })
  let graine = 7
  const r = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647 }
  try {
    for (const [i, e] of CONFIG.stages.entries()) {
      partie.etape = i
      let gestes = null
      for (let essai = 0; !gestes && essai < 100; essai++) gestes = repartirGestes(e.composition, e.gestureMax, r)
      assert.ok(gestes, `${e.id} : répartition des gestes`)
      const equipe: Record<string, number> = {}
      const taille = Object.values(e.composition).reduce((a, b) => a + b, 0) / 3
      for (const seat of ['A', 'B', 'C'] as const) {
        const modules = partie['panneau'](e, gestes[seat], seat === 'B', false, new Set())
        assert.equal(modules.length, taille + (seat === 'B' ? 1 : 0), `${e.id}, ${seat} : autant de commandes sur chaque panneau, le lancement en plus`)
        const compte: Record<string, number> = {}
        for (const m of modules.filter((x) => x.role !== 'lancement')) { // le lancement est hors variété (30 nov. 2026, soir)
          const g = GESTES[m.tag]
          compte[g] = (compte[g] ?? 0) + 1
          equipe[g] = (equipe[g] ?? 0) + 1
        }
        for (const [g, n] of Object.entries(compte)) assert.ok(n <= e.gestureMax, `${e.id}, ${seat} : ${n} fois ${g}`)
        const lancement = modules.filter((m) => m.role === 'lancement')
        assert.equal(lancement.length, seat === 'B' ? 1 : 0, `${e.id}, ${seat} : bouton de lancement chez le porteur`)
        if (seat === 'B') {
          assert.equal(lancement[0].tag, 'MpChampignon')
          assert.equal(lancement[0].props.color, 'var(--mp-launch)')
        }
        const vus = modules.map((m) => ({ id: m.id, component: m.tag, col: m.col, row: m.row }))
        assert.deepEqual(partie.grille, { cols: 5, rows: 4 })
        assert.deepEqual(placer(vus, 5, 4, (c) => emprises.get(c), true).erreurs, [], e.id)
      }
      assert.deepEqual(equipe, e.composition, `${e.id} : la composition de l'équipe`)
    }
  } finally { partie.arreter() }
})

test('libellés factices : 22 caractères au plus (REGLES.md § 3)', () => {
  const tous = [...Object.values(RESERVES).flat().map((c) => c.label), ...LANCEMENTS, ...LEURRES]
  for (const l of tous) assert.ok(l.length <= LONGUEUR_MAX_LIBELLE, `${l} (${l.length})`)
})

test('chaque réserve citée par un composant existe', () => {
  for (const f of FAUX) assert.ok(RESERVES[f.reserve]?.length, `${f.tag} : réserve ${f.reserve}`)
})

test('un but d\'ordre diffère toujours de la valeur du moment', () => {
  let graine = 1
  const r = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647 }
  for (const f of FAUX) {
    if (!f.but) continue
    for (let i = 0; i < 50; i++) {
      const props = f.props?.(r) ?? {}
      const v = f.depart(props, r)
      const b: But = f.but(props, v, r)
      if (b.etat) assert.equal(b.etat(v), false, `${f.tag} : but déjà atteint`)
      assert.equal(b.atteint(b.geste, f.appliquer ? f.appliquer(props, v, b.geste) : v), true, `${f.tag} : le geste du robot atteint le but`)
      assert.match(b.phrase({ article: 'le ', label: 'pare-feu' }), /pare-feu/)
    }
  }
})

test('tirer un but ne boucle jamais, même avec un hasard constant', () => {
  for (const r of [() => 0, () => 0.999999]) {
    for (const f of FAUX) {
      if (!f.but) continue
      const props = f.props?.(r) ?? {}
      const v = f.depart(props, r)
      const b: But = f.but(props, v, r)
      if (b.etat) assert.equal(b.etat(v), false, f.tag)
    }
  }
})

test('mode clavier : les composants marqués ont des touches pour chaque but', () => {
  const clavier = FAUX.filter((f) => f.clavier)
  assert.deepEqual(clavier.map((f) => f.tag).sort(), ['MpBascule', 'MpCase', 'MpChampignon', 'MpCle', 'MpPoussoir', 'MpTige'])
  for (const f of clavier) assert.ok(f.but!(f.props?.(Math.random) ?? {}, f.depart(f.props?.(Math.random) ?? {}, Math.random), Math.random).touches?.length, f.tag)
})
