// Device-based identity — no accounts (PROJECT_PLAN.md §2, flaw #1 fix).
import { nanoid } from 'nanoid';

export function getMemberId() {
  let id = localStorage.getItem('pts_member_id');
  if (!id) { id = nanoid(10); localStorage.setItem('pts_member_id', id); }
  return id;
}
export const getMyName = () => localStorage.getItem('pts_name') || '';
export const setMyName = (n) => localStorage.setItem('pts_name', n);

// Organizer token gates "Get the pick" (flaw #2 fix).
export const saveOrganizerToken = (sid, t) => localStorage.setItem(`pts_org_${sid}`, t);
export const getOrganizerToken = (sid) => localStorage.getItem(`pts_org_${sid}`);
