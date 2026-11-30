/**
 * Catalogue des 38 composants : nom, nom du composant Vue, famille de logique serveur,
 * emprise dans la grille 6×5, présence du voyant, et des variantes de props
 * (utilisées par les tests et la page de démonstration).
 */
import type { Component } from 'vue'
import MpAiguille from './components/mechanisms/MpAiguille.vue'
import MpBadge from './components/mechanisms/MpBadge.vue'
import MpBascule from './components/mechanisms/MpBascule.vue'
import MpCable from './components/mechanisms/MpCable.vue'
import MpCadran from './components/mechanisms/MpCadran.vue'
import MpCase from './components/mechanisms/MpCase.vue'
import MpChampignon from './components/mechanisms/MpChampignon.vue'
import MpCle from './components/mechanisms/MpCle.vue'
import MpCollecteurs from './components/mechanisms/MpCollecteurs.vue'
import MpCompteur from './components/mechanisms/MpCompteur.vue'
import MpCurseur from './components/mechanisms/MpCurseur.vue'
import MpDiodes from './components/mechanisms/MpDiodes.vue'
import MpDip from './components/mechanisms/MpDip.vue'
import MpDisquette from './components/mechanisms/MpDisquette.vue'
import MpDynamo from './components/mechanisms/MpDynamo.vue'
import MpEcran from './components/mechanisms/MpEcran.vue'
import MpFils from './components/mechanisms/MpFils.vue'
import MpJoystick from './components/mechanisms/MpJoystick.vue'
import MpLevierCrans from './components/mechanisms/MpLevierCrans.vue'
import MpMaintien from './components/mechanisms/MpMaintien.vue'
import MpManivelle from './components/mechanisms/MpManivelle.vue'
import MpMatrice from './components/mechanisms/MpMatrice.vue'
import MpMixage from './components/mechanisms/MpMixage.vue'
import MpMolettes from './components/mechanisms/MpMolettes.vue'
import MpPads from './components/mechanisms/MpPads.vue'
import MpPave from './components/mechanisms/MpPave.vue'
import MpPetitEcran from './components/mechanisms/MpPetitEcran.vue'
import MpPompe from './components/mechanisms/MpPompe.vue'
import MpPotar from './components/mechanisms/MpPotar.vue'
import MpPoussoir from './components/mechanisms/MpPoussoir.vue'
import MpRadar from './components/mechanisms/MpRadar.vue'
import MpRelier from './components/mechanisms/MpRelier.vue'
import MpSchema from './components/mechanisms/MpSchema.vue'
import MpSelecteur from './components/mechanisms/MpSelecteur.vue'
import MpSousCapot from './components/mechanisms/MpSousCapot.vue'
import MpTerminal from './components/mechanisms/MpTerminal.vue'
import MpTige from './components/mechanisms/MpTige.vue'
import MpVanne from './components/mechanisms/MpVanne.vue'

/** emprise en prod (grille 6×5) : 1 case, 2 cases l'une au-dessus de l'autre, bloc 2 × 2 */
export type Footprint = '1' | '2v' | '2x2'
export interface CatalogueItem {
  id: number
  name: string
  /** nom du composant Vue */
  tag: string
  component: Component
  /** famille de logique côté serveur */
  logic: string
  footprint: Footprint
  /** false : composant sans voyant de validation (écrans) */
  led?: boolean
  /** exemples de props, du plus simple au plus personnalisé */
  variants?: Record<string, unknown>[]
}

