# Pick the Spot — Web MVP (validation build)

Async group restaurant picking via shareable link. See `../PROJECT_PLAN.md` for the full plan, settled decisions, and phase checklist.

## Run locally (demo mode — zero keys needed)
```bash
npm install
npm run dev
```
Demo mode stores sessions in `localStorage` (same-browser only) and returns a mocked pick. The full flow — create → share → submit prefs → status → ticket — is testable in two tabs.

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
