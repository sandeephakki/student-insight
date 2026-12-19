// Teacher Pack: portion = which chapters are in an upcoming test or exam. Pure functions, no DOM.
//   sections[i].ch  chapters of the teacher's subjects, from Pro's Question Bank  {id, sub, no, name}
//   sections[i].pt  portion per test and subject                                 {t:<test id>, s:<subject id>, c:[chapter ids]}
// Ledger key `section|po|test|subject`, field `c`, value the sorted ids joined by commas ("" = cleared).
import { addEntry } from './pack-ledger.js';

const pk = (i, t, s) => `${i}|${t}|${s}`;

export function indexPortion(st) {
  st.po = new Map();
  (st.payload.sections || []).forEach((sec, i) => { sec.ch = sec.ch || []; sec.pt = sec.pt || []; sec.pt.forEach(e => st.po.set(pk(i, e.t, e.s), e)); });
}

export const chaptersFor = (sec, sub) => (sec.ch || []).filter(c => c.sub === sub);
export const getPortion = (st, i, t, s) => [...(st.po.get(pk(i, t, s))?.c || [])];

/** Sets the whole chapter list for one test and subject. ids may be empty (clears). */
export function setPortion(st, i, t, s, ids) {
  const sec = st.payload.sections[i];
  if (!sec) return { ok: false, code: 'not_in_pack' };
  if (!(sec.subject_ids || []).includes(s)) return { ok: false, code: 'not_yours' };
  if (!(sec.tests || []).some(x => x.id === t)) return { ok: false, code: 'no_test' };
  const valid = new Set(chaptersFor(sec, s).map(c => c.id));
  const list = [...new Set((ids || []).map(Number))].sort((a, b) => a - b);
  if (list.some(id => !valid.has(id))) return { ok: false, code: 'chapter' };
  const cur = getPortion(st, i, t, s).sort((a, b) => a - b);
  if (cur.length === list.length && cur.every((v, k) => v === list[k])) return { ok: true, changed: false };
  let e = st.po.get(pk(i, t, s));
  if (!e) { e = { t, s, c: [] }; sec.pt.push(e); st.po.set(pk(i, t, s), e); }
  e.c = list;
  addEntry(st.payload, { kind: 'po', rec: `${i}|po|${t}|${s}`, field: 'c', val: list.join(',') });
  st.dirty = true; st.changes++;
  return { ok: true, changed: true };
}

export function toggleChapter(st, i, t, s, id) {
  const cur = getPortion(st, i, t, s), at = cur.indexOf(id);
  if (at >= 0) cur.splice(at, 1); else cur.push(id);
  return setPortion(st, i, t, s, cur);
}

/** Keys of portions that differ between a (this state) and b (a backup copy's state). */
export function diffPortion(a, b) {
  const out = [];
  (b.payload.sections || []).forEach((sec, i) => {
    for (const e of sec.pt || []) {
      const o = a.po.get(pk(i, e.t, e.s)), x = [...(o?.c || [])].sort((p, q) => p - q).join(','), y = [...e.c].sort((p, q) => p - q).join(',');
      if (x !== y) out.push(`${i}|po|${e.t}|${e.s}`);
    }
  });
  return out;
}
