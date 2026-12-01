# Pick the Spot — Web MVP (validation build)

Async group restaurant picking via shareable link. See `../PROJECT_PLAN.md` for the full plan, settled decisions, and phase checklist.

## Run locally (demo mode — zero keys needed)
```bash
npm install
npm run dev
```
Demo mode stores sessions in `localStorage` (same-browser only) and returns a mocked pick. The full flow — create → share → submit prefs → status → ticket → rate — is testable in two tabs.

## Post-meal ratings (session-scoped, no accounts)
After the pick, the ticket shows **Rate the meal** and **Copy rating link for the group**. The organizer drops `/s/<id>/rate` in the group chat after the meal; each person gives 1–5 stars, says whether they'd go back, and can name a standout dish. The ticket then shows the table's verdict (average stars, would-go-back count, standout dishes).

- **Storage:** `session.ratings[memberId]` on the same session doc, keyed by device identity, so re-rating edits in place.
- **Window:** joining still closes after 48h, but the ticket and ratings stay open for `RATING_WINDOW_DAYS` (14, in `src/lib/constants.js`) after the pick ran.
- **Events:** `rating_link_copied`, `rating_link_opened`, `rating_submitted`, `rating_updated`. Rating rate = ratings ÷ members.
- **Code:** pure logic in `src/lib/ratings.js` (tested by `npm test`), write path `submitRating` in `src/lib/store.js`, UI in `src/pages/Rate.jsx` and `src/components/RatingSummary.jsx`.
- **Not yet:** ratings don't feed the scoring engine. That needs a way to recognize the same group across sessions, which the no-accounts model doesn't have yet.

## Real mode (cross-device + real restaurants)
1. Create a Firebase project → enable Firestore → copy web config into `.env` (`VITE_FIREBASE_*`).
2. Get a Google Places API key (restrict it!) → set `GOOGLE_PLACES_API_KEY` in Vercel env.
3. `vercel deploy` from this `web/` directory (set it as the project root in Vercel).

## Firestore rules (MVP)
Sessions are open documents keyed by unguessable nanoid — link possession = access. Lock down further post-validation.
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /sessions/{id} { allow read, write: if true; }
  }
}
```
