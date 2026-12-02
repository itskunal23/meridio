import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { extname, join, normalize, resolve } from 'node:path'
import { db } from './db'
import { emptyWorkspace, sanitizeWorkspace } from '../src/lib/workspace'
import { publicView } from '../src/lib/publicView'

const PORT = Number(process.env.PORT ?? 8787)
// Set NODE_ENV=production when serving over HTTPS so the session cookie is marked Secure.
const PROD = process.env.NODE_ENV === 'production'
const SESSION_MS = 30 * 24 * 3600 * 1000
const MAX_BODY = 25 * 1024 * 1024 // screenshots are stored inline as data URLs
const DIST = resolve('dist')

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

const sha = (s: string) => createHash('sha256').update(s).digest('hex')

const hashPassword = (pw: string) =>
  new Promise<string>((ok, no) => {
    const salt = randomBytes(16)
    scrypt(pw, salt, 64, (e, k) => (e ? no(e) : ok(`${salt.toString('hex')}:${k.toString('hex')}`)))
  })

const checkPassword = (pw: string, stored: string) =>
  new Promise<boolean>((ok, no) => {
    const [s, h] = stored.split(':')
    scrypt(pw, Buffer.from(s, 'hex'), 64, (e, k) => (e ? no(e) : ok(timingSafeEqual(k, Buffer.from(h, 'hex')))))
  })

// Computed once so a login for an unknown email costs the same as a wrong password.
const dummyHash = await hashPassword('not-a-real-password')

/** Fixed-window limiter for credential endpoints, keyed by client address. */
const hits = new Map<string, { n: number; reset: number }>()
function limit(key: string, max = 10, windowMs = 15 * 60 * 1000) {
  const now = Date.now()
  const h = hits.get(key)
  if (!h || h.reset < now) hits.set(key, { n: 1, reset: now + windowMs })
  else if (++h.n > max) throw new HttpError(429, 'Too many attempts. Try again in a few minutes.')
  if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k)
}

function readBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((ok, no) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on('data', (c: Buffer) => {
      size += c.length
      if (size > MAX_BODY) {
        no(new HttpError(413, 'Workspace is too large to save.'))
        req.destroy()
      } else chunks.push(c)
    })
    req.on('end', () => {
      try {
        ok(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {})
      } catch {
        no(new HttpError(400, 'Invalid JSON.'))
      }
    })
    req.on('error', no)
  })
}

function send(res: ServerResponse, status: number, body?: unknown, headers: Record<string, string | string[]> = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...headers,
  })
  res.end(body === undefined ? undefined : JSON.stringify(body))
}

const cookie = (value: string, maxAge: number) =>
  `sid=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${PROD ? '; Secure' : ''}`

function sessionUser(req: IncomingMessage): { id: number; email: string } | null {
  const m = /(?:^|;\s*)sid=([\w-]+)/.exec(req.headers.cookie ?? '')
  if (!m) return null
  const row = db
    .prepare('SELECT u.id, u.email, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?')
    .get(sha(m[1])) as { id: number; email: string; expires_at: number } | undefined
  if (!row || row.expires_at < Date.now()) return null
  return { id: row.id, email: row.email }
}

function startSession(userId: number): string {
  const token = randomBytes(32).toString('base64url')
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(sha(token), userId, Date.now() + SESSION_MS)
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now())
  return cookie(token, SESSION_MS / 1000)
}

const credentials = (b: unknown) => {
  const o = (b ?? {}) as Record<string, unknown>
  const email = typeof o.email === 'string' ? o.email.trim().toLowerCase() : ''
  const password = typeof o.password === 'string' ? o.password : ''
  return { email, password }
}

