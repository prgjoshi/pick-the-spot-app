import { Link } from 'react-router-dom';
import { USING_FIRESTORE } from '../lib/store';

export default function Landing() {
  return (
    <main className="max-w-md mx-auto min-h-dvh flex flex-col justify-center px-6 py-10">
      <p className="font-mono text-tomato text-sm tracking-widest">ORDER UP</p>
      <h1 className="font-display text-5xl font-bold leading-tight mt-2">
        Settle where to eat.
      </h1>
      <p className="text-ink/70 mt-4 text-lg">
        Start a pick, drop the link in the group chat. Everyone taps in their
        preferences — we hand back one spot that works for the whole table.
      </p>
      <Link to="/create" className="btn btn-primary text-center mt-8">
        Start a group pick
      </Link>
      <p className="text-ink/50 text-sm mt-4">
        No app. No accounts. ~20 seconds per person.
      </p>
      {!USING_FIRESTORE && (
        <p className="font-mono text-xs text-ink/40 mt-10">
          demo mode — sessions live in this browser only
        </p>
      )}
    </main>
  );
}
