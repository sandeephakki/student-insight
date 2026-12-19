// Teacher Pack: taught = the date a chapter was finished in this class and section, plus the homework given and its due date. Pure functions, no DOM.
//   sections[i].tg  {c:<chapter id>, d:"YYYY-MM-DD" ("" = cleared), h:<homework>, u:<due date or "">}
// Ledger key `section|tg|chapter`, field `v`, value JSON [d, u, h].
import { addEntry } from './pack-ledger.js';

export const HOMEWORK_MAX = 300;
const key = (i, c) => `${i}|${c}`;
const isoOk = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z')) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;

export function indexTaught(st) {
  st.tg = new Map();
  (st.payload.sections || []).forEach((sec, i) => { sec.tg = sec.tg || []; sec.tg.forEach(e => st.tg.set(key(i, e.c), e)); });
}

/** {d, h, u} or null when the chapter has no taught date. */
export function getTaught(st, i, c) { const e = st.tg.get(key(i, c)); return e && e.d ? { d: e.d, h: e.h || '', u: e.u || '' } : null; }

/** v = {d, h, u}. An empty d clears the chapter. `today` is passed in so tests do not depend on the clock. */
export function setTaught(st, i, c, v, today = new Date().toISOString().slice(0, 10)) {
  const sec = st.payload.sections[i];
  if (!sec) return { ok: false, code: 'not_in_pack' };
  const ch = (sec.ch || []).find(x => x.id === c);
  if (!ch || !(sec.subject_ids || []).includes(ch.sub)) return { ok: false, code: 'not_yours' };
  const d = String(v.d || '').trim(), u = String(v.u || '').trim(), h = String(v.h || '').trim();
  if (d && !isoOk(d)) return { ok: false, code: 'date' };
  if (d && d > new Date(Date.parse(today + 'T00:00:00Z') + 2 * 86400000).toISOString().slice(0, 10)) return { ok: false, code: 'future' };
  if (u && (!isoOk(u) || (d && u < d))) return { ok: false, code: 'due' };
  if (!d && (u || h)) return { ok: false, code: 'need_date' };
  if (h.length > HOMEWORK_MAX || /[\u0000-\u001f]/.test(h)) return { ok: false, code: 'homework' };
  const cur = st.tg.get(key(i, c));
  if ((cur?.d || '') === d && (cur?.h || '') === h && (cur?.u || '') === u) return { ok: true, changed: false };
  let e = cur;
  if (!e) { e = { c, d: '', h: '', u: '' }; sec.tg.push(e); st.tg.set(key(i, c), e); }
  e.d = d; e.h = h; e.u = u;
  addEntry(st.payload, { kind: 'tg', rec: `${i}|tg|${c}`, field: 'v', val: JSON.stringify([d, u, h]) });
  st.dirty = true; st.changes++;
  return { ok: true, changed: true };
}

/** Keys of taught dates that differ between a (this state) and b (a backup copy's state). */
export function diffTaught(a, b) {
  const out = [];
  (b.payload.sections || []).forEach((sec, i) => {
    for (const e of sec.tg || []) { const o = a.tg.get(key(i, e.c)); if ((o?.d || '') !== (e.d || '') || (o?.h || '') !== (e.h || '') || (o?.u || '') !== (e.u || '')) out.push(`${i}|tg|${e.c}`); }
  });
  return out;
}