export const catalogue: CatalogueItem[] = [
  { id: 1, name: 'Poussoir', tag: 'MpPoussoir', component: MpPoussoir, logic: 'appui', footprint: '1', variants: [{ color: '#3fd892' }, { color: 'rgb(255 154 77)', disabled: true }] },
  { id: 2, name: 'Gros champignon', tag: 'MpChampignon', component: MpChampignon, logic: 'appui', footprint: '1', variants: [{ color: '#5b8cff', collarColor: '#eef1f6' }] },
  { id: 3, name: 'Bouton sous capot', tag: 'MpSousCapot', component: MpSousCapot, logic: 'appui', footprint: '1', variants: [{ color: '#5b8cff', lidTint: '120,200,255' }] },
  { id: 4, name: 'Bouton à maintenir', tag: 'MpMaintien', component: MpMaintien, logic: 'maintien', footprint: '1', variants: [{ ledCount: 10, duration: 3000, modelValue: 0.5 }] },
  { id: 5, name: 'Pompe à marteler', tag: 'MpPompe', component: MpPompe, logic: 'rafale', footprint: '1', variants: [{ modelValue: 60, segmentColors: ['#5b8cff', '#5b8cff', '#a77bff', '#a77bff'] }] },
  { id: 6, name: 'Interrupteur à tige', tag: 'MpTige', component: MpTige, logic: 'bascule', footprint: '1', variants: [{ modelValue: true }] },
  { id: 7, name: 'Interrupteur à bascule', tag: 'MpBascule', component: MpBascule, logic: 'bascule', footprint: '1', variants: [{ modelValue: true, onLabel: 'ON', offLabel: 'OFF', glowColor: '#7aa2ff' }] },
  { id: 8, name: 'Levier à crans', tag: 'MpLevierCrans', component: MpLevierCrans, logic: 'nombre', footprint: '1', variants: [{ notches: 6, modelValue: 5, handleColor: '#a77bff' }] },
  { id: 9, name: 'Case à cocher', tag: 'MpCase', component: MpCase, logic: 'bascule', footprint: '1', variants: [{ modelValue: true, color: '#5b8cff' }] },
  { id: 10, name: 'Clé à tourner', tag: 'MpCle', component: MpCle, logic: 'bascule', footprint: '1', variants: [{ modelValue: true, color: '#c9d0de' }] },
  { id: 11, name: 'Radar à recentrer', tag: 'MpRadar', component: MpRadar, logic: 'viser', footprint: '1', variants: [{ color: '#7aa2ff', tolerance: 28 }] },
  { id: 12, name: 'Potentiomètre', tag: 'MpPotar', component: MpPotar, logic: 'nombre', footprint: '1', variants: [{ max: 5, modelValue: 3, ledColors: ['#7aa2ff'] }] },
  { id: 13, name: 'Sélecteur cranté', tag: 'MpSelecteur', component: MpSelecteur, logic: 'choix', footprint: '2v', variants: [{ options: ['A', 'B', 'C'], modelValue: 2 }, { options: ['off', 'bas', 'moyen', 'haut', 'turbo', 'max', 'boost'], modelValue: 6, sweep: 240 }] },
  { id: 14, name: 'Manivelle', tag: 'MpManivelle', component: MpManivelle, logic: 'nombre', footprint: '2v', variants: [{ modelValue: 3, unit: 'TRS', handleColor: '#5b8cff' }] },
  { id: 15, name: 'Vanne', tag: 'MpVanne', component: MpVanne, logic: 'nombre', footprint: '2v', variants: [{ modelValue: 4, maxCrans: 6, greenZone: [2, 3], color: '#ff6b6b' }] },
  { id: 16, name: 'Molettes à code', tag: 'MpMolettes', component: MpMolettes, logic: 'séquence', footprint: '2v', variants: [{ wheels: 4, modelValue: '1234' }, { wheels: 2, modelValue: '07' }] },
  { id: 17, name: 'Cadran à l’ancienne', tag: 'MpCadran', component: MpCadran, logic: 'séquence', footprint: '2x2', variants: [{ modelValue: '42' }] },
  { id: 18, name: 'Curseur à écran', tag: 'MpCurseur', component: MpCurseur, logic: 'nombre', footprint: '2v', variants: [{ min: -20, max: 40, unit: '°C', modelValue: 12, color: '#ff9a4d' }] },
  { id: 19, name: 'Compteur + / −', tag: 'MpCompteur', component: MpCompteur, logic: 'nombre', footprint: '1', variants: [{ min: 0, max: 99, modelValue: 42, step: 5 }] },
  { id: 20, name: 'Table de mixage', tag: 'MpMixage', component: MpMixage, logic: 'multi-réglage', footprint: '2v', variants: [{ modelValue: [2, 5, 9, 4], names: ['voix', 'gui', 'bass', 'bat'], colors: ['#ff6b6b', '#ffd23f', '#5b8cff', '#3fd892'] }] },
  { id: 21, name: 'Pavé à code', tag: 'MpPave', component: MpPave, logic: 'séquence', footprint: '2x2', variants: [{ keys: [['A', 'B', 'C', 'D'], ['E', 'F', '0', '1'], ['⌫', '✓']], length: 6, mask: true, modelValue: 'AB' }] },
  { id: 22, name: 'Commande à assembler', tag: 'MpTerminal', component: MpTerminal, logic: 'séquence', footprint: '2x2', variants: [{ words: ['docker', 'compose', 'up', '-d', 'down'], modelValue: ['docker', 'compose'] }] },
  { id: 23, name: 'Aiguille à arrêter', tag: 'MpAiguille', component: MpAiguille, logic: 'timing', footprint: '1', variants: [{ zone: 10, period: 1200, zoneColor: '#7aa2ff' }] },
  { id: 24, name: 'Micro-interrupteurs', tag: 'MpDip', component: MpDip, logic: 'nombre', footprint: '2v', variants: [{ modelValue: [true, false, true, true], color: '#a77bff' }, { count: 12, showValue: false }] },
  { id: 25, name: 'Diodes', tag: 'MpDiodes', component: MpDiodes, logic: 'choix', footprint: '1', variants: [{ modelValue: [1, 2, 3, 0, 1, 2], columns: 3, labels: ['A', 'B', 'C', 'D', 'E', 'F'] }] },
  { id: 26, name: 'Pads à symboles', tag: 'MpPads', component: MpPads, logic: 'séquence', footprint: '2v', variants: [{ pads: [{ shape: 'A', color: '#ff6b6b' }, { shape: 'B', color: '#5b8cff' }, { shape: 'C', color: '#3fd892' }, { shape: 'D', color: '#ffd23f' }, { shape: 'star', color: '#a77bff' }, { shape: 'circle', color: '#3fe0c5' }], maxLength: 4, modelValue: [0, 1] }] },
  { id: 27, name: 'Matrice lumineuse', tag: 'MpMatrice', component: MpMatrice, logic: 'multi-réglage', footprint: '2v', variants: [{ rows: 2, cols: 4, modelValue: [true, false, false, true, false, true, true, false], color: '#7aa2ff' }, { modelValue: [true, false, false, false, true, false, false, false, true], cellColors: ['#ff6b6b', null, null, null, '#3fd892', null, null, null, '#5b8cff'] }] },
  { id: 28, name: 'Câble à brancher', tag: 'MpCable', component: MpCable, logic: 'choix', footprint: '2v', variants: [{ ports: [{ label: 'HDMI' }, { label: 'USB' }], cableColor: 'rgb(220 40 90)', modelValue: 1 }] },
  { id: 29, name: 'Fils à couper', tag: 'MpFils', component: MpFils, logic: 'choix', footprint: '2v', variants: [{ wires: [{ color: 'rgb(255 0 120)', name: 'rose' }, { color: '#121829', name: 'noir' }, { color: '#ff9a4d', name: 'orange' }], modelValue: [false, true, false] }] },
  { id: 30, name: 'Disquette', tag: 'MpDisquette', component: MpDisquette, logic: 'choix', footprint: '2v', variants: [{ disks: [{ label: 'prod', color: '#ff6b6b' }, { label: 'dev', color: '#3fd892' }], modelValue: 1 }] },
  { id: 31, name: 'Joystick', tag: 'MpJoystick', component: MpJoystick, logic: 'choix', footprint: '1', variants: [{ directions: ['left', 'right'], color: '#3fd892' }] },
  { id: 32, name: 'Schéma à tracer', tag: 'MpSchema', component: MpSchema, logic: 'séquence', footprint: '1', variants: [{ rows: 4, cols: 4, modelValue: [0, 1, 2, 6, 10] }] },
  { id: 33, name: 'Lecteur de badge', tag: 'MpBadge', component: MpBadge, logic: 'vitesse', footprint: '2v', variants: [{ badges: [{ name: 'ADMIN', color: '#ff6b6b' }, { name: 'DEV', color: '#5b8cff' }], message: 'Badge accepté' }] },
  { id: 34, name: 'Câbles à relier', tag: 'MpRelier', component: MpRelier, logic: 'relier', footprint: '2v', variants: [{ colors: ['#ff6b6b', '#5b8cff', '#3fd892'], rightOrder: [1, 2, 0], modelValue: [-1, 2, -1] }] },
  { id: 35, name: 'Collecteurs de 1 à 10', tag: 'MpCollecteurs', component: MpCollecteurs, logic: 'séquence', footprint: '2v', variants: [{ count: 6, order: [3, 1, 6, 2, 5, 4], perRow: 3, modelValue: 3 }] },
  { id: 36, name: 'Dynamo', tag: 'MpDynamo', component: MpDynamo, logic: 'vitesse', footprint: '2v', variants: [{ modelValue: 5, greenZone: [6, 8], lampColor: '#7aa2ff' }] },
  { id: 37, name: 'Écran d’incident', tag: 'MpEcran', component: MpEcran, logic: 'affichage', footprint: '2x2', led: false, variants: [{ title: '⚠ ALERTE SÉCURITÉ', message: 'Mot de passe admin publié sur Git', hint: 'change la clé root, vite', tone: 'alert' }, { title: '✓ TOUT VA BIEN', message: 'Aucune erreur en cours', hint: 'continue tes ordres', tone: 'ok' }] },
  { id: 38, name: 'Petit écran', tag: 'MpPetitEcran', component: MpPetitEcran, logic: 'affichage', footprint: '1', led: false, variants: [{ message: 'CPU À 99 %', hint: 'monte le ventilo', tone: 'alert' }] },
]
