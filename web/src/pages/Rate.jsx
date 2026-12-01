// /s/:sessionId/rate — post-meal rating. Shared in the group chat the day after.
// Session-scoped: no accounts, same device identity as the prefs form.
import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getSession, submitRating, logEvent } from '../lib/store';
import { getMemberId, getMyName, setMyName } from '../lib/identity';
import { ratingWindow } from '../lib/ratings';
import { DISH_MAX_LENGTH, NAME_MAX_LENGTH, STAR_LABELS } from '../lib/constants';
import RatingSummary from '../components/RatingSummary';

export default function Rate() {
  const { sessionId } = useParams();
  const memberId = getMemberId();
  const [session, setSession] = useState(undefined);
  const [name, setName] = useState(getMyName());
  const [stars, setStars] = useState(0);
  const [wouldReturn, setWouldReturn] = useState(null);
  const [dish, setDish] = useState('');
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    getSession(sessionId).then((s) => {
      setSession(s ?? null);
      if (!s) return;
      logEvent(sessionId, { type: 'rating_link_opened', memberId });
      const mine = s.ratings?.[memberId];
      if (mine) {
        setName(mine.name); setStars(mine.stars); setWouldReturn(mine.wouldReturn);
        setDish(mine.dish || ''); setSaved(true);
      } else if (!getMyName() && s.members?.[memberId]?.name) {
        setName(s.members[memberId].name); // prefill from their prefs submission
      }
    });
  }, [sessionId]);

  if (session === undefined) return <Center>Loading…</Center>;
  if (session === null) return <Center>This link doesn't exist. Ask the organizer to re-share it.</Center>;

  const rw = ratingWindow(session);
  if (!rw.open && rw.reason === 'no_pick') {
    return (
      <Center>
        <span>
          No pick yet, so there's nothing to rate.{' '}
          <Link className="underline" to={`/s/${sessionId}/result`}>Check the group's status</Link>.
        </span>
      </Center>
    );
  }

  const { pick } = session.result;

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      setMyName(name.trim());
      const next = await submitRating(sessionId, memberId, { name, stars, wouldReturn, dish });
      setSession(next); setSaved(true);
    } catch (err) {
      setError(err.message);
    } finally { setBusy(false); }
  }

  return (
    <main className="max-w-md mx-auto px-6 py-8">
      <p className="font-mono text-tomato text-sm tracking-widest">HOW WAS IT?</p>
      <h1 className="font-display text-3xl font-bold mt-1">{pick.name}</h1>
      <p className="text-ink/60 mt-1">{session.name} · {pick.cuisine}</p>

      {saved && (
        <div className="mt-4 p-3 rounded-xl bg-basil/10 text-basil text-sm font-medium">
          Thanks, your rating is in. You can change it below.
        </div>
      )}

      {!rw.open ? (
        <p className="mt-6 text-ink/60">Ratings for this pick are closed.</p>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-6">
          <section>
            <h2 className="font-semibold mb-2">Your rating</h2>
            <div className="flex gap-1" role="radiogroup" aria-label="Stars">
              {[1, 2, 3, 4, 5].map((n) => (
                <button type="button" key={n} role="radio" aria-checked={stars === n}
                  aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => setStars(n)}
                  className={`text-4xl leading-none px-1 ${n <= stars ? 'text-tomato' : 'text-ink/20'}`}>
                  ★
                </button>
              ))}
            </div>
            <p className="text-sm text-ink/60 mt-1 h-5">{STAR_LABELS[stars] || ''}</p>
          </section>

          <section>
            <h2 className="font-semibold mb-2">Would you go back?</h2>
            <div className="flex gap-2">
              <button type="button" onClick={() => setWouldReturn(true)}
                className={`chip flex-1 text-center ${wouldReturn === true ? 'chip-on' : 'chip-off'}`}>Yes</button>
              <button type="button" onClick={() => setWouldReturn(false)}
                className={`chip flex-1 text-center ${wouldReturn === false ? 'chip-on' : 'chip-off'}`}>No</button>
            </div>
          </section>

          <section>
            <h2 className="font-semibold mb-2">Standout dish <span className="text-ink/40 font-normal">(optional)</span></h2>
            <input className="field" placeholder="e.g. the cacio e pepe" value={dish}
              maxLength={DISH_MAX_LENGTH} onChange={(e) => setDish(e.target.value)} />
          </section>

          <input className="field" placeholder="Your name" value={name} maxLength={NAME_MAX_LENGTH}
            onChange={(e) => setName(e.target.value)} required />

          {error && <p className="text-tomato text-sm">{error}</p>}
          <button className="btn btn-primary" disabled={busy || !stars || wouldReturn === null || !name.trim()}>
            {busy ? 'Saving…' : saved ? 'Update my rating' : 'Submit my rating'}
          </button>
        </form>
      )}

      <div className="mt-8"><RatingSummary session={session} /></div>
    </main>
  );
}

function Center({ children }) {
  return <main className="max-w-md mx-auto min-h-dvh flex items-center px-6 text-ink/70">{children}</main>;
}
