import { cloudflare } from '@cloudflare/vite-plugin'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// The Cloudflare plugin runs src/worker.ts (the API) in the same runtime Webflow Cloud uses.
export default defineConfig({
  plugins: [react(), cloudflare()],
})
