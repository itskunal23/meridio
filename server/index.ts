import { createServer, type ServerResponse } from 'node:http'
import { existsSync, readFileSync } from 'node:fs'
import { extname, join, normalize, resolve } from 'node:path'
import { handleApi, send } from './app'

const PORT = Number(process.env.PORT ?? 8787)
const DIST = resolve('dist')

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
}

function serveStatic(res: ServerResponse, path: string) {
  let file = normalize(join(DIST, decodeURIComponent(path)))
  if (!file.startsWith(DIST) || !existsSync(file) || !extname(file)) file = join(DIST, 'index.html')
  const immutable = file.startsWith(join(DIST, 'assets'))
  res.writeHead(200, {
    'Content-Type': MIME[extname(file)] ?? 'application/octet-stream',
    'Cache-Control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(readFileSync(file))
}

createServer((req, res) => {
  const path = new URL(req.url ?? '/', 'http://x').pathname
  if (path.startsWith('/api/')) return void handleApi(req, res)
  if (existsSync(join(DIST, 'index.html'))) return serveStatic(res, path)
  send(res, 404, { error: 'API only. Run npm run build to serve the app from here.' })
}).listen(PORT, () => console.log(`meridio api on http://localhost:${PORT}`))
