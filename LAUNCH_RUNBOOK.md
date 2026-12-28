# Testing Runbook — from repo to real groups

The app runs from your laptop (`npm run dev` serves the site **and** the restaurant-pick API, `/api/pick`) or on Netlify's free tier for a link that works while your laptop is off. Work top to bottom; stop at whichever level of testing you need.

| Level | What you get | Keys needed | Who can test |
|---|---|---|---|
| 1. Demo mode | Full flow, fake restaurant | None | You, in one browser |
| 2. Real mode | Real restaurants, shared sessions | Firebase + Google Places | Anyone with the link who can reach your laptop |
| 3. Phones on your Wi-Fi | Real mode on real phones | Same as 2 | People in the room |
| 4. Friends anywhere | Real mode over a free tunnel | Same as 2 | Anyone, while your laptop runs |
| 4b. Friends anywhere, always on | Real mode on Netlify (free tier) | Same as 2 | Anyone, any time |

## 1. Get the code and check it works (5 min, no keys)
```bash
git clone https://github.com/prgjoshi/pick-the-spot-app.git   # first time only
cd pick-the-spot-app
git checkout main && git pull origin main
cd web
npm install
npm test && npm run build && npm run test:e2e   # first e2e run: npx playwright install chromium
npm run dev                                     # http://localhost:5173
```
All three test commands should pass (GitHub runs them on every push too). Then in the browser: create a session → open the share link in a second tab → submit prefs → back to the status tab → **Get the pick** → see the ticket → **Rate the meal**. You'll get "Demo Trattoria": that's demo mode working.

## 2. Real mode: Firebase + Google Places (12 min, one time)

**Firebase / Firestore** (stores sessions so different devices see the same group)
1. https://console.firebase.google.com → **Add project** (name: `pick-the-spot`; Analytics off).
2. **Build → Firestore Database → Create database** → production mode → nearest region.
3. **Rules** tab → paste the contents of `web/firestore.rules` → **Publish**.
4. Project settings (gear) → **Your apps → Web app (</>)** → register → copy `apiKey`, `projectId`, `appId`.

**Google Places** (real restaurants)
1. https://console.cloud.google.com → select the SAME project Firebase created.
2. **APIs & Services → Enable APIs** → enable **Places API (New)** and **Geocoding API**.
3. **Credentials → Create credentials → API key.**
4. ⚠️ **Restrict it**: API restrictions → only Places API (New) + Geocoding API. Set a budget alert in Billing while you're there.

**Put the keys in `web/.env`** (copy from `web/.env.example`; `.env` is git-ignored, never commit it)
```
VITE_FIREBASE_API_KEY=<apiKey>
VITE_FIREBASE_PROJECT_ID=<projectId>
VITE_FIREBASE_APP_ID=<appId>
GOOGLE_PLACES_API_KEY=<places key>
```
Restart `npm run dev`. Create a session for a real neighborhood → **Get the pick** → a real restaurant with reasoning should appear. If it says `GOOGLE_PLACES_API_KEY not configured`, the `.env` line is missing or the server wasn't restarted.

If it says `Google Places rejected the request: …`, Google's own reason follows. The usual ones:
- *has not been used in project … or it is disabled*: enable **Places API (New)** in the same Cloud project as the key.
- *Requests from referer … are blocked*: the key has a website (HTTP referrer) restriction. The pick runs on the server, which sends no referrer, so set **Application restrictions → None** and keep only the API restrictions.
- *billing*: add a billing account to the Cloud project (see the note in §4b).

The terminal running `npm run dev` also logs `[api/pick] geocode failed …` when the **Geocoding API** isn't enabled. Picks still work then, but "very close by" never shows and distance stops counting.

The Places key stays on your laptop's server side. Only `VITE_*` values reach the browser.

## 3. Test on phones on the same Wi-Fi
```bash
npm run dev:lan
```
Vite prints a **Network** URL like `http://192.168.1.23:5173`. Open it on any phone on the same Wi-Fi. Share links copied in the app will use that address, so friends in the room can join.

## 4. Test with friends anywhere (free tunnel, no account)
Keep `npm run dev` running, then in a second terminal:
```bash
npx cloudflared tunnel --url http://localhost:5173
```
It prints a public `https://<random>.trycloudflare.com` address. **Open the app through that address** (not localhost) before creating a session, so the share link you copy points at the tunnel. The link works only while your laptop and both commands are running, and the address changes each time you restart the tunnel. (ngrok works too: `ngrok http 5173`.)

## 4b. Always-on link: deploy to Netlify (free tier, ~10 min)
Better than the tunnel for async groups: friends fill in prefs whenever they like (joining stays open 48h), and your laptop can be off. `/api/pick` runs as a Netlify Function (`web/netlify/functions/pick.mjs`, a thin wrapper around `web/api/pick.js`).
1. https://app.netlify.com → **Add new project → Import an existing project** → GitHub → `prgjoshi/pick-the-spot-app`, branch `main`.
2. Leave the build fields as they are: the root `netlify.toml` sets base `web`, the build command, publish dir and functions, and it overrides the UI. (If the build log shows `react-scripts build` or "No config file was defined", it's building a branch without that file.)
3. **Project configuration → Environment variables**, add the same 4 values as `web/.env`:
   - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` (the build reads these)
   - `GOOGLE_PLACES_API_KEY` (only the function reads this)
4. **Deploys → Trigger deploy** (env vars only apply to builds after you add them). The site URL is `https://<name>.netlify.app`; rename it under **Project configuration → Change project name**.

CLI alternative: `npm i -g netlify-cli`, then from the repo root `netlify init`, `netlify env:set …` ×4, `netlify deploy --prod`.

Note: Google requires a billing account (card) on the Cloud project before Places/Geocoding will answer, even though friends-scale usage stays inside the free monthly allowance. Firebase stays on the free Spark plan.

## 5. Run the validation test
Text the link to 3–5 groups (at least 1–2 NOT your friends). The day after each meal, drop the rating link (`/s/<id>/rate`, copyable from the ticket) back in the group chat. Then read the data:
Firestore console → `sessions` → each doc's `events` array is the funnel, and `ratings` holds the post-meal ratings. Completion = members submitted ÷ expectedGroupSize. Rating rate = ratings ÷ members. Watch for the person-#3 die-off.

## Vercel (alternative host)
The app is still Vercel-shaped too (`web/vercel.json`, `web/api/pick.js`). Set the Vercel project's root directory to `web`, add the same four environment variables, and deploy.
