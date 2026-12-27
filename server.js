import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { attachArena } from './arena.js'
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain',
}
export function createGameServer({ serveClient = false } = {}) {
  const server = createServer(async (req, res) => {
    let path = req.url.split('?')[0]
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cache-Control', 'no-store')
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405, { Allow: 'GET, HEAD' })
      return res.end()
    }
    if (path === '/healthz') {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      return res.end(JSON.stringify({ status: 'ok' }))
    }
    if (!serveClient) {
      res.writeHead(404)
      return res.end('Use the Open World War desktop app.')
    }
    if (path === '/') path = '/index.html'
    try {
      if (!/^\/(assets\/|licenses\/)?[\w.-]+$/.test(path) || !types[extname(path)]) throw Error()
      const data = await readFile(new URL('./dist' + path, import.meta.url))
      res.writeHead(200, {
        'Content-Type': types[extname(path)],
        'Content-Length': data.length,
        'Cache-Control': path.startsWith('/assets/')
          ? 'public, max-age=31536000, immutable'
          : 'no-cache',
      })
      res.end(data)
    } catch {
      res.writeHead(404)
      res.end('Not found')
    }
  })
  server.on('upgrade', (req, socket) => {
    if (req.url !== '/arena') socket.destroy()
  })
  attachArena(server)
  return server
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  createGameServer().listen(Number(process.env.PORT) || 3000, '0.0.0.0')
