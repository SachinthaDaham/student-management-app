import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api/auth': {
        target: 'http://localhost:3005',
        changeOrigin: true,
      },
      '/api/students': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      '/api/courses': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/api/enrollments': {
        target: 'http://localhost:3002',
        changeOrigin: true,
      },
      '/api/billing': {
        target: 'http://localhost:3003',
        changeOrigin: true,
      },
      '/api/notifications': {
        target: 'http://localhost:3004',
        changeOrigin: true,
      },
    },
  },
})
