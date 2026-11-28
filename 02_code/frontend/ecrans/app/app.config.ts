// Réglages d'affichage des écrans (REGLES.md § 3 « L'écran d'un joueur »).
// Les réglages de jeu (durées, quotas, pénalités) sont dans 02_code/config/, pas ici.
export default defineAppConfig({
  ecran: {
    /** écran minimal : en dessous, pas de « Prêt », et voile en cours de partie (CL-25) */
    min: { largeur: 1366, hauteur: 768 },
    /** hauteurs du bandeau et de la zone de l'ordre ; le panneau prend le reste */
    bandeau: 56,
    ordre: 128,
  },
})
