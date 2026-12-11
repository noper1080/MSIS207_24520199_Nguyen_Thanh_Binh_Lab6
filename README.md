# UIT S3T Lab 6: Typed Media Social, Signed Uploads, MCP Dev Agent, CI

Student: Nguyen Thanh Binh (24520199). All data in this app is fictional sample data.

## Setup

Requires Node 22 or newer.

1. `npm install` at the repo root (npm workspaces: one install for every package).
2. Copy the web block of `.env.example` to `apps/web/.env` and fill it in:
   - Firebase: Project settings -> Your apps -> Web app config. Enable Email/Password under Authentication -> Sign-in method.
   - Pusher: Channels -> your app -> App Keys (`key` and `cluster` only, never `secret`).
3. `npm run dev:web` starts the web app on http://localhost:5173.

## Checks

| Command | What it does |
|---|---|
| `npm run typecheck` | `tsc --noEmit` in every package |
| `npm run lint` | ESLint, zero warnings allowed |
| `npm run test` | Vitest (pure logic) |
