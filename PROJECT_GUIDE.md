# KrikBuzz Live — frontend and route guide

## 1. Scope

This checkout is the **web client** for KrikBuzz Live, built with React 19, Vite, React Router, Redux Toolkit, Axios, and CSS/Tailwind. The backend is a separate service and is not present in this repository. This guide documents the frontend integration contract; backend behavior such as database writes, role enforcement, simulator scheduling, AI moderation, grounded answers, and WebSocket replay must be verified in the backend project.

## 2. Configure and run

1. Start the backend. The default Vite proxy expects HTTP and WebSocket services at `127.0.0.1:8000`.
2. If `.env` does not already exist, copy `.env.sample` to `.env`. Preserve an existing `.env` and change only the values you need.
3. Install and start the client:

   ```powershell
   npm install
   if (-not (Test-Path .env)) { Copy-Item .env.sample .env }
   npm run dev
   ```

4. Open `http://localhost:5173`. Use `/match/demo` to open the demo match.

### Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/api` | Axios API base. API calls append routes such as `/matches` and `/auth/login`. |
| `VITE_API_PROXY_TARGET` | `http://127.0.0.1:8000` | HTTP target for Vite's development `/api` proxy. |
| `VITE_WS_PROXY_TARGET` | `ws://127.0.0.1:8000` | WebSocket target for Vite's development `/ws` proxy. |
| `VITE_WS_URL` | Empty; same-origin `/ws` | Optional direct WebSocket URL. The client appends `matchId` and the last-seen `since` sequence. |

The Vite proxy variables affect development only. For a separate deployed frontend and backend, configure the API base and WebSocket URL for the deployed services. Cookie-based sessions require the backend to allow the exact frontend origin with credentials and compatible cookie attributes. The browser client stores a returned bearer access token in `sessionStorage` and adds it to API requests; it also sends cookies for backends that use HTTP-only cookie sessions.

The PWA service worker requires HTTPS in deployment; browsers also allow it on `localhost`.

## 3. Browser routes

| Path | Page | Behavior |
| --- | --- | --- |
| `/` | Match lobby | Loads `GET /matches`, highlights the first live match (or first available fixture), and links to a match centre. |
| `/match/:matchId` | Match centre | Loads match and ball state, connects to `/ws`, and exposes commentary, predictions, chat, leaderboard, and Ask the Match. |
| `/login` | Sign in | Posts email/password to `/auth/login`, stores a returned token, loads the user if needed, and returns the visitor to the originally requested page. |
| `/signup` | Create account | Posts `{ username, email, password }` to `/auth/signup`, then signs in through `/auth/login`. |
| `/profile` | Profile and account settings | Requires authentication; supports password changes, confirmed account deletion, and logout. |
| `/admin` | Admin dashboard | Requires authentication and `user.role === "admin"`; shows match details and the admin-only demo simulator action. The API also enforces admin role for simulation. |

Unknown paths redirect to `/`. Protected pages return to the originally requested path after sign-in.

## 4. HTTP API routes used

`VITE_API_BASE_URL` is prepended to each path below. With its default `/api`, for example, `/matches` calls `GET /api/matches`.

