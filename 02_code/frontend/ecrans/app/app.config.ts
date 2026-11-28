// Réglages d'affichage des écrans (REGLES.md § 3 « L'écran d'un joueur »).
// Les réglages de jeu (durées, quotas, pénalités) sont dans 02_code/config/, pas ici.
// Pas de taille d'écran imposée (décision du 28 nov. 2026) : la grille s'adapte à la fenêtre.
export default defineAppConfig({
  ecran: {
    /** hauteurs du bandeau et de la zone de l'ordre ; le panneau prend le reste */
    bandeau: 56,
    ordre: 128,
    /** durée du flash vert (halo) autour d'une plaque validée (REGLES.md § 4) */
    flashMs: 2000,
  },
})
