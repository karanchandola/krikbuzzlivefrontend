# KrikBuzz Live

KrikBuzz Live is a mobile-first cricket match centre. Fans can follow a live scorecard and ball-by-ball commentary, predict the next over, chat with other fans, check the leaderboard, and ask questions grounded in match data.

This repository contains the **React/Vite frontend**. The API, database, simulator, WebSocket hub, and AI services run in a separate backend.

## Run locally

Requirements: Node.js and a backend listening on `127.0.0.1:8000`.

```powershell
npm install
if (-not (Test-Path .env)) { Copy-Item .env.sample .env }
npm run dev
```

Open `http://localhost:5173`. The Vite development proxy forwards `/api` and `/ws` to the local backend. Set `VITE_API_PROXY_TARGET` or `VITE_WS_PROXY_TARGET` in `.env` if those services use different addresses. `VITE_API_BASE_URL` defaults to `/api`.
If `.env` already exists, preserve it and update only the values you need.

`vercel.json` rewrites the React page routes to `index.html`, so direct links and browser refreshes work on Vercel.

For a directly hosted API, set `VITE_API_BASE_URL` to its API base URL and configure `VITE_WS_URL` to its WebSocket endpoint, for example `wss://example.test/ws`. The API must allow the frontend origin when cookie credentials are used.

See [PROJECT_GUIDE.md](./PROJECT_GUIDE.md) for every browser/API route, data flow, configuration variable, and a source-tree guide.
To view backend of this project visit (https://github.com/karanchandola/krikbuzzlive)

## Frontend capabilities

- Live match lobby and match centre with scoreboard, recent balls, and commentary.
- WebSocket updates with sequence-based reconnect and REST catch-up.
- Prediction, chat, leaderboard, AI question, and innings-summary panels.
- Cookie-compatible authentication and bearer tokens returned by the API (kept in tab-scoped session storage).
- Profile password changes and account deletion, plus an admin-only match dashboard and demo simulator control.
- Device wicket alerts, voice questions where browser speech recognition is available, and an installable PWA shell with cached public match scorecard data for offline viewing.

The backend owns score calculation, auth and role enforcement, prediction locking/scoring, chat rate limits/moderation, AI grounding, persistence, simulation, and WebSocket replay/fan-out.

## Commands

```sh
npm run dev     # Start Vite
npm test        # Run Vitest
npm run lint    # Run ESLint
npm run build   # Create the production bundle in dist/
npm run preview # Preview the production bundle
```

The local ESLint run currently reports existing issues in `src/components/ui/toast.jsx`; the changed frontend files can be linted separately.