| Method and path | Frontend use | Request/response behavior |
| --- | --- | --- |
| `GET /health` | Backend health check; not polled by the UI | Expected backend response: `{ "status": "ok" }`. |
| `GET /matches` | Lobby | Reads the match list. |
| `GET /matches/:matchId` | Match centre | Reads match metadata, innings score, open prediction over, and latest ball sequence. |
| `GET /matches/:matchId/balls?since=:seq` | Match centre | Reads balls after a sequence cursor; the UI merges/deduplicates by sequence. Initial page load requests a recent window, then the WebSocket resumes at the newest loaded sequence. |
| `GET /matches/:matchId/predictions` | Prediction history | Authenticated fans' prediction history and scoring state. |
| `POST /matches/:matchId/predictions` | Submit a prediction | Sends `{ innings, over, bucket }`, where bucket is `0-5`, `6-10`, or `11+`. The server is responsible for locking and one-pick enforcement. A `409` is shown as an already-submitted prediction. |
| `GET /matches/:matchId/leaderboard` | Leaderboard panel | Reads ranked fan totals and exact hits. |
| `GET /matches/:matchId/chat?limit=150` | Chat panel | Loads recent messages for signed-in users. |
| `POST /matches/:matchId/chat` | Send chat | Sends `{ text }`. The server enforces rate limits and moderation; the UI shows returned errors (including rate-limit/moderation errors). |
| `POST /matches/:matchId/ask` | Ask the Match | Sends `{ question }` and displays the backend's `{ answer }`, including a refusal when stored data cannot answer. The UI does not calculate or invent statistics. |
| `GET /auth/current-user` | Session bootstrap | Restores the signed-in user on app load; a `401` means no active session. |
| `POST /auth/signup` | Sign-up | Sends `{ username, email, password }`. |
| `POST /auth/login` | Sign-in | Sends `{ email, password }`; a returned `{ token, user }` is accepted. |
| `POST /auth/refresh-token` | Session refresh | Attempted by the Axios client after an eligible `401`; a refreshed token is stored when returned. |
| `POST /auth/logout` | Navbar and profile logout | Ends the backend session and clears the tab-scoped token on success. |
| `POST /auth/reset-password` | Profile security settings | Sends `{ email, oldPassword, newPassword }` to change the signed-in user's password. |
| `DELETE /auth/delete-account` | Profile danger zone | Deletes the authenticated account; the UI requires the user to type `DELETE` first and clears local auth state on success. |
| `POST /matches/:matchId/simulate` | Admin dashboard | Admin-only; the current backend supports `demo` and adds one simulator delivery. The UI refreshes match details after a successful request. |

The API client accepts direct JSON and a response body wrapped in `data`. Failed requests are surfaced in page/panel error states rather than replaced with sample match data.

## 5. WebSocket and live score flow

The browser connects to `/ws?matchId=<id>&since=<last-seq>`. `src/lib/websocket.js` creates the URL and reconnect backoff. On first match load, `MatchCenter` fetches match state and a recent ball window, records the last sequence, then opens the socket with that cursor. A reconnect sends the last processed sequence again; the backend must replay later balls in sequence before live delivery.

For each `ball` event, the client:

1. Merges the ball by `seq` so replayed or duplicate events do not duplicate commentary.
2. Applies the ball's score snapshot to the current innings, including during initial REST catch-up when match metadata may lag behind the ball feed.
3. Updates the recent-ball display and wicket/boundary feedback.
4. Advances the reconnect cursor.

If the socket is disconnected, a ten-second REST refresh is used as a recovery path. Chat socket batches are merged by message ID. Commentary events update their corresponding ball, and innings-summary events update the AI summary panel.

The server must provide monotonic sequence numbers and compute score totals/legal balls correctly. The client formats overs from legal-ball counts and derives run rate only when the backend does not provide one.

## 6. Feature behavior and boundaries

- **Predictions:** while an over is underway, the client targets the following over, deriving the next target from legal balls played and reconciling it with the backend's `openOver`. It submits that same target with the chosen bucket. At an exact over boundary the upcoming over remains the target until its first legal ball; the target advances after play begins. The backend owns the race-safe lock and scoring (10 points exact, 3 points adjacent); the page refreshes prediction/leaderboard data after relevant events.
- **Account settings:** the profile calls the documented password-reset and account-deletion routes. Account deletion requires the user to type `DELETE`; the frontend clears Redux state and the tab-scoped token after the server confirms deletion.
- **Admin:** `/admin` is displayed only when the current-user response has `role: "admin"`. The match list is read-only; the demo button calls the backend's JWT- and role-protected simulation route. Hiding the route is only a UX guard—the backend remains the authorization boundary.
- **Chat:** guests are prompted to sign in; chat history is requested only for authenticated users. The backend owns the 5-per-10-second limit and AI moderation. The client displays errors returned by the API.
- **Ask the Match:** typed or supported browser speech-recognition questions are sent to `/ask`. Voice input uses `en-IN` and asks immediately after a recognized phrase. Microphone/speech support depends on browser and permission.
- **Commentary and summaries:** the client renders ball commentary and innings summaries delivered by the backend. It does not generate AI output locally.
- **Wicket alerts:** the scoreboard toggle requests browser notification permission and can show an in-page browser notification while the tab is hidden and the match page remains open. This is not a server push subscription; background push requires backend push infrastructure and a subscription flow.
- **Offline scorecard:** the service worker caches the app shell, static assets, successful same-origin match list/detail/ball GETs, and serves cached public match data when offline. The scorecard is read-only offline; predictions, chat, Ask, leaderboard refresh, and live delivery still require a connection. Cached scores may be stale, and an offline notice is shown when a cached score response is used.

