import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const previewHostAllowlist = ['.e2b.app']

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    allowedHosts: previewHostAllowlist,
  },
  preview: {
    host: '0.0.0.0',
    allowedHosts: previewHostAllowlist,
  },
})
