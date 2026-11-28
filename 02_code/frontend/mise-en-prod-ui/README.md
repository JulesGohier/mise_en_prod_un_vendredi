# mise-en-prod-ui

Composants Vue 3 (TypeScript) du jeu « Mise en prod un vendredi » : une plaque générique, son nom gravé, son voyant de validation, et 38 mécanismes à brancher dessus.
La spécification complète est dans le document « Spec des composants (Vue / Nuxt) ».

## Démarrer

```bash
npm install
npm run dev        # page de démonstration : les 38 composants, à 3 tailles de grille
npm test           # rendu de chaque composant et de ses variantes (aucun plantage, aucun NaN)
npm run typecheck  # vérification des types (vue-tsc)
```

## Utiliser dans Nuxt (ssr: false)

1. Copier `src/` dans le projet (par exemple `components/mp/` et `assets/mp/`), ou ajouter ce dossier comme couche Nuxt.
2. Charger les jetons une fois, dans `nuxt.config.ts` :

```ts
export default defineNuxtConfig({
  ssr: false,
  css: ['~/assets/mp/styles/tokens.css'],
})
```

`tokens.css` apporte aussi les deux polices (Barlow Condensed 700, JetBrains Mono variable), embarquées dans `styles/polices/` avec leur licence OFL : rien n'est chargé depuis internet, le jeu tourne sur un réseau local.

3. Brancher un mécanisme sur une plaque, dans une case de grille :

```vue
<MpPlate label="pipeline de données" :status="status">
  <MpVanne v-model="crans" :max-crans="10" :green-zone="[6, 8]" color="rgb(91 140 255)" @action="envoyer" />
</MpPlate>
```

La plaque prend 100 % de sa case : c'est la grille CSS du panneau qui décide de la taille.

## Arborescence

```
src/
  styles/tokens.css        jetons de couleur (--mp-ink, --mp-ok, --mp-ko, --mp-launch…) et @font-face des polices
  styles/polices/          Barlow Condensed et JetBrains Mono (woff2, jeu latin) et leur licence OFL
  core/svg.ts              projection 2,5D et pièces SVG (boîte, cylindre, cuvette, fente, diode, touche, écran, bouton)
  core/color.ts            couleurs en props : toute couleur CSS, teintes calculées par color-mix()
  core/useMechanism.ts     glisser, tourner, animer, touches, minuteries, v-model optionnel, zones cliquables
  core/frame.ts            cadre SVG d'un mécanisme (viewBox ajusté, centré) et props communes
  components/MpPlate.vue   la plaque (bandeau du nom, voyant, vis, zone du mécanisme)
  components/MpEngraving.vue, MpLed.vue
  components/mechanisms/   les 38 mécanismes (de MpPoussoir (01) à MpPetitEcran (38))
  catalogue.ts             liste des 38 : nom, composant, logique serveur, emprise, variantes
  index.ts                 exports + plugin app.use()
playground/                page de démonstration (règles de validation d'exemple)
tests/                     rendu serveur de chaque composant
```

## Créer un nouveau mécanisme ou une variante

Copier le mécanisme le plus proche, garder le même contrat :

- props de contenu (couleurs, libellés, nombres d'éléments) avec des valeurs par défaut ;
- `modelValue` + `update:modelValue` pour l'état (facultatif : le composant marche seul) ;
- `action` quand le geste est fini (c'est ce qui part au serveur) ;
- `disabled` et `ariaLabel` (via `commonProps`) ;
- dessin dans son propre repère, rendu par `mechSvg(u, viewBox, defs, body, label)`.