## 7. Source tree

Generated `node_modules/` and `dist/` are omitted.

```text
krikbuzzlivefrontend/
├── .env.sample                         # Local API/WebSocket configuration example
├── .github/
│   └── modernize/.runtime/agent-hooks/
│       ├── sendTelemetry.ps1
│       ├── sendTelemetry.sh
│       └── telemetrySender.path
├── .gitignore
├── .tsupgrader/runtime-validation/      # Validation workflow artifacts
│   ├── eval-plan.json
│   └── standalone-result.json
├── components.json                      # UI component generator configuration
├── eslint.config.js                     # ESLint rules
├── index.html                           # HTML entry point, metadata, PWA manifest link
├── jsconfig.json                        # JavaScript path aliases
├── package.json                         # Scripts and frontend dependencies
├── package-lock.json
├── public/
│   ├── favicon.svg
│   ├── icons.svg
│   ├── manifest.webmanifest             # Installable PWA metadata
│   └── service-worker.js                # App shell and offline match-data cache
├── src/
│   ├── App.jsx                          # Redux/router setup, auth bootstrap and page routes
│   ├── App.css                          # App components, match centre, responsive styles
│   ├── index.css                        # Global styles, theme tokens and accessibility motion rules
│   ├── main.jsx                         # React mount and service-worker registration
│   ├── assets/
│   │   ├── hero.png
│   │   ├── react.svg                    # Starter asset
│   │   └── vite.svg                     # Starter asset
│   ├── components/
│   │   ├── Navbar.jsx                   # Main navigation and sign-out
│   │   ├── match-center/
│   │   │   ├── MatchInsights.jsx        # Innings summaries and typed/voice Ask
│   │   │   ├── MatchPanels.jsx          # Commentary, chat, leaderboard and picks panels
│   │   │   ├── PredictionCard.jsx       # Current-over prediction UI
│   │   │   ├── Scoreboard.jsx           # Score, run rate, batters and recent balls
│   │   │   └── match-data.js            # Match/ball/chat normalization and display helpers
│   │   └── ui/
│   │       ├── button.jsx               # Shared button component
│   │       └── toast.jsx                # Toast primitives
│   ├── lib/
│   │   ├── api.js                       # Axios, token/cookie auth, refresh and errors
│   │   ├── api.test.js                  # Bearer header and sign-out token tests
│   │   ├── auth.js                      # Current-user/session lookup
│   │   ├── permissions.js               # Frontend admin-role display guard
│   │   ├── permissions.test.js          # Admin-role guard test
│   │   ├── utils.js                     # Shared class-name helper export
│   │   └── websocket.js                 # WebSocket URL and retry timing
│   ├── pages/
│   │   ├── AuthPage.jsx                 # Sign-in and sign-up forms
│   │   ├── AdminPage.jsx                # Admin match details and demo simulator control
│   │   ├── MatchCenter.jsx              # Live match data orchestration and page layout
│   │   ├── MatchLobby.jsx                # Match list and featured fixture
│   │   └── ProfilePage.jsx              # User profile and logout
│   └── store/
│       ├── authSlice.js                 # Signed-in user state
│       ├── store.js                     # Redux store
│       └── themeSlice.js                # Theme preference state
├── vite.config.js                       # Dev server, API/WebSocket proxies, aliases
├── vercel.json                          # Deep-link rewrites for React routes on Vercel
├── README.md                            # Project intro and quick start
└── PROJECT_GUIDE.md                     # Routes, flows, configuration and this tree
```

## 8. Validation and known limits

- `npm test` runs the Vitest tests, including the admin-role guard in `src/lib/permissions.test.js`.
- `npm run build` creates the production bundle.
- The repository-wide `npm run lint` currently reports four existing issues in `src/components/ui/toast.jsx` (an unused React import and three Fast Refresh export warnings). The changed files were linted separately.
- This frontend repository does not prove backend load capacity, Redis fan-out, admin authorization, AI safety, data persistence, or the backend's 50-client latency. Those need backend/integration/load tests.
