import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// In development, API requests are proxied to the Express server,
// so the client can call "/api/..." without worrying about CORS.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
})
