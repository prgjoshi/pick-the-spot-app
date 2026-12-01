import { useEffect, useState, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { getSession, generatePick, isExpired } from '../lib/store';
import { getOrganizerToken } from '../lib/identity';
import Ticket from './Ticket';

const POLL_MS = 10000; // async, not real-time: a refetch, not a sync engine (§2)

export default function Status() {
  const { sessionId } = useParams();
  const [session, setSession] = useState(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);

  async function refresh() { setSession((await getSession(sessionId)) ?? null); }

  useEffect(() => {
    refresh();
    timer.current = setInterval(refresh, POLL_MS);
    return () => clearInterval(timer.current);
  }, [sessionId]);

  if (session === undefined) return <p className="p-6 text-ink/60">Loading…</p>;
  if (session === null) return <p className="p-6 text-ink/60">Session not found.</p>;
  // Result first: the 48h expiry closes joining, but the ticket (and its rating
  // link) must stay reachable the day after the meal.
  if (session.result) return <Ticket session={session} sessionId={sessionId} />;
  if (isExpired(session)) return <p className="p-6 text-ink/60">This pick has expired (48h). Start a fresh one.</p>;

  const isOrganizer = getOrganizerToken(sessionId) === session.organizerToken;
  const members = Object.values(session.members || {});
  const link = `${window.location.origin}/s/${sessionId}`;

  async function copy() {
    await navigator.clipboard.writeText(link);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }

  async function pick() {
    setBusy(true); setError(null);
    try { setSession(await generatePick(sessionId, session)); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  return (
    <main className="max-w-md mx-auto px-6 py-8">
      <p className="font-mono text-tomato text-sm tracking-widest">TABLE STATUS</p>
      <h1 className="font-display text-3xl font-bold mt-1">{session.name}</h1>
      <p className="text-ink/60 mt-1">{session.area}</p>

      <div className="mt-6 p-4 rounded-xl bg-butter/50 border border-ink/10">
        <p className="text-sm font-medium">Share this link in the group chat:</p>
        <p className="font-mono text-xs mt-1 break-all text-ink/70">{link}</p>
        <button onClick={copy} className="btn btn-quiet mt-3">{copied ? 'Copied ✓' : 'Copy link'}</button>
      </div>

      <section className="mt-8">
        <h2 className="font-semibold">
          {members.length} of {session.expectedGroupSize} in
        </h2>
        <ul className="mt-2 space-y-2">
          {members.map((m) => (
            <li key={m.memberId} className="p-3 rounded-xl bg-white border border-ink/10 flex justify-between">
              <span className="font-medium">{m.name}</span>
              <span className="text-basil text-sm font-medium">submitted ✓</span>
            </li>
          ))}
          {members.length === 0 && <li className="text-ink/50 text-sm">No one's in yet — share the link above.</li>}
        </ul>
        <p className="text-xs text-ink/40 mt-2">Updates every few seconds.</p>
      </section>

      {isOrganizer ? (
        <div className="mt-8">
          <button onClick={pick} className="btn btn-primary" disabled={busy || members.length === 0}>
            {busy ? 'Picking…' : `Get the pick (${members.length} in)`}
          </button>
          {members.length > 0 && members.length < session.expectedGroupSize && (
            <p className="text-xs text-ink/50 mt-2 text-center">You can pick now, or wait for the rest of the group.</p>
          )}
          {error && <p className="text-tomato text-sm mt-2">{error}</p>}
        </div>
      ) : (
        <p className="mt-8 text-sm text-ink/50 text-center">Waiting on the organizer to run the pick.</p>
      )}
    </main>
  );
}
