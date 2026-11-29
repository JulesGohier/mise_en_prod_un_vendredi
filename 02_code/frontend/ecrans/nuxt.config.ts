// Écrans du jeu : application d'une seule page, servie par le serveur Java (nuxt generate → WAR, lot L7).
import { fileURLToPath } from 'node:url'

export default defineNuxtConfig({
  ssr: false,
  compatibilityDate: '2026-11-28',
  devtools: { enabled: false },
  // jetons de couleur et polices embarquées de la bibliothèque (L9), jamais depuis internet
  css: ['mise-en-prod-ui/src/styles/tokens.css', '~/assets/ecrans.css'],
  // icône vide : sans elle, Chrome demande /favicon.ico, auquel le WAR répond 404 (erreur dans la console)
  app: { head: { htmlAttrs: { lang: 'fr' }, meta: [{ name: 'viewport', content: 'width=device-width, initial-scale=1' }], link: [{ rel: 'icon', href: 'data:,' }] } },
  runtimeConfig: {
    public: {
      // adresse du WebSocket du jeu (voir app/lib/connexion.ts, adresseServeur) :
      // '/ws' = même adresse que la page, comme dans le WAR ; surchargée par NUXT_PUBLIC_WS_URL
      wsUrl: '/ws',
    },
  },
  // en développement : le faux serveur (npm run faux-serveur) écoute sur le port 8081 ; /classement lit
  // /resultats sur le vrai serveur (mvn package payara-micro:start, port 8080), le faux serveur n'en a pas
  $development: {
    runtimeConfig: { public: { wsUrl: ':8081/ws' } },
    nitro: { devProxy: { '/resultats': { target: 'http://localhost:8080/resultats' } } },
  },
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
  vite: {
    // la bibliothèque est liée (file:) et a son propre node_modules : une seule copie de Vue
    resolve: { dedupe: ['vue'] },
    // les réglages sont lus dans 02_code/config/ (app/lib/reglages.ts)
    server: { fs: { allow: [fileURLToPath(new URL('../../config', import.meta.url))] } },
  },
})
