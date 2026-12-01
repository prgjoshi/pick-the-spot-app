// Ported from server/services/scoringService.js (validated original logic).
// v1.1 plan change: dietary needs beyond vegetarian are SOFT signals — Places
// data can't support hard filters for vegan/GF/halal/kosher, so we caveat
// honestly in the reasoning instead of pretending (see PROJECT_PLAN.md §2).

const WEIGHTS = { cuisine: 0.35, price: 0.25, distance: 0.2, rating: 0.1, availability: 0.1 };
const MAX_RADIUS_KM = 10;
const BAYES_C = 50;
const GLOBAL_MEAN_RATING = 4.2;

export const CUISINE_TYPE_MAP = {
  italian_restaurant: 'Italian', mexican_restaurant: 'Mexican',
  chinese_restaurant: 'Chinese', japanese_restaurant: 'Japanese',
  american_restaurant: 'American', thai_restaurant: 'Thai',
  indian_restaurant: 'Indian', mediterranean_restaurant: 'Mediterranean',
  french_restaurant: 'French', korean_restaurant: 'Korean',
  sushi_restaurant: 'Japanese', pizza_restaurant: 'Italian',
  burger_restaurant: 'American',
};

const PRICE_LEVEL_MAP = {
  PRICE_LEVEL_FREE: 1, PRICE_LEVEL_INEXPENSIVE: 1,
  PRICE_LEVEL_MODERATE: 2, PRICE_LEVEL_EXPENSIVE: 3, PRICE_LEVEL_VERY_EXPENSIVE: 4,
};

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const getPlaceCuisines = (p) => (p.types || []).map((t) => CUISINE_TYPE_MAP[t]).filter(Boolean);

function isExcludedByCuisine(place, prefs) {
  const pc = getPlaceCuisines(place);
  if (pc.length === 0) return false;
  return prefs.some((p) => p.excludedCuisines?.length > 0 && pc.every((c) => p.excludedCuisines.includes(c)));
}

// The one HARD dietary filter we keep: servesVegetarianFood === false is real
// Places data, so blocking on it is honest (unlike vegan/GF, which it lacks).
function isVegetarianBlocked(place, prefs) {
  return prefs.some((p) => p.dietary?.includes('Vegetarian')) && place.servesVegetarianFood === false;
}

function isOpenAtTime(place, sessionDate, sessionTime) {
  if (!sessionTime || !sessionDate) return true;
  if (!place.regularOpeningHours?.periods?.length) return true;
  const [h, m] = sessionTime.split(':').map(Number);
  const date = new Date(sessionDate + 'T12:00:00');
  const dayOfWeek = date.getDay();
  const reqMin = h * 60 + (m || 0);
  return place.regularOpeningHours.periods.some((period) => {
    if (period.open?.day !== dayOfWeek) return false;
    const openMin = period.open.hour * 60 + (period.open.minute ?? 0);
    if (!period.close) return reqMin >= openMin;
    const closeMin = period.close.hour * 60 + (period.close.minute ?? 0);
    if (closeMin < openMin) return reqMin >= openMin || reqMin < closeMin; // overnight
    return reqMin >= openMin && reqMin < closeMin;
  });
}

function cuisineScore(place, prefs) {
  const withPrefs = prefs.filter((p) => p.cuisines?.length > 0);
  if (withPrefs.length === 0) return 0.5;
  const pc = getPlaceCuisines(place);
  if (pc.length === 0) return 0.3;
  return withPrefs.filter((p) => p.cuisines.some((c) => pc.includes(c))).length / withPrefs.length;
}

function priceScore(place, prefs) {
  if (!prefs.length) return 0.5;
  const lvl = PRICE_LEVEL_MAP[place.priceLevel] ?? null;
  if (lvl === null) return 0.5;
  return prefs.filter((p) => lvl >= (p.priceMin ?? 1) && lvl <= (p.priceMax ?? 4)).length / prefs.length;
}

function distanceScore(place, coords) {
  if (!coords || !place.location) return 0.5;
  const km = haversineKm(place.location.latitude, place.location.longitude, coords.latitude, coords.longitude);
  return Math.max(0, 1 - km / MAX_RADIUS_KM);
}

function ratingScore(place) {
  if (!place.rating) return 0.5;
  const N = place.userRatingCount ?? 0;
  const adjusted = (BAYES_C * GLOBAL_MEAN_RATING + N * place.rating) / (BAYES_C + N);
  return (adjusted - 1) / 4;
}

function buildReasoning(c, p, d, r, a, timeSet, softDietary) {
  const parts = [];
  if (c >= 0.8) parts.push('great cuisine match for your group');
  else if (c >= 0.5) parts.push('matches some cuisine preferences');
  else if (c < 0.3) parts.push('cuisine is a stretch for your group');
  if (p >= 0.8) parts.push("fits everyone's budget");
  else if (p < 0.4) parts.push("outside some members' price range");
  if (d >= 0.8) parts.push('very close by');
  if (r >= 0.8) parts.push('highly rated');
  if (timeSet && a === 1.0) parts.push('open at your session time');
  let text = parts.length ? parts.join(', ') : 'a balanced choice for your group';
  // Honest soft-dietary caveat (v1.1)
  if (softDietary.length) {
    text += `. Heads up: ${softDietary.join(', ')} needs in your group — menus likely have options, but verify before you go`;
  }
  return text;
}

export function scoreRestaurants(places, prefs, coords, sessionDate, sessionTime) {
  if (!prefs?.length) return [];
  const timeSet = !!(sessionDate && sessionTime);
  const SOFT = ['Vegan', 'Gluten-Free', 'Dairy-Free', 'Nut-Free', 'Halal', 'Kosher'];
  const softDietary = [...new Set(prefs.flatMap((p) => p.dietary || []).filter((d) => SOFT.includes(d)))];

  return places
    .map((place) => {
      if (isVegetarianBlocked(place, prefs)) return null;
      if (isExcludedByCuisine(place, prefs)) return null;
      const c = cuisineScore(place, prefs);
      const p = priceScore(place, prefs);
      const d = distanceScore(place, coords);
      const r = ratingScore(place);
      const a = timeSet ? (isOpenAtTime(place, sessionDate, sessionTime) ? 1 : 0) : 1;
      const groupScore = Math.round(
        (c * WEIGHTS.cuisine + p * WEIGHTS.price + d * WEIGHTS.distance + r * WEIGHTS.rating + a * WEIGHTS.availability) * 100
      );
      return {
        name: place.displayName?.text || place.name || 'Unknown',
        address: place.formattedAddress || '',
        cuisine: getPlaceCuisines(place)[0] || 'Restaurant',
        rating: place.rating || null,
        ratingCount: place.userRatingCount || null,
        priceLevel: PRICE_LEVEL_MAP[place.priceLevel] || null,
        score: groupScore,
        reasoning: buildReasoning(c, p, d, r, a, timeSet, softDietary),
      };
    })
    .filter((x) => x && x.score >= 30)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
}
