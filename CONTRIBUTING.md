# Contributing to meridio

Thanks for helping. Issues labelled `good first issue` are the best place to start.

## Setup

```bash
npm install
npm run server   # API
npm run dev      # UI (Vite)
```

Without `DATABASE_URL` the API uses a local SQLite file, so no database setup is needed.

## Workflow

1. Branch off `develop` (`feat/...`, `fix/...`, `docs/...`).
2. Keep changes small and focused.
3. Before opening a PR run `npm run typecheck`, `npm run lint` and `npm test`.
4. Open the PR against `develop`. `main` is for releases.

## Ground rules

- Never commit secrets, `.env` files or real user data.
- Changes to auth, sessions or what is public need a test.
- Be kind in reviews and discussion.
