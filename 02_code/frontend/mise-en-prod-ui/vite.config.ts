import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// le dossier playground/ sert de page de démonstration : npm run dev
export default defineConfig({
  root: 'playground',
  plugins: [vue()],
  build: { outDir: '../dist', emptyOutDir: true },
})
