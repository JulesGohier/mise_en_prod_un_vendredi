// Taille de la fenêtre au lancement et CL-25 (fenêtre réduite en cours de partie) : app/lib/ecran.ts.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { assezGrande, enPleinEcran, messageTaille, voileRetourPleinEcran, type Fenetre } from '../app/lib/ecran.ts'

const MIN = { largeur: 1366, hauteur: 768 }
const portable = { largeur: 1366, hauteur: 768 }
const f = (largeur: number, hauteur: number, ecran = portable, pleinEcranApi = false): Fenetre => ({ largeur, hauteur, ecran, pleinEcranApi })

test('au lancement : 1366 × 768 au minimum, sinon un message et pas de « Prêt »', () => {
  assert.equal(assezGrande(f(1366, 768), MIN), true)
  assert.equal(messageTaille(f(1366, 768), MIN), null)
  assert.equal(assezGrande(f(1366, 683), MIN), false, 'navigateur pas en plein écran sur le portable')
  assert.match(messageTaille(f(1366, 683), MIN) ?? '', /1366 × 683.*au moins 1366 × 768.*plein écran \(F11\)/)
  assert.match(messageTaille(f(1093, 614), MIN) ?? '', /zoom à 100 %/, 'zoom à 125 % : fenêtre plus petite en pixels CSS')
  assert.equal(assezGrande(f(1920, 1080, { largeur: 1920, hauteur: 1080 }), MIN), true, 'au-delà, l\'écran s\'adapte')
})

test('plein écran : API du navigateur, ou fenêtre qui couvre l\'écran (F11, kiosque)', () => {
  assert.equal(enPleinEcran(f(1366, 768)), true)
  assert.equal(enPleinEcran(f(1366, 683)), false)
  assert.equal(enPleinEcran(f(1366, 683, portable, true)), true)
  assert.equal(enPleinEcran(f(1600, 900, { largeur: 1920, hauteur: 1080 })), false)
})

test('CL-25 : en partie, une fenêtre réduite fait apparaître le voile', () => {
  const v = (fenetre: Fenetre, pleinEcranVu = true, enPartie = true) => voileRetourPleinEcran({ enPartie, fenetre, min: MIN, pleinEcranVu })
  assert.equal(v(f(1366, 768)), false, 'plein écran : rien')
  assert.equal(v(f(1366, 683)), true, 'sortie du plein écran sur le portable : trop petite')
  assert.equal(v(f(900, 600)), true, 'fenêtre redimensionnée')
  assert.equal(v(f(1600, 900, { largeur: 1920, hauteur: 1080 })), true, 'grand écran sorti du plein écran')
  assert.equal(v(f(1600, 900, { largeur: 1920, hauteur: 1080 }), false), false, 'jamais été en plein écran mais assez grande : rien')
  assert.equal(v(f(900, 600), true, false), false, 'hors partie (accueil, résultat) : l\'accueil a son propre message')
})
