import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getSession, submitMember, logEvent, isExpired } from '../lib/store';
import { getMemberId, getMyName, setMyName } from '../lib/identity';
import { CUISINES, DIETARY, PRICE_LABELS } from '../lib/constants';
import Ticket from './Ticket';

export default function Join() {
  const { sessionId } = useParams();
  const memberId = getMemberId();
  const [session, setSession] = useState(undefined);
  const [name, setName] = useState(getMyName());
  const [cuisines, setCuisines] = useState([]);
  const [dietary, setDietary] = useState([]);
  const [price, setPrice] = useState([1, 3]);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getSession(sessionId).then((s) => {
      setSession(s ?? null);
      if (s) {
        logEvent(sessionId, { type: 'link_opened', memberId });
        const mine = s.members?.[memberId];
        if (mine) {
          setName(mine.name); setCuisines(mine.cuisines); setDietary(mine.dietary);
          setPrice([mine.priceMin, mine.priceMax]); setDone(true);
        }
      }
    });
  }, [sessionId]);

  if (session === undefined) return <Center>Loading…</Center>;
  if (session === null) return <Center>This pick link doesn't exist. Ask the organizer to re-share it.</Center>;
  // Result first so the ticket + rating link survive the 48h join window.
  if (session.result) return <Ticket session={session} sessionId={sessionId} />;
  if (isExpired(session)) return <Center>This pick has expired (links last 48h). Ask the organizer to start a fresh one.</Center>;

  const toggle = (list, setList, v) => setList(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMyName(name);
    try {
      const next = await submitMember(sessionId, memberId, {
        name, cuisines, dietary, priceMin: price[0], priceMax: price[1],
      });
      setSession(next); setDone(true);
    } finally { setBusy(false); }
  }

  const count = Object.keys(session.members || {}).length;

  return (
    <main className="max-w-md mx-auto px-6 py-8">
      <p className="font-mono text-tomato text-sm tracking-widest">YOUR ORDER</p>
      <h1 className="font-display text-3xl font-bold mt-1">{session.name}</h1>
      <p className="text-ink/60 mt-1">{session.area} · {count} of {session.expectedGroupSize} in</p>

      {done && (
        <div className="mt-4 p-3 rounded-xl bg-basil/10 text-basil text-sm font-medium">
          You're in. Edit below anytime before the pick — or{' '}
          <Link className="underline" to={`/s/${sessionId}/result`}>check the group's status</Link>.
        </div>
      )}

      <form onSubmit={submit} className="mt-6 space-y-6">
        <input className="field" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} required />
        <section>
          <h2 className="font-semibold mb-2">Cuisines you're into</h2>
          <div className="flex flex-wrap gap-2">
            {CUISINES.map((c) => (
              <button type="button" key={c} onClick={() => toggle(cuisines, setCuisines, c)}
                className={`chip ${cuisines.includes(c) ? 'chip-on' : 'chip-off'}`}>{c}</button>
            ))}
          </div>
        </section>
        <section>
          <h2 className="font-semibold mb-2">Price range</h2>
          <div className="flex gap-2">
            {[1, 2, 3, 4].map((p) => (
              <button type="button" key={p}
                onClick={() => setPrice(p < price[0] ? [p, price[1]] : p > price[1] ? [price[0], p] : [p, p])}
                className={`chip flex-1 text-center ${p >= price[0] && p <= price[1] ? 'chip-on' : 'chip-off'}`}>
                {PRICE_LABELS[p]}
              </button>
            ))}
          </div>
          <p className="text-xs text-ink/50 mt-1">Tap to set your range: {PRICE_LABELS[price[0]]}–{PRICE_LABELS[price[1]]}</p>
        </section>
        <section>
          <h2 className="font-semibold mb-2">Dietary needs <span className="text-ink/40 font-normal">(optional)</span></h2>
          <div className="flex flex-wrap gap-2">
            {DIETARY.map((d) => (
              <button type="button" key={d} onClick={() => toggle(dietary, setDietary, d)}
                className={`chip ${dietary.includes(d) ? 'chip-on' : 'chip-off'}`}>{d}</button>
            ))}
          </div>
        </section>
        <button className="btn btn-primary" disabled={busy || !cuisines.length}>
          {busy ? 'Saving…' : done ? 'Update my picks' : "I'm in — submit my picks"}
        </button>
      </form>
    </main>
  );
}

function Center({ children }) {
  return <main className="max-w-md mx-auto min-h-dvh flex items-center px-6 text-ink/70">{children}</main>;
}
