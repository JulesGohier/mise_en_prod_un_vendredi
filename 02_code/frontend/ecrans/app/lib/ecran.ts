/**
 * Taille de la fenêtre et plein écran (REGLES.md § 3 « L'écran d'un joueur », CL-25).
 *
 * - Au lancement : si la fenêtre est plus petite que le minimum, l'accueil le dit et le
 *   joueur ne peut pas se déclarer prêt.
 * - En cours de partie : si la fenêtre redevient trop petite, ou sort du plein écran alors
 *   qu'elle y était, un voile demande d'y revenir. Le chrono continue (le serveur décide).
 *
 * « Plein écran » : l'API Fullscreen du navigateur, ou une fenêtre qui couvre tout l'écran
 * (F11, mode kiosque). Une fenêtre qui n'a jamais été en plein écran mais qui est assez
 * grande (grand moniteur, onglets de test) n'est pas rappelée à l'ordre.
 */

export interface Taille { largeur: number; hauteur: number }

export interface Fenetre extends Taille {
  /** taille de l'écran physique (screen.width / screen.height) */
  ecran: Taille
  /** document.fullscreenElement !== null */
  pleinEcranApi: boolean
}

export const assezGrande = (f: Taille, min: Taille) => f.largeur >= min.largeur && f.hauteur >= min.hauteur

export const enPleinEcran = (f: Fenetre) =>
  f.pleinEcranApi || (f.largeur >= f.ecran.largeur - 1 && f.hauteur >= f.ecran.hauteur - 1)

/** texte de l'accueil quand la fenêtre est trop petite ; null si elle convient */
export function messageTaille(f: Taille, min: Taille): string | null {
  if (assezGrande(f, min)) return null
  return `Fenêtre trop petite : ${Math.floor(f.largeur)} × ${Math.floor(f.hauteur)}, il faut au moins ${min.largeur} × ${min.hauteur}. `
    + 'Passe le navigateur en plein écran (F11) avec le zoom à 100 %.'
}

/**
 * CL-25 : faut-il le voile « Reviens en plein écran » ?
 * `pleinEcranVu` : la fenêtre a été en plein écran depuis le chargement de la page.
 */
export function voileRetourPleinEcran(o: { enPartie: boolean; fenetre: Fenetre; min: Taille; pleinEcranVu: boolean }): boolean {
  if (!o.enPartie) return false
  if (!assezGrande(o.fenetre, o.min)) return true
  return o.pleinEcranVu && !enPleinEcran(o.fenetre)
}
