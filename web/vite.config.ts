import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { offline } from './offline/offline.ts'
import { contentPolicy } from './security/contentPolicy.ts'

export default defineConfig({
  plugins: [react(), tailwindcss(), contentPolicy(), offline()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
})
