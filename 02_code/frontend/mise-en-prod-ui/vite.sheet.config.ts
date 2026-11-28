import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
export default defineConfig({ plugins: [vue()], build: { ssr: 'tests/sheet.ts', outDir: 'dist-test', emptyOutDir: false, target: 'node20', cssCodeSplit: false }, ssr: { noExternal: [] } })
