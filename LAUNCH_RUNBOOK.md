# Launch Runbook — from repo to live link (~25 min)

Every decision is already made. Just execute top to bottom.

## 1. Get the latest code (1 min)
The web MVP now lives in `web/` on GitHub `main`.
```bash
cd ~/pick-the-spot-app/pick-the-spot-app   # your local clone
git pull origin main
```

## 2. Sanity-check locally in demo mode (2 min — no keys)
```bash
cd web && npm install && npm run dev
```
Open http://localhost:5173 → create a session → open the share link in a second tab → submit prefs → back to status tab → Get the pick → see the ticket → tap "Rate the meal" and submit a rating. If that works, the flow works.

## 3. Firebase / Firestore (7 min)
1. https://console.firebase.google.com → **Add project** (name: `pick-the-spot`; Analytics off).
2. Left nav → **Build → Firestore Database → Create database** → production mode → nearest region.
3. **Rules** tab → paste contents of `web/firestore.rules` → Publish.
4. Project settings (gear) → **Your apps → Web app (</>)** → register → copy the config values.
5. Create `web/.env` from `web/.env.example` and fill:
   - `VITE_FIREBASE_API_KEY` ← apiKey
   - `VITE_FIREBASE_PROJECT_ID` ← projectId
   - `VITE_FIREBASE_APP_ID` ← appId

## 4. Google Places key (5 min)
1. https://console.cloud.google.com → select the SAME project Firebase created.
2. **APIs & Services → Enable APIs** → enable **Places API (New)** and **Geocoding API**.
3. **Credentials → Create credentials → API key.**
4. ⚠️ **Restrict it**: API restrictions → only Places API (New) + Geocoding API. (It never ships to browsers — it lives only in the Vercel function — but restrict anyway.)

## 5. Deploy to Netlify — free, no card (5 min)
Netlify is the default host for the friends/validation test. `/api/pick` runs as a Netlify Function (`web/netlify/functions/pick.mjs`, a thin wrapper around `web/api/pick.js`).
1. Push this branch to GitHub.
2. https://app.netlify.com → **Add new project → Import an existing project** → pick the repo and the branch that has the root `netlify.toml` (`deploy/netlify` until it's merged to `main`).
3. Leave the build fields as they are: the root `netlify.toml` sets base `web`, the build command, publish dir and functions, and it overrides the UI. (If Netlify logs `react-scripts build` or "No config file was defined", it's building the wrong branch.)
4. **Site configuration → Environment variables**, add all 4:
   - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` (the build reads these)
   - `GOOGLE_PLACES_API_KEY` (only the function reads this)
5. **Deploys → Trigger deploy** (env vars only apply to builds after you add them). The site URL is `https://<name>.netlify.app`.

CLI alternative: `npm i -g netlify-cli`, `cd web`, `netlify init`, `netlify env:set …` ×4, `netlify deploy --prod`.

Note: Google requires a billing account (card) on the Cloud project before Places/Geocoding will answer, even though friends-scale usage stays inside the free monthly allowance. Firebase itself stays on the free Spark plan.

## 5b. Alternative: deploy to Vercel (5 min)
```bash
npm i -g vercel
cd web
vercel            # link/create project; accept defaults
vercel env add GOOGLE_PLACES_API_KEY      # paste the Places key
vercel env add VITE_FIREBASE_API_KEY      # paste Firebase apiKey
vercel env add VITE_FIREBASE_PROJECT_ID
vercel env add VITE_FIREBASE_APP_ID
vercel --prod
```
(Dashboard alternative: import the GitHub repo, set **Root Directory = `web`**, add the same 4 env vars.)

## 6. Verify the Phase 2 checkpoint (3 min)
On your phone (not localhost): create a real session for a real neighborhood → submit prefs from a second device → Get the pick → confirm a real restaurant appears with sane reasoning.

## 7. Phase 4 — the actual test
Text the link to 3–5 groups (at least 1–2 NOT your friends). The day after each meal, drop the rating link (`/s/<id>/rate`, copyable from the ticket) back in the group chat. Then read the data:
Firestore console → `sessions` → each doc's `events` array is the funnel, and `ratings` holds the post-meal ratings. Completion = members submitted ÷ expectedGroupSize. Rating rate = ratings ÷ members. Watch for the person-#3 die-off.
