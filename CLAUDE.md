# Pick the Spot — notes for Claude Code

Group restaurant picker, in **validation phase** (not launch). The live product is the async web MVP in `web/`. Everything else at the repo root (`PickTheSpotApp.js`, `src/`, `mobile/`, `server/`) is the older auth-based web/mobile build — reference only, don't extend it.

## Run and test (all from `web/`)
```bash
cd web
npm install
npm run dev          # http://localhost:5173 — demo mode if no .env (no keys needed)
npm test             # unit tests for rating logic (plain node, fast)
npm run test:e2e     # Playwright: full create → join → pick → rate flow in demo mode
npm run build        # must stay clean before any commit
```
First run of e2e on a machine: `npx playwright install chromium`. If the download is blocked, point at an existing Chrome: `PW_CHROMIUM_PATH=/path/to/chrome npm run test:e2e`.

Don't run `npm install`/`npm start` at the repo root: the root `package.json` is the legacy Create React App build.

**Demo mode vs real mode:** with no `VITE_FIREBASE_*` vars, sessions live in `localStorage` (same browser only) and `/api/pick` is mocked. With `web/.env` filled (see `.env.example`), the app uses Firestore and `/api/pick` (needs `GOOGLE_PLACES_API_KEY` in the same `.env`, server-side only). The `localApi` plugin in `vite.config.js` serves `api/*.js` from `npm run dev` and `vite preview`, so no Vercel CLI is needed. If you add a new `api/` handler, register it in that plugin's `routes`.

**Hosting:** testing happens locally, on phones via `npm run dev:lan`, via a cloudflared/ngrok tunnel, or on Netlify's free tier for an always-on link (see `LAUNCH_RUNBOOK.md`). The root `netlify.toml` sets base `web`; `web/netlify/functions/pick.mjs` wraps `api/pick.js` for Netlify. Keep `api/` handlers in Vercel's `(req, res)` style so all three (Vite plugin, Netlify wrapper, Vercel) keep sharing them; a new handler needs a Netlify wrapper too.

## Architecture
- `src/lib/store.js` — the only data interface. Two adapters (Firestore / localStorage) behind `adapter.create/get/update`. Every write is a read-modify-write of the whole session doc via `adapter.update(id, fn)`.
- `src/lib/identity.js` — device identity (`pts_member_id` in localStorage). No accounts, by design.
- `src/lib/ratings.js` — pure rating logic (window, cleaning, validation, summary). Keep it free of React/storage so `npm test` can run it in node.
- `src/pages/` — `Landing`, `Create`, `Join` (`/s/:id`), `Status` (`/s/:id/result`), `Ticket` (result card), `Rate` (`/s/:id/rate`).
- `api/pick.js` + `api/_lib/scoring.js` — pick API (Vercel-style handler, served locally by Vite and on Netlify via `netlify/functions/pick.mjs`): geocode + Places text search + Bayesian group scoring. The Places key must never reach client code.

## Session doc shape (Firestore `sessions/{id}`)
`name, area, date, time, expectedGroupSize, organizerToken, createdAt, expiresAt, members{memberId→prefs}, result{pick, alternatives, generatedAt}, ratings{memberId→{name, stars, wouldReturn, dish, ratedAt}}, events[]`

## Rules that matter
- **Never write `undefined` into a session doc** — Firestore `setDoc` rejects it. Normalize inputs (see `cleanRating`).
- **Instrument every new step** with an event via `logEvent` or inside the `adapter.update` call. The `events` array is the validation funnel.
- Joining closes 48h after creation (`SESSION_TTL_HOURS`); ratings stay open 14 days after the pick (`RATING_WINDOW_DAYS`). Pages render the result **before** the expiry check.
- Dietary: only Vegetarian is a hard filter (real Places data). Everything else is a soft caveat in the reasoning text — don't promise hard filters.
- Firestore rules are intentionally open (link possession = access) for the MVP. Don't tighten without discussing.
- Keep changes small and in the existing style; run `npm test`, `npm run build`, and `npm run test:e2e` before committing.
- Scoring changes go in `web/api/_lib/scoring.js`. `SCORING_IMPROVEMENTS.md` and `INFRASTRUCTURE.md` reference the legacy `server/` paths.
- Code comments cite `PROJECT_PLAN.md`, but that file is not in the repo. The settled decisions that matter are the rules above.

## GitHub workflow
- `main` is the version everyone tests from. Don't commit straight to it: branch (`feature/…`, `fix/…`, `docs/…`), push, open a pull request.
- CI (`.github/workflows/ci.yml`) runs `npm test`, `npm run build` and `npm run test:e2e` in `web/` on every push and PR. Merge only when it's green.
- When a change alters how to run or test the app, update `README.md`, `web/README.md` and `LAUNCH_RUNBOOK.md` in the same PR. Full workflow: `CONTRIBUTING.md`.
