# Pick the Spot — Web MVP (validation build)

Async group restaurant picking via shareable link. This folder is the live app. Project rules and architecture notes are in [`../CLAUDE.md`](../CLAUDE.md); the testing walkthrough is in [`../LAUNCH_RUNBOOK.md`](../LAUNCH_RUNBOOK.md).

## Run locally (demo mode — zero keys needed)
```bash
npm install
npm run dev          # http://localhost:5173
```
Demo mode stores sessions in `localStorage` (same-browser only) and returns a mocked pick. The full flow — create → share → submit prefs → status → ticket → rate — is testable in two tabs.

## Test before every commit
```bash
npm test             # rating logic unit tests (plain node)
npm run build        # must stay clean
npm run test:e2e     # Playwright: full flow in demo mode against a production build
```
- First e2e run on a machine: `npx playwright install chromium`.
- Already have Chrome? `PW_CHROMIUM_PATH=/path/to/chrome npm run test:e2e` skips the download.
- The e2e tests force demo mode even if you have a local `.env`, so they never touch real Firestore or Places.
- GitHub runs all three on every push and pull request (`../.github/workflows/ci.yml`).

## Post-meal ratings (session-scoped, no accounts)
After the pick, the ticket shows **Rate the meal** and **Copy rating link for the group**. The organizer drops `/s/<id>/rate` in the group chat after the meal; each person gives 1–5 stars, says whether they'd go back, and can name a standout dish. The ticket then shows the table's verdict (average stars, would-go-back count, standout dishes).

- **Storage:** `session.ratings[memberId]` on the same session doc, keyed by device identity, so re-rating edits in place.
- **Window:** joining still closes after 48h, but the ticket and ratings stay open for `RATING_WINDOW_DAYS` (14, in `src/lib/constants.js`) after the pick ran.
- **Events:** `rating_link_copied`, `rating_link_opened`, `rating_submitted`, `rating_updated`. Rating rate = ratings ÷ members.
- **Code:** pure logic in `src/lib/ratings.js` (tested by `npm test`), write path `submitRating` in `src/lib/store.js`, UI in `src/pages/Rate.jsx` and `src/components/RatingSummary.jsx`.
- **Not yet:** ratings don't feed the scoring engine. That needs a way to recognize the same group across sessions, which the no-accounts model doesn't have yet.

## Real mode (cross-device + real restaurants)
1. Create a Firebase project → enable Firestore → copy web config into `.env` (`VITE_FIREBASE_*`, see `.env.example`).
2. Get a Google Places API key (restrict it!) → add `GOOGLE_PLACES_API_KEY` to the same `.env`. Never give it a `VITE_` prefix; those values ship to the browser.
3. Restart `npm run dev`. The Vite server runs `api/pick.js` locally at `/api/pick` (see `vite.config.js`), so no Vercel CLI is needed.
4. Phones on your Wi-Fi: `npm run dev:lan`. Friends elsewhere: `npx cloudflared tunnel --url http://localhost:5173` (details in the runbook).

Always-on link: deploy to Netlify's free tier (root `netlify.toml` sets base `web`; `netlify/functions/pick.mjs` wraps `api/pick.js`). Steps in `LAUNCH_RUNBOOK.md` §4b. The code is still deployable to Vercel too (`vercel.json`, root directory `web`).

## Firestore rules (MVP)
Sessions are open documents keyed by unguessable nanoid — link possession = access. Lock down further post-validation. The rules to publish in the Firebase console live in `firestore.rules`:
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /sessions/{id} { allow read, write: if true; }
  }
}
```
