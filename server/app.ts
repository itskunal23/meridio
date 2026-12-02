import type { IncomingMessage, ServerResponse } from 'node:http'
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { query } from './db'
import { emptyWorkspace, sanitizeWorkspace } from '../src/lib/workspace'
import { publicView } from '../src/lib/publicView'

const PROD = process.env.NODE_ENV === 'production' || !!process.env.VERCEL
const SESSION_MS = 30 * 24 * 3600 * 1000
// Vercel functions reject bodies over 4.5 MB before they reach this code; the local server allows more.
const MAX_BODY = 25 * 1024 * 1024

export class HttpError extends Error {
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
let dummy: Promise<string> | undefined
const dummyHash = () => (dummy ??= hashPassword('not-a-real-password'))

/** Fixed-window limiter kept in the database so it holds across serverless instances. */
async function limit(key: string, max = 10, windowMs = 15 * 60 * 1000) {
  const now = Date.now()
  const rows = await query(
    `INSERT INTO rate_limits (key, n, reset_at) VALUES ($1, 1, $2)
     ON CONFLICT (key) DO UPDATE SET
       n = CASE WHEN rate_limits.reset_at < $3 THEN 1 ELSE rate_limits.n + 1 END,
       reset_at = CASE WHEN rate_limits.reset_at < $3 THEN $2 ELSE rate_limits.reset_at END
     RETURNING n`,
    [key, now + windowMs, now],
  )
  if (Number(rows[0].n) > max) throw new HttpError(429, 'Too many attempts. Try again in a few minutes.')
  if (Math.random() < 0.02) await query('DELETE FROM rate_limits WHERE reset_at < $1', [now])
}

function clientIp(req: IncomingMessage) {
  // Behind Vercel the socket address is the proxy, so use the header it sets itself.
  const fwd = process.env.VERCEL ? req.headers['x-real-ip'] : undefined
  return String(fwd ?? req.socket.remoteAddress ?? 'unknown')
}

function readBody(req: IncomingMessage): Promise<unknown> {
  // Vercel's Node runtime has already consumed and parsed JSON bodies.
  const pre = (req as IncomingMessage & { body?: unknown }).body
  if (pre !== undefined) return Promise.resolve(typeof pre === 'string' ? JSON.parse(pre) : pre)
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

export function send(res: ServerResponse, status: number, body?: unknown, headers: Record<string, string | string[]> = {}) {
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

const sidOf = (req: IncomingMessage) => /(?:^|;\s*)sid=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1]

async function sessionUser(req: IncomingMessage): Promise<{ id: number; email: string } | null> {
  const sid = sidOf(req)
  if (!sid) return null
  const [row] = await query(
    'SELECT u.id, u.email, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1',
    [sha(sid)],
  )
  if (!row || Number(row.expires_at) < Date.now()) return null
  return { id: Number(row.id), email: String(row.email) }
}

async function startSession(userId: number): Promise<string> {
  const token = randomBytes(32).toString('base64url')
  await query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)', [sha(token), userId, Date.now() + SESSION_MS])
  await query('DELETE FROM sessions WHERE expires_at < $1', [Date.now()])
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

  // CSRF: browsers can't send JSON bodies cross-site without a preflight, and a foreign Origin is refused outright.
  if (method !== 'GET' && method !== 'HEAD') {
    const origin = req.headers.origin
    if (origin && new URL(origin).host !== req.headers.host) throw new HttpError(403, 'Cross-origin request refused.')
    if (!String(req.headers['content-type'] ?? '').startsWith('application/json')) throw new HttpError(415, 'Expected JSON.')
  }

  if (method === 'POST' && path === '/api/auth/signup') {
    await limit(`auth:${clientIp(req)}`)
    const { email, password } = credentials(await readBody(req))
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new HttpError(400, 'Enter a valid email address.')
    if (password.length < 10 || password.length > 200) throw new HttpError(400, 'Use a password of at least 10 characters.')
    if ((await query('SELECT 1 FROM users WHERE email = $1', [email])).length) throw new HttpError(409, 'An account with this email already exists.')
    const now = new Date().toISOString()
    const [{ id }] = await query('INSERT INTO users (email, pw_hash, created_at) VALUES ($1, $2, $3) RETURNING id', [
      email,
      await hashPassword(password),
      now,
    ])
    await query('INSERT INTO workspaces (user_id, json, rev, updated_at) VALUES ($1, $2, 0, $3)', [id, JSON.stringify(emptyWorkspace()), now])
    return send(res, 201, { user: { email } }, { 'Set-Cookie': await startSession(Number(id)) })
  }

  if (method === 'POST' && path === '/api/auth/login') {
    await limit(`auth:${clientIp(req)}`)
    const { email, password } = credentials(await readBody(req))
    const [u] = await query('SELECT id, pw_hash FROM users WHERE email = $1', [email])
    const ok = await checkPassword(password, u ? String(u.pw_hash) : await dummyHash())
    if (!u || !ok) throw new HttpError(401, 'Email or password is incorrect.')
    return send(res, 200, { user: { email } }, { 'Set-Cookie': await startSession(Number(u.id)) })
  }

  if (method === 'POST' && path === '/api/auth/logout') {
    const sid = sidOf(req)
    if (sid) await query('DELETE FROM sessions WHERE token_hash = $1', [sha(sid)])
    return send(res, 200, { ok: true }, { 'Set-Cookie': cookie('', 0) })
  }

  const pub = /^\/api\/public\/([^/]+)$/.exec(path)
  if (method === 'GET' && pub) {
    const handle = decodeURIComponent(pub[1])
    const [row] = await query('SELECT json FROM workspaces WHERE handle = $1', [handle])
    const ws = row && sanitizeWorkspace(JSON.parse(String(row.json)))
    const view = ws && publicView(ws, handle)
    if (!view) throw new HttpError(404, 'Not found.')
    return send(res, 200, view)
  }

  const user = await sessionUser(req)
  if (!user) {
    // /me runs on every page load; a quiet null avoids a console error for signed-out visitors.
    if (method === 'GET' && path === '/api/me') return send(res, 200, { user: null })
    throw new HttpError(401, 'Sign in to continue.')
  }

  if (method === 'GET' && path === '/api/me') return send(res, 200, { user: { email: user.email } })

  if (path === '/api/workspace') {
    if (method === 'GET') {
      const [row] = await query('SELECT json, rev FROM workspaces WHERE user_id = $1', [user.id])
      return send(res, 200, { rev: Number(row.rev), workspace: sanitizeWorkspace(JSON.parse(String(row.json))) ?? emptyWorkspace() })
    }
    if (method === 'PUT') {
      const body = (await readBody(req)) as { rev?: unknown; workspace?: unknown }
      const ws = sanitizeWorkspace(body.workspace)
      if (!ws || typeof body.rev !== 'number') throw new HttpError(400, 'Invalid workspace.')
      const handle = ws.profile.published && ws.profile.handle ? ws.profile.handle : null
      let updated: unknown[]
      try {
        // Compare-and-swap on rev so a stale tab or device can't silently overwrite newer work.
        updated = await query(
          'UPDATE workspaces SET json = $1, rev = rev + 1, handle = $2, updated_at = $3 WHERE user_id = $4 AND rev = $5 RETURNING rev',
          [JSON.stringify(ws), handle, new Date().toISOString(), user.id, body.rev],
        )
      } catch (e) {
        if (e instanceof Error && /UNIQUE|duplicate key/i.test(e.message)) throw new HttpError(409, 'That portfolio address is already taken.')
        throw e
      }
      if (!updated.length) throw new HttpError(409, 'This workspace changed in another tab or device. Reload to get the latest.')
      return send(res, 200, { rev: body.rev + 1 })
    }
  }

  throw new HttpError(404, 'Not found.')
}

/** Entry point shared by the local server and the Vercel function. */
export async function handleApi(req: IncomingMessage, res: ServerResponse) {
  const path = new URL(req.url ?? '/', 'http://x').pathname
  try {
    await route(req, res, path)
  } catch (e) {
    if (e instanceof HttpError) return send(res, e.status, { error: e.message })
    console.error(e)
    send(res, 500, { error: 'Something went wrong.' })
  }
}
