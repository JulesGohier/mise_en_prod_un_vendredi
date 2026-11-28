// Écrans du jeu : application d'une seule page, servie par le serveur Java (nuxt generate → WAR, lot L7).
export default defineNuxtConfig({
  ssr: false,
  compatibilityDate: '2026-11-28',
  devtools: { enabled: false },
  // jetons de couleur de la bibliothèque ; polices embarquées par L9, jamais depuis internet
  css: ['mise-en-prod-ui/src/styles/tokens.css'],
  typescript: {
    strict: true,
    tsConfig: {
      compilerOptions: {
        // la bibliothèque liée trouve ainsi `vue` dans le node_modules de l'app
        preserveSymlinks: true,
        // hors `strict`, activé par défaut dans Nuxt 4 : la bibliothèque ne le respecte pas
        noUncheckedIndexedAccess: false,
      },
    },
  },
  // la bibliothèque est liée (file:) et a son propre node_modules : une seule copie de Vue
  vite: { resolve: { dedupe: ['vue'] } },
})
