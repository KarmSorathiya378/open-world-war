import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { attachArena } from './arena.js'
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 800 },
  plugins: [
    {
      name: 'stonepine-models',
      apply: (_, env) => env.command === 'build' && env.mode === 'valley',
      generateBundle() {
        // Only the review build ships the workshop. Keep ordinary packages the same size.
        for (const fileName of ['kingfisher.glb', 'pathfinder.glb']) {
          const source = readFileSync(new URL('./art/valley/exports/' + fileName, import.meta.url))
          this.emitFile({ type: 'asset', fileName, source })
        }
      },
    },
    {
      name: 'arena',
      configureServer(s) {
        if (s.httpServer) attachArena(s.httpServer)
      },
    },
  ],
})
