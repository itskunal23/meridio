import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

type Row = Record<string, unknown>
type Run = (sql: string, params: unknown[]) => Promise<Row[]>

// Queries are written once in Postgres style ($1, $2). The SQLite driver rewrites the placeholders.
const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL

const SCHEMA = (pg: boolean) => [
  `CREATE TABLE IF NOT EXISTS users (
    id ${pg ? 'BIGSERIAL' : 'INTEGER'} PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    pw_hash TEXT NOT NULL,
    created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at BIGINT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS workspaces (
    user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    json TEXT NOT NULL,
    rev INTEGER NOT NULL DEFAULT 0,
    handle TEXT UNIQUE,
    updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS rate_limits (
    key TEXT PRIMARY KEY,
    n INTEGER NOT NULL,
    reset_at BIGINT NOT NULL)`,
]

async function connect(): Promise<Run> {
  if (url) {
    const { neon } = await import('@neondatabase/serverless')
    const sql = neon(url)
    return async (text, params) => (await sql.query(text, params)) as Row[]
  }
  const file = process.env.DB_FILE ?? resolve('server/data/meridio.db')
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true })
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(file)
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;')
  return async (text, params) =>
    db.prepare(text.replace(/\$(\d+)/g, '?$1')).all(...(params as never[])) as Row[]
}

let ready: Promise<Run> | undefined

function init(): Promise<Run> {
  return (ready ??= (async () => {
    const run = await connect()
    for (const stmt of SCHEMA(!!url)) await run(stmt, [])
    return run
  })())
}

export async function query(text: string, params: unknown[] = []): Promise<Row[]> {
  return (await init())(text, params)
}
