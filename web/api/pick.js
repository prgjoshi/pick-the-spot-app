// Vercel serverless function. POST /api/pick
// Body: { area, date?, time?, members: [{ name, cuisines, priceMin, priceMax, dietary, excludedCuisines }] }
// The Google Places key lives ONLY here (PROJECT_PLAN.md §9 flaw #5).
import { scoreRestaurants } from './_lib/scoring.js';

const KEY = process.env.GOOGLE_PLACES_API_KEY;
const cache = new Map(); // per-lambda-instance memory cache; fine for MVP volume
const TTL = 1000 * 60 * 30;

function cached(key) {
  const hit = cache.get(key);
  return hit && Date.now() - hit.t < TTL ? hit.v : null;
}
const put = (key, v) => cache.set(key, { v, t: Date.now() });

class PlacesError extends Error {}

async function geocode(area) {
  const k = `geo:${area.toLowerCase().trim()}`;
  const hit = cached(k);
  if (hit) return hit;
  const r = await fetch(
    `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(area)}&key=${KEY}`
  );
  const data = await r.json().catch(() => ({}));
  const loc = data.results?.[0]?.geometry?.location;
  if (!loc) {
    // Not fatal: picks still work, but distance scoring goes flat. Most often
    // the Geocoding API isn't enabled on the key (see LAUNCH_RUNBOOK.md §2).
    console.warn(`[api/pick] geocode failed for "${area}": ${data.status || r.status} ${data.error_message || ''}`.trim());
    return null;
  }
  const coords = { latitude: loc.lat, longitude: loc.lng };
  put(k, coords);
  return coords;
}

async function searchRestaurants(area, cuisines) {
  const q = cuisines.length ? `${cuisines.slice(0, 3).join(' or ')} restaurants in ${area}` : `restaurants in ${area}`;
  const k = `places:${q.toLowerCase()}`;
  const hit = cached(k);
  if (hit) return hit;
  const r = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': KEY,
      'X-Goog-FieldMask':
        'places.displayName,places.formattedAddress,places.types,places.rating,places.userRatingCount,places.priceLevel,places.location,places.regularOpeningHours,places.servesVegetarianFood',
    },
    body: JSON.stringify({ textQuery: q, maxResultCount: 20 }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || data.error) {
    // Surface Google's reason (API disabled, billing off, key restricted by
    // referrer, …) instead of letting it look like "no restaurants matched".
    const reason = data.error?.message || `HTTP ${r.status}`;
    throw new PlacesError(`Google Places rejected the request: ${reason}`);
  }
  const places = data.places || [];
  if (places.length) put(k, places); // never cache an empty answer
  return places;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!KEY) return res.status(500).json({ error: 'GOOGLE_PLACES_API_KEY not configured' });
  try {
    const { area, date, time, members } = req.body || {};
    if (!area || !members?.length) return res.status(400).json({ error: 'area and members required' });
    const allCuisines = [...new Set(members.flatMap((m) => m.cuisines || []))];
    const [coords, places] = await Promise.all([geocode(area), searchRestaurants(area, allCuisines)]);
    const scored = scoreRestaurants(places, members, coords, date, time);
    if (!scored.length) {
      return res.status(200).json({
        pick: null,
        message: "No spot cleared the group's filters — try widening cuisines or price range.",
      });
    }
    return res.status(200).json({ pick: scored[0], alternatives: scored.slice(1, 3) });
  } catch (e) {
    if (e instanceof PlacesError) {
      console.error(`[api/pick] ${e.message}`);
      return res.status(502).json({ error: e.message });
    }
    return res.status(500).json({ error: 'Pick generation failed', detail: String(e.message || e) });
  }
}
