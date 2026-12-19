// Teacher Pack: PTM notes = what was said at a parent-teacher meeting about one student. The class teacher writes them. Pure functions, no DOM.
//   sections[i].ptm  {id, s:<student id>, d:"YYYY-MM-DD", who, topics:[...], text, follow:"YYYY-MM-DD" or ""}
// Ledger key `section|pt|note id`, field `v`, value JSON [d, who, topics, text, follow, s], or null when the note was deleted.
// Notes are context for the briefing page and for the admin. They are never turned into scores.
import { addEntry } from './pack-ledger.js';

export const NOTE_MAX = 1000;
export const WHO = ['mother', 'father', 'guardian', 'student', 'other'];
export const TOPICS = ['marks', 'attendance', 'behaviour', 'homework', 'health', 'support', 'other'];
const key = (i, id) => `${i}|${id}`;
const isoOk = s => { if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false; const t = Date.parse(s + 'T00:00:00Z'); return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === s; };
const plus2 = today => new Date(Date.parse(today + 'T00:00:00Z') + 2 * 86400000).toISOString().slice(0, 10);

export function indexPtm(st) {
  st.pt = new Map();
  (st.payload.sections || []).forEach((sec, i) => { sec.ptm = sec.ptm || []; sec.ptm.forEach(n => st.pt.set(key(i, n.id), n)); });
}

export function getNote(st, i, id) { return st.pt.get(key(i, id)) || null; }

/** Notes for one student, oldest first. */
export function listNotes(st, i, studentId) {
  return ((st.payload.sections[i] || {}).ptm || []).filter(n => n.s === studentId).slice().sort((a, b) => a.d.localeCompare(b.d) || a.id.localeCompare(b.id));
}

const newId = () => `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** v = {id?, s, d, who, topics, text, follow}. A new note gets an id. `today` is passed in so tests do not depend on the clock. */
export function saveNote(st, i, v, today = new Date().toISOString().slice(0, 10), upsert = false) {
  const sec = st.payload.sections[i];
  if (!sec) return { ok: false, code: 'not_in_pack' };
  if (sec.role !== 'class_teacher') return { ok: false, code: 'not_class_teacher' };
  if (!(sec.students || []).some(s => s.id === v.s)) return { ok: false, code: 'student' };
  const d = String(v.d || '').trim(), follow = String(v.follow || '').trim(), who = String(v.who || '').trim(), text = String(v.text || '').trim();
  const topics = [...new Set((v.topics || []).map(String))];
  if (!isoOk(d)) return { ok: false, code: 'date' };
  if (d > plus2(today)) return { ok: false, code: 'future' };
  if (who && !WHO.includes(who)) return { ok: false, code: 'who' };
  if (topics.some(t => !TOPICS.includes(t))) return { ok: false, code: 'topic' };
  if (text.length > NOTE_MAX || /[\u0000-\u0008\u000B-\u001F\u007F]/.test(text)) return { ok: false, code: 'text' };
  if (follow && (!isoOk(follow) || follow < d)) return { ok: false, code: 'follow' };
  const id = v.id || newId(), cur = st.pt.get(key(i, id));
  if (v.id && !cur && !upsert) return { ok: false, code: 'unknown' };
  if (cur && cur.s === v.s && cur.d === d && cur.who === who && cur.text === text && (cur.follow || '') === follow && JSON.stringify(cur.topics || []) === JSON.stringify(topics)) return { ok: true, changed: false, id };
  const n = cur || { id }; Object.assign(n, { s: v.s, d, who, topics, text, follow });
  if (!cur) { sec.ptm.push(n); st.pt.set(key(i, id), n); }
  addEntry(st.payload, { kind: 'pt', rec: `${i}|pt|${id}`, field: 'v', val: JSON.stringify([d, who, topics, text, follow, v.s]) });
  st.dirty = true; st.changes++;
  return { ok: true, changed: true, id };
}

export function deleteNote(st, i, id) {
  const sec = st.payload.sections[i], cur = st.pt.get(key(i, id));
  if (!sec || !cur) return { ok: false, code: 'unknown' };
  if (sec.role !== 'class_teacher') return { ok: false, code: 'not_class_teacher' };
  sec.ptm = sec.ptm.filter(n => n.id !== id); st.pt.delete(key(i, id));
  addEntry(st.payload, { kind: 'pt', rec: `${i}|pt|${id}`, field: 'v', val: JSON.stringify(null) });
  st.dirty = true; st.changes++;
  return { ok: true };
}

/** Keys of notes that differ between a (this state) and b (a backup copy's state), including notes only one of them has. */
export function diffPtm(a, b) {
  const out = [], seen = new Set();
  (b.payload.sections || []).forEach((sec, i) => {
    for (const n of sec.ptm || []) { seen.add(key(i, n.id)); const o = a.pt.get(key(i, n.id)); if (!o || o.d !== n.d || o.who !== n.who || o.text !== n.text || (o.follow || '') !== (n.follow || '') || JSON.stringify(o.topics || []) !== JSON.stringify(n.topics || []) || o.s !== n.s) out.push(`${i}|pt|${n.id}`); }
  });
  for (const [k, n] of a.pt) if (!seen.has(k)) out.push(`${k.split('|')[0]}|pt|${n.id}`);
  return out;
}
