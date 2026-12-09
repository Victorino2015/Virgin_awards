import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Librerías base en trozos propios: cambian poco y el navegador las guarda en caché
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          // [\\/] acepta rutas de Windows y de Linux (Cloudflare compila en Linux)
          if (/[\\/]@supabase[\\/]/.test(id)) return 'supabase'
          if (/[\\/](react|react-dom|react-router|scheduler)[\\/]/.test(id)) return 'react'
          if (/[\\/]@tanstack[\\/]/.test(id)) return 'query'
          return undefined
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'supabase/**/*.test.ts'],
    css: false,
  },
})
