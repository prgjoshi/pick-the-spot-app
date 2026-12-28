// sessionStore: single data interface (PROJECT_PLAN.md §4).
// Firestore adapter when VITE_FIREBASE_* is configured; otherwise a
// localStorage demo adapter (same-browser only — fine for the Phase 1
// two-tab checkpoint, NOT for cross-device tests).
import { nanoid } from 'nanoid';
import { SESSION_TTL_HOURS } from './constants';
import { cleanRating, validateRating, ratingWindow } from './ratings';

const FB = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};
export const USING_FIRESTORE = !!(FB.apiKey && FB.projectId);

let db = null;
async function fire() {
  if (db) return db;
  const { initializeApp } = await import('firebase/app');
  const { getFirestore } = await import('firebase/firestore');
  db = getFirestore(initializeApp(FB));
  return db;
}

// ── shared helpers ──
function newSessionDoc({ name, area, date, time, expectedGroupSize, organizerToken }) {
  const now = Date.now();
  return {
    name, area, date: date || null, time: time || null,
    expectedGroupSize: Number(expectedGroupSize) || 2,
    organizerToken,
    createdAt: now,
    expiresAt: now + SESSION_TTL_HOURS * 3600 * 1000,
    members: {},          // map keyed by memberId → edit-in-place, no duplicates
    result: null,
    events: [{ type: 'created', ts: now }],
  };
}
export const isExpired = (s) => s && Date.now() > s.expiresAt;

// ── localStorage adapter (demo mode) ──
const lsKey = (id) => `pts_session_${id}`;
const local = {
  async create(data) {
    const id = nanoid(12);
    localStorage.setItem(lsKey(id), JSON.stringify(newSessionDoc(data)));
    return id;
  },
  async get(id) {
    const raw = localStorage.getItem(lsKey(id));
    return raw ? JSON.parse(raw) : null;
  },
  async update(id, fn) {
    const s = await this.get(id);
    if (!s) throw new Error('Session not found');
    const next = fn(s);
    localStorage.setItem(lsKey(id), JSON.stringify(next));
    return next;
  },
};

// ── Firestore adapter ──
const fs = {
  async create(data) {
    const { doc, setDoc } = await import('firebase/firestore');
    const id = nanoid(12);
    await setDoc(doc(await fire(), 'sessions', id), newSessionDoc(data));
    return id;
  },
  async get(id) {
    const { doc, getDoc } = await import('firebase/firestore');
    const snap = await getDoc(doc(await fire(), 'sessions', id));
    return snap.exists() ? snap.data() : null;
  },
  // Transaction, not get-then-set: friends join from the same group-chat link
  // at the same time, and a plain read-modify-write lets one person's submit
  // (or a link_opened event) overwrite another's. Firestore retries fn on
  // conflict, so fn must stay pure (it is: it only builds the next doc).
  async update(id, fn) {
    const { doc, runTransaction } = await import('firebase/firestore');
    const database = await fire();
    const ref = doc(database, 'sessions', id);
    return runTransaction(database, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new Error('Session not found');
      const next = fn(snap.data());
      tx.set(ref, next);
      return next;
    });
  },
};

const adapter = USING_FIRESTORE ? fs : local;

// ── public interface ──
export async function createSession(data) {
  const organizerToken = nanoid(16);
  const id = await adapter.create({ ...data, organizerToken });
  return { id, organizerToken };
}
export const getSession = (id) => adapter.get(id);

export const logEvent = (id, event) =>
  adapter.update(id, (s) => ({ ...s, events: [...s.events, { ...event, ts: Date.now() }] })).catch(() => {});

export const submitMember = (id, memberId, member) =>
  adapter.update(id, (s) => ({
    ...s,
    members: { ...s.members, [memberId]: { ...member, memberId, submittedAt: Date.now() } },
    events: [...s.events, { type: 'member_submitted', memberId, ts: Date.now() }],
  }));

// Post-meal rating. Keyed by device memberId, so re-rating edits in place
// (same pattern as submitMember). Window is re-checked against the fresh doc.
export async function submitRating(id, memberId, input) {
  const rating = cleanRating(input);
  const error = validateRating(rating);
  if (error) throw new Error(error);
  return adapter.update(id, (s) => {
    if (!ratingWindow(s).open) throw new Error('Ratings are closed for this pick.');
    const isEdit = !!s.ratings?.[memberId];
    return {
      ...s,
      ratings: { ...(s.ratings || {}), [memberId]: { ...rating, memberId, ratedAt: Date.now() } },
      events: [...s.events, { type: isEdit ? 'rating_updated' : 'rating_submitted', memberId, stars: rating.stars, ts: Date.now() }],
    };
  });
}

export async function generatePick(id, session) {
  const members = Object.values(session.members);
  let result;
  if (USING_FIRESTORE) {
    const res = await fetch('/api/pick', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ area: session.area, date: session.date, time: session.time, members }),
    });
    // Read as text first: a misrouted /api/pick (no function deployed, dev
    // server not restarted) returns HTML, which res.json() can't parse.
    const raw = await res.text();
    let body = null;
    try { body = JSON.parse(raw); } catch { /* not JSON */ }
    if (!res.ok || !body) {
      throw new Error(body?.error || `Pick failed (HTTP ${res.status}). Is /api/pick running with GOOGLE_PLACES_API_KEY set?`);
    }
    result = body;
  } else {
    // Demo mode: mocked pick so the full flow is testable with zero keys.
    const cuisines = [...new Set(members.flatMap((m) => m.cuisines))];
    result = {
      pick: {
        name: 'Demo Trattoria', cuisine: cuisines[0] || 'Italian', address: '123 Demo St',
        rating: 4.6, ratingCount: 412, priceLevel: 2, score: 87,
        reasoning: 'great cuisine match for your group, fits everyone\'s budget (demo mode — connect Firebase + Places for real picks)',
      },
      alternatives: [],
    };
  }
  // Nothing cleared the filters: don't lock the session with an empty result.
  // Show the message on the status page so people can widen prefs and re-run.
  if (!result.pick) {
    logEvent(id, { type: 'pick_empty' });
    throw new Error(result.message || 'No spot cleared the group\'s filters.');
  }
  return adapter.update(id, (s) => ({
    ...s,
    result: { ...result, generatedAt: Date.now() },
    events: [...s.events, { type: 'pick_generated', ts: Date.now() }],
  }));
}
