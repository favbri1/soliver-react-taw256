import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    // En desarrollo, /api se reenvía al backend (NestJS en el puerto 3000): sin problemas de CORS.
    // Úsalo con  VITE_API_URL=/api  (ver README).
    proxy: { '/api': 'http://localhost:3000' },
  },
})
