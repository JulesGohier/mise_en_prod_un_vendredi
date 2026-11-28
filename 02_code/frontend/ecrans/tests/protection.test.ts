// CL-27 : ni menu du clic droit, ni sélection de texte, ni glisser sur l'écran joueur (app/lib/protection.ts).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { EVENEMENTS_BLOQUES, proteger } from '../app/lib/protection.ts'

const evenement = (type: string, cible?: { tagName: string }) => {
  const ev = new Event(type, { cancelable: true })
  if (cible) Object.defineProperty(ev, 'target', { value: cible })
  return ev
}

test('menu du clic droit, début de sélection et glisser sont annulés', () => {
  const page = new EventTarget()
  const retirer = proteger(page)
  for (const t of ['contextmenu', 'selectstart', 'dragstart']) {
    const ev = evenement(t)
    page.dispatchEvent(ev)
    assert.equal(ev.defaultPrevented, true, t)
  }
  retirer()
  const ev = evenement('contextmenu')
  page.dispatchEvent(ev)
  assert.equal(ev.defaultPrevented, false, 'protection retirée')
})

test('le champ du prénom garde sa sélection, pas son menu', () => {
  const page = new EventTarget()
  proteger(page)
  const sel = evenement('selectstart', { tagName: 'INPUT' })
  ;(page as EventTarget).dispatchEvent(sel)
  assert.equal(sel.defaultPrevented, false)
  const menu = evenement('contextmenu', { tagName: 'INPUT' })
  page.dispatchEvent(menu)
  assert.equal(menu.defaultPrevented, true)
})

test('les clics et les touches ne sont pas touchés (les mécanismes en ont besoin)', () => {
  assert.deepEqual([...EVENEMENTS_BLOQUES].sort(), ['contextmenu', 'dragstart', 'selectstart'])
  const page = new EventTarget()
  proteger(page)
  for (const t of ['click', 'pointerdown', 'keydown']) {
    const ev = evenement(t)
    page.dispatchEvent(ev)
    assert.equal(ev.defaultPrevented, false, t)
  }
})

test('l\'écran joueur pose la protection sur la page et coupe la sélection en CSS', () => {
  const vue = readFileSync(new URL('../app/components/joueur/EcranJoueur.vue', import.meta.url), 'utf8')
  assert.match(vue, /proteger\(document\)/)
  const css = readFileSync(new URL('../app/assets/ecrans.css', import.meta.url), 'utf8')
  assert.match(css, /\.ecran-joueur \{[^}]*user-select: none/)
})
