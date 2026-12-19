import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { offline } from './offline/offline.ts'

export default defineConfig({
  plugins: [react(), tailwindcss(), offline()],
  server: {
    // The page reads and writes through the API (npm run serve:api in the repo root), never the database files
    proxy: { '/api': 'http://localhost:3001' },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
})
