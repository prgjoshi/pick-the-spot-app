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
First run of e2e on a machine: `npx playwright install chromium`.

**Demo mode vs real mode:** with no `VITE_FIREBASE_*` vars, sessions live in `localStorage` (same browser only) and `/api/pick` is mocked. With `web/.env` filled (see `.env.example`), the app uses Firestore and the Vercel function `/api/pick` (needs `GOOGLE_PLACES_API_KEY`, server-side only). `/api/*` only runs under `netlify dev`/`vercel dev` or on those hosts, not `npm run dev`.

## Architecture
- `src/lib/store.js` — the only data interface. Two adapters (Firestore / localStorage) behind `adapter.create/get/update`. Every write is a read-modify-write of the whole session doc via `adapter.update(id, fn)`.
- `src/lib/identity.js` — device identity (`pts_member_id` in localStorage). No accounts, by design.
- `src/lib/ratings.js` — pure rating logic (window, cleaning, validation, summary). Keep it free of React/storage so `npm test` can run it in node.
- `src/pages/` — `Landing`, `Create`, `Join` (`/s/:id`), `Status` (`/s/:id/result`), `Ticket` (result card), `Rate` (`/s/:id/rate`).
- `api/pick.js` + `api/_lib/scoring.js` — pick function (Vercel format; `netlify/functions/pick.mjs` wraps it for Netlify, the default host for testing): geocode + Places text search + Bayesian group scoring. The Places key must never reach client code.

## Session doc shape (Firestore `sessions/{id}`)
`name, area, date, time, expectedGroupSize, organizerToken, createdAt, expiresAt, members{memberId→prefs}, result{pick, alternatives, generatedAt}, ratings{memberId→{name, stars, wouldReturn, dish, ratedAt}}, events[]`

## Rules that matter
- **Never write `undefined` into a session doc** — Firestore `setDoc` rejects it. Normalize inputs (see `cleanRating`).
- **Instrument every new step** with an event via `logEvent` or inside the `adapter.update` call. The `events` array is the validation funnel.
- Joining closes 48h after creation (`SESSION_TTL_HOURS`); ratings stay open 14 days after the pick (`RATING_WINDOW_DAYS`). Pages render the result **before** the expiry check.
- Dietary: only Vegetarian is a hard filter (real Places data). Everything else is a soft caveat in the reasoning text — don't promise hard filters.
- Firestore rules are intentionally open (link possession = access) for the MVP. Don't tighten without discussing.
- Keep changes small and in the existing style; run `npm test`, `npm run build`, and `npm run test:e2e` before committing.
