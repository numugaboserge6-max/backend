import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// One HTML entry point. All pages are handled by React Router in the browser.
export default defineConfig({
  plugins: [react()],
})
