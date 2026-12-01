// Pure helpers for post-meal ratings. No React, no storage — so they can be
// unit-tested with plain Node (`node web/src/lib/ratings.test.mjs`).
//
// Shape stored on the session doc:
//   session.ratings = { [memberId]: { memberId, name, stars, wouldReturn, dish, ratedAt } }
// Keyed by device memberId (same identity as prefs), so re-rating edits in place.
import { RATING_WINDOW_DAYS, DISH_MAX_LENGTH, NAME_MAX_LENGTH } from './constants.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Is rating open for this session?
 * Opens once a real pick exists; closes RATING_WINDOW_DAYS after the pick ran.
 * @returns {{ open: boolean, reason?: 'no_pick' | 'closed' }}
 */
export function ratingWindow(session, now = Date.now()) {
  const pickedAt = session?.result?.generatedAt;
  if (!session?.result?.pick || !pickedAt) return { open: false, reason: 'no_pick' };
  if (now > pickedAt + RATING_WINDOW_DAYS * DAY_MS) return { open: false, reason: 'closed' };
  return { open: true };
}

/**
 * Normalize raw form input into a storable rating.
 * Never returns `undefined` values — Firestore's setDoc rejects them.
 */
export function cleanRating({ name, stars, wouldReturn, dish } = {}) {
  return {
    name: String(name ?? '').trim().slice(0, NAME_MAX_LENGTH),
    stars: Number(stars),
    wouldReturn: wouldReturn === true ? true : wouldReturn === false ? false : null,
    dish: String(dish ?? '').trim().slice(0, DISH_MAX_LENGTH),
  };
}

/** @returns {string|null} a user-facing error, or null when the rating is valid */
export function validateRating(rating) {
  if (!rating.name) return 'Add your name so the group knows who rated.';
  if (!Number.isInteger(rating.stars) || rating.stars < 1 || rating.stars > 5) return 'Pick 1 to 5 stars.';
  if (rating.wouldReturn === null) return 'Let us know if you would go back.';
  return null;
}

/**
 * Group summary for the ticket and the rate page.
 * Ignores malformed entries rather than crashing on old/hand-edited docs.
 */
export function summarizeRatings(ratings) {
  const list = Object.values(ratings || {}).filter(
    (r) => r && Number.isInteger(r.stars) && r.stars >= 1 && r.stars <= 5
  );
  if (!list.length) return { count: 0, avgStars: null, wouldReturn: 0, dishes: [] };

  const total = list.reduce((sum, r) => sum + r.stars, 0);
  const seen = new Set();
  const dishes = [];
  for (const r of list) {
    const d = (r.dish || '').trim();
    if (d && !seen.has(d.toLowerCase())) { seen.add(d.toLowerCase()); dishes.push(d); }
  }
  return {
    count: list.length,
    avgStars: Math.round((total / list.length) * 10) / 10,
    wouldReturn: list.filter((r) => r.wouldReturn === true).length,
    dishes,
  };
}
