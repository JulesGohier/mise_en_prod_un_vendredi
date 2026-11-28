// Le faux serveur reste fidèle à la bibliothèque et aux règles d'affichage.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FAUX, LOGIQUES, type But } from '../faux-serveur/composants.ts'
import { FaussePartie } from '../faux-serveur/partie.ts'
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

test('panneaux factices : la composition de etapes.json (emprise et logique), lancement sur 02, grille pleine', () => {
  const emprises = empriseCatalogue()
  const partie = new FaussePartie({ config: CONFIG, graine: 9, journal: () => {} })
  try {
    for (const [i, e] of CONFIG.stages.entries()) {
      partie.etape = i
      const modules = partie['panneau'](e, true, new Set())
      const compte: Record<string, Record<string, number>> = {}
      for (const m of modules) {
        const em = e.singleCell ? '1' : emprises.get(m.tag)!
        compte[em] ??= {}
        compte[em][LOGIQUES[m.tag]] = (compte[em][LOGIQUES[m.tag]] ?? 0) + 1
      }
      const attendu = Object.fromEntries(Object.entries(e.composition).filter(([, v]) => Object.keys(v).length))
      if (!e.singleCell) assert.deepEqual(compte, attendu, e.id)
      else assert.equal(modules.length, e.cols * e.rows, e.id)
      const lancement = modules.filter((m) => m.role === 'lancement')
      assert.equal(lancement.length, 1, `${e.id} : un bouton de lancement`)
      assert.equal(lancement[0].tag, 'MpChampignon')
      assert.equal(lancement[0].props.color, 'var(--mp-launch)')
      const vus = modules.map((m) => ({ id: m.id, component: m.tag, col: m.col, row: m.row }))
      assert.deepEqual(placer(vus, e.cols, e.rows, (c) => emprises.get(c), e.singleCell).erreurs, [], e.id)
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
