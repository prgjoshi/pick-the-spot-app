import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createSession } from '../lib/store';
import { saveOrganizerToken } from '../lib/identity';

export default function Create() {
  const nav = useNavigate();
  const [form, setForm] = useState({ name: '', area: '', date: '', time: '', expectedGroupSize: 4 });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const { id, organizerToken } = await createSession(form);
      saveOrganizerToken(id, organizerToken);
      nav(`/s/${id}/result`, { state: { justCreated: true } });
    } finally { setBusy(false); }
  }

  return (
    <main className="max-w-md mx-auto px-6 py-10">
      <p className="font-mono text-tomato text-sm tracking-widest">NEW TICKET</p>
      <h1 className="font-display text-3xl font-bold mt-1">Start a group pick</h1>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <input className="field" placeholder="Session name (e.g. Friday dinner)" value={form.name} onChange={set('name')} required />
        <input className="field" placeholder="Area (e.g. Williamsburg, Brooklyn)" value={form.area} onChange={set('area')} required />
        <div className="flex gap-3">
          <input className="field" type="date" value={form.date} onChange={set('date')} />
          <input className="field" type="time" value={form.time} onChange={set('time')} />
        </div>
        <label className="block">
          <span className="text-sm text-ink/70">How many people are in the group? (counts the picks)</span>
          <input className="field mt-1" type="number" min="2" max="20" value={form.expectedGroupSize} onChange={set('expectedGroupSize')} required />
        </label>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Creating…' : 'Create & get share link'}</button>
      </form>
    </main>
  );
}
