import { defineConfig } from 'vite'
import { serviceWorker } from './scripts/service-worker.ts'

export default defineConfig({
  // Relative paths, so the site works at https://<user>.github.io/palabras/ or anywhere else.
  base: './',
  plugins: [serviceWorker()],
})
