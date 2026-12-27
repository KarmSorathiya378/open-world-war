import { defineConfig } from 'vite'
import { attachArena } from './arena.js'
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 800 },
  plugins: [
    {
      name: 'arena',
      configureServer(s) {
        if (s.httpServer) attachArena(s.httpServer)
      },
    },
  ],
})
