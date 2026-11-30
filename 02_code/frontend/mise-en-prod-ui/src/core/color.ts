/**
 * Couleurs passées en props.
 *
 * Toute couleur CSS est acceptée : '#ffd23f', 'rgb(255 210 63)', 'hsl(…)', un nom, ou un jeton 'var(--ma-couleur)'.
 * Les teintes claires et sombres sont calculées par le navigateur avec color-mix(), sans JavaScript :
 * on peut donc changer une couleur à chaud et toutes les ombres suivent.
 * On peut aussi donner une palette complète pour un rendu sur mesure.
 */
export interface Palette { light: string; base: string; mid: string; dark: string; deep: string }
export type ColorInput = string | Palette

const mix = (c: string, pct: number, toward: 'white' | 'black') => `color-mix(in srgb, ${c} ${pct}%, ${toward})`

/** palette complète à partir d'une couleur (ou palette déjà fournie) */
export function palette(c: ColorInput): Palette {
  if (typeof c !== 'string') return c
  return { light: mix(c, 38, 'white'), base: c, mid: mix(c, 86, 'black'), dark: mix(c, 70, 'black'), deep: mix(c, 34, 'black') }
}
/** version claire d'une couleur (reflet, pad allumé…) */
export const lighten = (c: string, pct = 45): string => mix(c, pct, 'white')
export const darken = (c: string, pct = 60): string => mix(c, pct, 'black')

/** teintes de départ des pièces (mêmes valeurs que la maquette) */
export const PALETTES: Record<string, Palette> = {
  bleu: { light: '#b9d0ff', base: '#5b8cff', mid: '#3f72f2', dark: '#2457d6', deep: '#12286a' },
  jaune: { light: '#fff4b8', base: '#ffd23f', mid: '#f7bd12', dark: '#d99a00', deep: '#6e4a00' },
  vert: { light: '#c4f7df', base: '#3fd892', mid: '#1fbf78', dark: '#0f9a60', deep: '#064f31' },
  violet: { light: '#e2d0ff', base: '#a77bff', mid: '#8b4fe0', dark: '#6d2fd0', deep: '#34156e' },
  orange: { light: '#ffd7b8', base: '#ff9a4d', mid: '#f57a1f', dark: '#cc5a08', deep: '#5e2600' },
  turquoise: { light: '#c8fff4', base: '#3fe0c5', mid: '#1fc4a8', dark: '#0d9680', deep: '#03463c' },
  blanc: { light: '#ffffff', base: '#eef1f6', mid: '#d5dbe6', dark: '#aab3c6', deep: '#4a5470' },
  gris: { light: '#e4e8ef', base: '#a9b1c1', mid: '#8f98ab', dark: '#6f788d', deep: '#3a4256' },
  /** réservé aux boutons de lancement */
  rouge: { light: '#ffc2c7', base: '#f0414f', mid: '#d7202f', dark: '#a8121f', deep: '#540710' },
}

/** couleurs réservées : le vert, le rouge et l'orange au voyant de validation, le rouge foncé au lancement */
export const TOKENS = {
  ink: 'var(--mp-ink, #121829)',
  ok: 'var(--mp-ok, #6ee7b0)',
  ko: 'var(--mp-ko, #ff5c5c)',
  busy: 'var(--mp-busy, #ffab5e)',
  info: 'var(--mp-info, #ffe066)',
  launch: 'var(--mp-launch, #d7202f)',
  screen: 'var(--mp-screen, #05070e)',
  screenText: 'var(--mp-screen-text, #7ef0bd)',
} as const
