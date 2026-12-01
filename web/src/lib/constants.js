// Must stay in sync with api/_lib/scoring.js CUISINE_TYPE_MAP values.
export const CUISINES = ['Italian','Mexican','Chinese','Japanese','American','Thai','Indian','Mediterranean','French','Korean'];
export const DIETARY = ['Vegetarian','Vegan','Gluten-Free','Dairy-Free','Nut-Free','Halal','Kosher'];
export const PRICE_LABELS = { 1: '$', 2: '$$', 3: '$$$', 4: '$$$$' };
export const SESSION_TTL_HOURS = 48; // PROJECT_PLAN.md §8

// ── Post-meal ratings (session-scoped, no accounts) ──
// Joining closes after SESSION_TTL_HOURS, but people rate the day after the
// meal, so ratings get their own longer window counted from when the pick ran.
export const RATING_WINDOW_DAYS = 14;
export const DISH_MAX_LENGTH = 60;
export const NAME_MAX_LENGTH = 40;
export const STAR_LABELS = { 1: 'Skip it', 2: 'Meh', 3: 'Solid', 4: 'Really good', 5: 'Go-to spot' };
