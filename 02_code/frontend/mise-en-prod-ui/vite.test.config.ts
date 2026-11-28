import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
// construction du test de rendu (npm test)
export default defineConfig({ plugins: [vue()], build: { ssr: 'tests/render.ts', outDir: 'dist-test', emptyOutDir: true, target: 'node20' }, ssr: { noExternal: [] } })
