# KrikBuzzLive frontend

Mobile-first React app for live cricket scores, over predictions, commentary, chat, and fan leaderboards.

## Run locally

```sh
npm install
npm run dev
```

The Vite dev server proxies `/api` to `http://127.0.0.1:8000` and removes a backend cookie's `Domain` attribute for local development. It also proxies WebSocket requests from `/ws` to `ws://127.0.0.1:8000`. IPv4 loopback avoids a slow IPv6 `localhost` fallback when the backend listens on `0.0.0.0`. The API base defaults to `/api`, matching the backend mounts at `/api/auth` and `/api/matches`. The match center uses the same-origin `/ws?matchId=:matchId` endpoint by default. Set `VITE_WS_URL` only when connecting directly to another WebSocket endpoint (for example `ws://127.0.0.1:8000/ws`); the frontend adds the `matchId` query parameter. If the backend sets `CORS_ORIGIN`, make it exactly match the browser's frontend origin (usually `http://localhost:5173` in dev), because the WebSocket server checks that header itself. WebSocket ball and commentary events update the page directly; REST polling is used to recover match and ball updates when needed.

Auth uses the browser-managed HTTP-only cookie; the frontend intentionally does not read it or copy it into an `Authorization` header. The Axios client sends credentialed requests and the login flow verifies the cookie by requesting the current user before marking Redux auth state as signed in. If the frontend calls a separately hosted API instead of the Vite proxy, the backend must allow the exact frontend origin with credentials and issue a cookie with compatible `SameSite`, `Secure`, and domain settings.

## Backend routes used

The match lobby and live score use:

- `GET /matches`
- `GET /matches/:matchId`
- `GET /matches/:matchId/balls`

Authentication uses cookie credentials:

- `GET /auth/current-user`
- `POST /auth/login` with `{ email, password }`
- `POST /auth/signup` with `{ name, email, password }`
- `POST /auth/refresh-token`
- `POST /auth/logout`

Match and ball data use `GET /matches`, `GET /matches/:matchId`, and `GET /matches/:matchId/balls?since=:seq`. Predictions use `GET /matches/:matchId/predictions`, `POST /matches/:matchId/predictions` with `{ innings, over, bucket }`, and the public `GET /matches/:matchId/leaderboard`. Chat history and send use `GET`/`POST /matches/:matchId/chat`; both require authentication, so the frontend does not request history for signed-out visitors.

The API client accepts either a direct response body or a body wrapped in a `data` property. The UI shows an error or empty state when data cannot be loaded; it does not substitute sample match data.

## Scripts

- `npm run dev` — start Vite
- `npm run build` — create a production build
- `npm run lint` — run ESLint
