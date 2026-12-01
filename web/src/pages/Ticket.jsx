// Signature element: the result as a kitchen order ticket.
import { PRICE_LABELS } from '../lib/constants';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { logEvent } from '../lib/store';
import { getMemberId } from '../lib/identity';
import { ratingWindow } from '../lib/ratings';
import RatingSummary from '../components/RatingSummary';

export default function Ticket({ session, sessionId }) {
  const { pick, alternatives, message } = session.result;
  useEffect(() => { logEvent(sessionId, { type: 'result_viewed', memberId: getMemberId() }); }, [sessionId]);

  const [copied, setCopied] = useState(false);

  function feedback(v) { logEvent(sessionId, { type: 'feedback', memberId: getMemberId(), value: v }); }

  // The rating link is what the organizer drops in the group chat after the meal.
  async function copyRatingLink() {
    await navigator.clipboard.writeText(`${window.location.origin}/s/${sessionId}/rate`);
    logEvent(sessionId, { type: 'rating_link_copied', memberId: getMemberId() });
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }

  if (!pick) return (
    <main className="max-w-md mx-auto px-6 py-10">
      <p className="text-ink/70">{message}</p>
    </main>
  );

  return (
    <main className="max-w-md mx-auto px-6 py-10">
      <div className="ticket rounded-t-xl px-6 pt-6 pb-8">
        <p className="font-mono text-xs tracking-[0.3em] text-ink/50 text-center">— THE PICK —</p>
        <h1 className="font-display text-4xl font-bold text-center mt-3">{pick.name}</h1>
        <p className="text-center text-ink/60 mt-1">
          {pick.cuisine} · {pick.priceLevel ? PRICE_LABELS[pick.priceLevel] : ''} {pick.rating ? `· ★ ${pick.rating} (${pick.ratingCount})` : ''}
        </p>
        <p className="text-center text-ink/60 text-sm mt-1">{pick.address}</p>
        <div className="border-t border-dashed border-ink/20 my-5" />
        <p className="font-mono text-xs text-ink/50">WHY THIS SPOT</p>
        <p className="mt-1 text-ink/80">{pick.reasoning}.</p>
        <p className="font-mono text-xs text-ink/40 mt-4">GROUP SCORE: {pick.score}/100</p>
      </div>
      <div className="ticket-edge" />

      {alternatives?.length > 0 && (
        <section className="mt-8">
          <h2 className="font-semibold text-ink/70">Backups</h2>
          {alternatives.map((a) => (
            <div key={a.name} className="mt-2 p-3 rounded-xl bg-white border border-ink/10">
              <span className="font-medium">{a.name}</span>
              <span className="text-ink/50 text-sm"> · {a.cuisine} · {a.score}/100</span>
            </div>
          ))}
        </section>
      )}

      {ratingWindow(session).open ? (
        <section className="mt-8">
          <h2 className="font-semibold text-ink/70">After the meal</h2>
          <div className="mt-2 space-y-3">
            <RatingSummary session={session} />
            <Link to={`/s/${sessionId}/rate`} className="btn btn-primary block text-center">
              {session.ratings?.[getMemberId()] ? 'Update your rating' : 'Rate the meal'}
            </Link>
            <button onClick={copyRatingLink} className="btn btn-quiet">
              {copied ? 'Copied ✓' : 'Copy rating link for the group'}
            </button>
          </div>
        </section>
      ) : (
        <div className="mt-8"><RatingSummary session={session} /></div>
      )}

      <section className="mt-8 text-center">
        <p className="text-sm text-ink/60">Did this help?</p>
        <div className="flex gap-3 justify-center mt-2">
          <button onClick={() => feedback('up')} className="chip chip-off text-xl">👍</button>
          <button onClick={() => feedback('down')} className="chip chip-off text-xl">👎</button>
        </div>
      </section>
    </main>
  );
}