async function route(req: IncomingMessage, res: ServerResponse, path: string) {
  const method = req.method ?? 'GET'
  const ip = req.socket.remoteAddress ?? 'unknown'

  // CSRF: browsers can't send JSON bodies cross-site without a preflight, and a foreign Origin is refused outright.
  if (method !== 'GET' && method !== 'HEAD') {
    const origin = req.headers.origin
    if (origin && new URL(origin).host !== req.headers.host) throw new HttpError(403, 'Cross-origin request refused.')
    if (!String(req.headers['content-type'] ?? '').startsWith('application/json')) throw new HttpError(415, 'Expected JSON.')
  }

  if (method === 'POST' && path === '/api/auth/signup') {
    limit(`auth:${ip}`)
    const { email, password } = credentials(await readBody(req))
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new HttpError(400, 'Enter a valid email address.')
    if (password.length < 10 || password.length > 200) throw new HttpError(400, 'Use a password of at least 10 characters.')
    if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) throw new HttpError(409, 'An account with this email already exists.')
    const now = new Date().toISOString()
    const { lastInsertRowid } = db
      .prepare('INSERT INTO users (email, pw_hash, created_at) VALUES (?, ?, ?)')
      .run(email, await hashPassword(password), now)
    const id = Number(lastInsertRowid)
    db.prepare('INSERT INTO workspaces (user_id, json, rev, updated_at) VALUES (?, ?, 0, ?)').run(id, JSON.stringify(emptyWorkspace()), now)
    return send(res, 201, { user: { email } }, { 'Set-Cookie': startSession(id) })
  }

  if (method === 'POST' && path === '/api/auth/login') {
    limit(`auth:${ip}`)
    const { email, password } = credentials(await readBody(req))
    const u = db.prepare('SELECT id, pw_hash FROM users WHERE email = ?').get(email) as { id: number; pw_hash: string } | undefined
    const ok = await checkPassword(password, u?.pw_hash ?? dummyHash)
    if (!u || !ok) throw new HttpError(401, 'Email or password is incorrect.')
    return send(res, 200, { user: { email } }, { 'Set-Cookie': startSession(u.id) })
  }

  if (method === 'POST' && path === '/api/auth/logout') {
    const m = /(?:^|;\s*)sid=([\w-]+)/.exec(req.headers.cookie ?? '')
    if (m) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha(m[1]))
    return send(res, 200, { ok: true }, { 'Set-Cookie': cookie('', 0) })
  }

  const pub = /^\/api\/public\/([^/]+)$/.exec(path)
  if (method === 'GET' && pub) {
    const handle = decodeURIComponent(pub[1])
    const row = db.prepare('SELECT json FROM workspaces WHERE handle = ?').get(handle) as { json: string } | undefined
    const ws = row && sanitizeWorkspace(JSON.parse(row.json))
    const view = ws && publicView(ws, handle)
    if (!view) throw new HttpError(404, 'Not found.')
    return send(res, 200, view)
  }

  const user = sessionUser(req)
  if (!user) {
    if (path.startsWith('/api/')) {
      // /me is polled on every page load; a quiet null avoids a console error for signed-out visitors.
      if (method === 'GET' && path === '/api/me') return send(res, 200, { user: null })
      throw new HttpError(401, 'Sign in to continue.')
    }
  }

  if (method === 'GET' && path === '/api/me') return send(res, 200, { user: { email: user!.email } })

  if (path === '/api/workspace') {
    if (method === 'GET') {
      const row = db.prepare('SELECT json, rev FROM workspaces WHERE user_id = ?').get(user!.id) as { json: string; rev: number }
      return send(res, 200, { rev: row.rev, workspace: sanitizeWorkspace(JSON.parse(row.json)) ?? emptyWorkspace() })
    }
    if (method === 'PUT') {
      const body = (await readBody(req)) as { rev?: unknown; workspace?: unknown }
      const ws = sanitizeWorkspace(body.workspace)
      if (!ws || typeof body.rev !== 'number') throw new HttpError(400, 'Invalid workspace.')
      const handle = ws.profile.published && ws.profile.handle ? ws.profile.handle : null
      try {
        // Compare-and-swap on rev so a stale tab or device can't silently overwrite newer work.
        const r = db
          .prepare('UPDATE workspaces SET json = ?, rev = rev + 1, handle = ?, updated_at = ? WHERE user_id = ? AND rev = ?')
          .run(JSON.stringify(ws), handle, new Date().toISOString(), user!.id, body.rev)
        if (r.changes === 0) throw new HttpError(409, 'This workspace changed in another tab or device. Reload to get the latest.')
      } catch (e) {
        if (e instanceof Error && /UNIQUE/.test(e.message)) throw new HttpError(409, 'That portfolio address is already taken.')
        throw e
      }
      return send(res, 200, { rev: body.rev + 1 })
    }
  }

  throw new HttpError(404, 'Not found.')
}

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
  if (!existsSync(file)) return send(res, 404, { error: 'Not built. Run npm run build.' })
  const immutable = file.includes(`${join(DIST, 'assets')}`)
  res.writeHead(200, {
    'Content-Type': MIME[extname(file)] ?? 'application/octet-stream',
    'Cache-Control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(readFileSync(file))
}

createServer(async (req, res) => {
  const path = new URL(req.url ?? '/', 'http://x').pathname
  try {
    if (path.startsWith('/api/')) await route(req, res, path)
    else if (existsSync(join(DIST, 'index.html'))) serveStatic(res, path)
    else send(res, 404, { error: 'API only. Run npm run build to serve the app from here.' })
  } catch (e) {
    if (e instanceof HttpError) return send(res, e.status, { error: e.message })
    console.error(e)
    send(res, 500, { error: 'Something went wrong.' })
  }
}).listen(PORT, () => console.log(`meridio api on http://localhost:${PORT}`))
