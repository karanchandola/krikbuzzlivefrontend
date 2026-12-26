# KrikBuzzLive frontend

Mobile-first React app for live cricket scores, over predictions, commentary, chat, and fan leaderboards.

## Run locally

```sh
npm install
npm run dev
```

The Vite dev server proxies `/api` to `http://localhost:8000` and removes a backend cookie's `Domain` attribute for local development. It also proxies WebSocket requests from `/ws` to `ws://localhost:8000`. Set `VITE_API_BASE_URL` to override the default `/api/v1` API base. The match center uses the same-origin `/ws?matchId=:matchId` endpoint by default. Set `VITE_WS_URL` only when connecting directly to another WebSocket endpoint (for example `ws://localhost:8000/ws`); the frontend adds the `matchId` query parameter. If the backend sets `CORS_ORIGIN`, make it exactly match the browser's frontend origin (usually `http://localhost:5173` in dev), because the WebSocket server checks that header itself. If the socket is disconnected, match data continues to refresh every 10 seconds.

Auth uses the browser-managed HTTP-only cookie; the frontend intentionally does not read it or copy it into an `Authorization` header. The Axios client sends credentialed requests and the login flow verifies the cookie by requesting the current user before marking Redux auth state as signed in. If the frontend calls a separately hosted API instead of the Vite proxy, the backend must allow the exact frontend origin with credentials and issue a cookie with compatible `SameSite`, `Secure`, and domain settings.

## Backend routes used

The match lobby and live score use:

- `GET /matches`
- `GET /matches/:matchId`
- `GET /matches/:matchId/balls`

Authentication uses cookie credentials:

- `GET /users/current-user`
- `POST /users/login` with `{ email | userName, password }`
- `POST /users/signup` with `{ username, email, password }`
- `POST /users/logout`

Predictions use `POST /predictions` with `{ matchId, overNumber, bucket }`. The frontend also requests `GET /predictions?matchId=:matchId`, `GET /matches/:matchId/leaderboard`, and `GET /matches/:matchId/chat?limit=150`, and sends chat messages to `POST /matches/:matchId/chat`. Confirm these routes and response field names against your backend; they are centralized in the page/API modules and may need mapping if your server uses different contracts.

The API client accepts either a direct response body or a body wrapped in a `data` property. The UI shows an error or empty state when data cannot be loaded; it does not substitute sample match data.

## Scripts

- `npm run dev` — start Vite
- `npm run build` — create a production build
- `npm run lint` — run ESLint
