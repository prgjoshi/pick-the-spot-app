# Pick the Spot 🍽️

Async group restaurant picking via a shareable link. One person creates a session, friends open the link and add their preferences, and the app picks a restaurant that works for the whole group. After the meal, everyone rates it.

**Status:** validation phase (testing with real groups), not a public launch.

> **The live app is in [`web/`](web/).** Everything else at the repo root (`PickTheSpotApp.js`, `src/`, `mobile/`, `server/`, and the root `package.json`) is the older account-based build. It is kept for reference only. Don't run `npm install` / `npm start` at the root expecting the current app.

## Quick start (no keys needed)

```bash
git clone https://github.com/prgjoshi/pick-the-spot-app.git
cd pick-the-spot-app/web
npm install
npm run dev            # http://localhost:5173
```

With no `.env`, the app runs in **demo mode**: sessions are stored in the browser's `localStorage` (same browser only) and the restaurant pick is mocked. Open the share link in a second tab to walk through create → join → pick → rate.

## Tests (run from `web/`)

| Command | What it checks | Time |
|---|---|---|
| `npm test` | Rating logic unit tests (plain Node) | ~1s |
| `npm run build` | Production build compiles cleanly | ~5s |
| `npm run test:e2e` | Playwright browser test of the full flow in demo mode | ~15s |

First time running e2e on a machine: `npx playwright install chromium`. To use a Chrome you already have instead: `PW_CHROMIUM_PATH=/path/to/chrome npm run test:e2e`.

All three run automatically on GitHub for every push and pull request (see [CI](.github/workflows/ci.yml)).

## Real mode and deployment

Real mode uses Firestore for cross-device sessions and a Vercel function (`web/api/pick.js`) that calls Google Places for real restaurants. Setup and deploy steps are in **[LAUNCH_RUNBOOK.md](LAUNCH_RUNBOOK.md)**. In short:

1. Copy `web/.env.example` to `web/.env` and fill the `VITE_FIREBASE_*` values.
2. Set `GOOGLE_PLACES_API_KEY` in Vercel (server-side only; never in client code).
3. Deploy with Vercel, **Root Directory = `web`**.

Note: `/api/*` only runs under `vercel dev` or on Vercel, not under `npm run dev`.

## Repo layout

```
pick-the-spot-app/
├── web/                    ← LIVE app (Vite + React + Firestore + Vercel function)
│   ├── src/pages/          Landing, Create, Join, Status, Ticket, Rate
│   ├── src/lib/            store.js (data), identity.js, ratings.js, constants.js
│   ├── api/pick.js         Vercel function: geocode + Places + group scoring
│   ├── api/_lib/scoring.js Scoring engine (Bayesian rating, cuisine/price/distance)
│   ├── e2e/                Playwright tests
│   └── firestore.rules
├── .github/                CI workflow and PR template
├── CLAUDE.md               Working notes and rules for Claude Code
├── CONTRIBUTING.md         Branch → PR → merge workflow
├── LAUNCH_RUNBOOK.md       Repo to live link, step by step
├── INFRASTRUCTURE.md       Legacy server infrastructure (Neon/Railway)
├── SCORING_IMPROVEMENTS.md Scoring research and roadmap
└── PickTheSpotApp.js, src/, mobile/, server/, package.json   ← legacy, reference only
```

## Working on it

See **[CONTRIBUTING.md](CONTRIBUTING.md)** for the day-to-day workflow (branches, pull requests, CI) and **[CLAUDE.md](CLAUDE.md)** for the rules that keep the app working (no `undefined` in Firestore writes, event logging for the funnel, expiry windows, dietary filters).
