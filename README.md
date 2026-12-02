# meridio

**Make your work count.** meridio is a proof-of-work journal for people who build things. Capture what you shipped, attach the evidence, label how trustworthy each number is, then turn it into a resume bullet, a LinkedIn update, or a public portfolio you can share.

Every claim carries a verification level, so a measured result never gets passed off as a guess:

| Level | Meaning |
| --- | --- |
| Self-reported | You say so. No backing yet. |
| Measured | You counted it and recorded the method and source. |
| Verified | Someone or something else confirmed it, and the record names who. |

## Features

- **Capture** accomplishments as problem, action, why, result, how, and lessons.
- **Evidence and metrics** (links, screenshots, test runs, deployments) with baselines, periods, and sources.
- **Projects** with decisions, tradeoffs, milestones, and honest limitations.
- **Writing output** (LinkedIn, resume bullets, interview answers) generated from your records with templates. No AI provider and no API key.
- **Public portfolio** at `/p/<handle>`. Nothing is public unless the portfolio, the project, and the item are all marked public.
- **Accounts and sync.** Your workspace is saved to your account and works from any device.
- **Export and import** as JSON.

## Stack

| Layer | Tech |
| --- | --- |
| UI | React 19, React Router 7, TypeScript, Vite |
| API | Node (no framework), built-in `node:sqlite` |
| Auth | Email and password (scrypt), HttpOnly session cookie |
| Tests | Vitest |

## Quick start

Requires **Node 22.5 or newer** (the API uses the built-in `node:sqlite`; developed on Node 26).

```bash
npm install

# terminal 1: API on :8787
npm run server

# terminal 2: UI on :5173 (proxies /api to the API)
npm run dev
```

Open http://localhost:5173, create an account, and start capturing.

### Production build

```bash
npm run build   # typechecks the UI and server, then builds to dist/
npm start       # serves dist/ and the API from one port (default 8787)
```

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `8787` | API and static server port |
| `DB_FILE` | `server/data/meridio.db` | SQLite file. Use `:memory:` for throwaway runs |
| `NODE_ENV` | unset | Set to `production` over HTTPS so the session cookie is marked `Secure` |

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run server` | API with file watching |
| `npm start` | API plus built UI |
| `npm run build` | Typecheck and production build |
| `npm run typecheck` | Typecheck UI and server |
| `npm test` | Unit tests |
| `npm run lint` | ESLint |

## How it works

```
src/            React app
  lib/          pure logic: types, validation, workspace sanitizing, public view, text generation
  pages/        routes
  components/   shared UI
server/         HTTP API and SQLite
```

The whole workspace (profile, projects, accomplishments, evidence, metrics) is one validated JSON document per user. The server re-validates it with the same `sanitizeWorkspace` the UI uses, and saves with a revision check so a stale tab or device gets a conflict instead of overwriting newer work.

### API

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/auth/signup` | none | Create an account and sign in |
| `POST` | `/api/auth/login` | none | Sign in |
| `POST` | `/api/auth/logout` | cookie | Sign out |
| `GET` | `/api/me` | cookie | Current user, or `null` |
| `GET` | `/api/workspace` | cookie | Load your workspace and revision |
| `PUT` | `/api/workspace` | cookie | Save with the revision you loaded (`409` on conflict) |
| `GET` | `/api/public/:handle` | none | Public view of a published portfolio |

The public endpoint builds its response on the server through `publicView`, so private records never leave it.

## Security notes

- Passwords are hashed with scrypt. Sign-in and sign-up are rate limited per address.
- Sessions are random tokens stored hashed, in an `HttpOnly`, `SameSite=Lax` cookie.
- Mutations require a JSON content type and refuse a foreign `Origin`.
- Links are limited to http and https, and uploaded images to raster types.

## Known limits

- The API stores data in a local SQLite file, so it needs a host with a persistent disk. It will not work on stateless serverless platforms without swapping the database.
- No password reset, email verification, or account deletion yet.
- Screenshots are stored inline in the workspace JSON, capped at 25 MB per save.

## Contributing

Work happens on feature branches off `develop`, merged to `main` by pull request. Run `npm run typecheck && npm run lint && npm test` before opening one.
