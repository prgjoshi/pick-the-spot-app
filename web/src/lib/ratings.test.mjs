// Run: node web/src/lib/ratings.test.mjs
import assert from 'node:assert/strict';
import { ratingWindow, cleanRating, validateRating, summarizeRatings } from './ratings.js';

const DAY = 24 * 60 * 60 * 1000;
const now = Date.UTC(2026, 11, 1);
const picked = (daysAgo) => ({ result: { pick: { name: 'X' }, generatedAt: now - daysAgo * DAY } });

// ratingWindow
assert.deepEqual(ratingWindow(null, now), { open: false, reason: 'no_pick' });
assert.deepEqual(ratingWindow({ result: null }, now), { open: false, reason: 'no_pick' });
assert.deepEqual(ratingWindow({ result: { pick: null, generatedAt: now } }, now), { open: false, reason: 'no_pick' });
assert.deepEqual(ratingWindow(picked(1), now), { open: true });
assert.deepEqual(ratingWindow(picked(3), now), { open: true }, 'still open after the 48h join expiry');
assert.deepEqual(ratingWindow(picked(14), now), { open: true }, 'open exactly at the boundary');
assert.deepEqual(ratingWindow(picked(15), now), { open: false, reason: 'closed' });

// cleanRating — never produces undefined (Firestore rejects undefined fields)
const blank = cleanRating({});
assert.ok(Object.values(blank).every((v) => v !== undefined));
assert.deepEqual(cleanRating({ name: '  Pratik ', stars: '4', wouldReturn: true, dish: ' cacio e pepe ' }),
  { name: 'Pratik', stars: 4, wouldReturn: true, dish: 'cacio e pepe' });
assert.equal(cleanRating({ dish: 'x'.repeat(200) }).dish.length, 60);
assert.equal(cleanRating({ wouldReturn: 'yes' }).wouldReturn, null);

// validateRating
assert.equal(validateRating(cleanRating({ name: 'A', stars: 5, wouldReturn: false })), null);
assert.match(validateRating(cleanRating({ name: '', stars: 5, wouldReturn: true })), /name/);
assert.match(validateRating(cleanRating({ name: 'A', stars: 0, wouldReturn: true })), /stars/);
assert.match(validateRating(cleanRating({ name: 'A', stars: 6, wouldReturn: true })), /stars/);
assert.match(validateRating(cleanRating({ name: 'A', stars: 3.5, wouldReturn: true })), /stars/);
assert.match(validateRating(cleanRating({ name: 'A', stars: 3 })), /go back/);

// summarizeRatings
assert.deepEqual(summarizeRatings(undefined), { count: 0, avgStars: null, wouldReturn: 0, dishes: [] });
const s = summarizeRatings({
  a: { stars: 5, wouldReturn: true, dish: 'Cacio e pepe' },
  b: { stars: 4, wouldReturn: true, dish: 'cacio e pepe' },   // dedupes case-insensitively
  c: { stars: 2, wouldReturn: false, dish: '' },
  d: { stars: 'bad' },                                        // malformed → ignored
});
assert.deepEqual(s, { count: 3, avgStars: 3.7, wouldReturn: 2, dishes: ['Cacio e pepe'] });

console.log('ratings.js: all assertions passed');
