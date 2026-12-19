// Teacher Pack: merge Pro's updated pack (same pack, same year) into the teacher's own unsent work. Pure functions, no DOM.
// The file is Pro's truth up to `ledger.base`. Her entries after that point have not reached Pro yet, so they are replayed on top, with their original times.
import { createState, setMark, setAttendance, getCell, getExtra, showCell } from './pack-model.js';
import { setPeriod, markStudent, getHeader, getMark } from './pack-attendance.js';
import { setPortion, getPortion } from './pack-portion.js';
import { setTaught, getTaught } from './pack-taught.js';
import { saveNote, deleteNote, getNote } from './pack-ptm.js';

/** True when `payload` is a pack straight from Pro after taking her entries in: a base, and no entries of its own. */
export const isRefresh = payload => (payload.ledger?.base?.seq || 0) > 0 && !(payload.ledger?.entries || []).length;

/** @returns {{ok:false, code}|{ok:true, state, kept, skipped}} codes: other_pack | not_refresh | older | diverged */
export function mergeRefresh(local, filePayload) {
  const lp = local.payload, fl = filePayload.ledger || {}, U = fl.base?.seq || 0;
  if (lp.pack_id !== filePayload.pack_id) return { ok: false, code: 'other_pack' };
  if (!isRefresh(filePayload)) return { ok: false, code: 'not_refresh' };
  const ll = lp.ledger || {}, lb = ll.base?.seq || 0, entries = ll.entries || [];
  if (U < lb) return { ok: false, code: 'older' };
  if (U === lb && lb > 0 && ll.base?.hash !== fl.base.hash) return { ok: false, code: 'diverged' };
  const seen = entries.find(e => e.seq === U);
  if (U > lb && seen && seen.hash !== fl.base.hash) return { ok: false, code: 'diverged' };
  const pending = entries.filter(e => e.seq > U), fresh = createState(JSON.parse(JSON.stringify(filePayload)));
  const at = new Map(pending.map(e => [`${e.kind}|${e.rec}|${e.field}`, e.at]));
  const done = new Set(), skipped = [];
  const run = (id, r) => { if (!r.ok) skipped.push(id); };
  for (const e of pending) {
    const p = e.rec.split('|'), i = Number(p[0]);
    if (e.kind === 'mark') { const id = e.rec; if (done.has(id)) continue; done.add(id); run(id, setMark(fresh, i, Number(p[1]), p[2], Number(p[3]), showCell(getCell(local, i, Number(p[1]), p[2], Number(p[3]))))); }
    else if (e.kind === 'att') { const id = `${e.rec}|${e.field}`; if (done.has(id)) continue; done.add(id); const x = getExtra(local, i, Number(p[1]), p[2]); run(id, setAttendance(fresh, i, Number(p[1]), p[2], { [e.field]: x?.[e.field] })); }
    else if (e.kind === 'pe') { if (done.has(e.rec)) continue; done.add(e.rec); const h = getHeader(local, i, p[2], Number(p[3])); run(e.rec, setPeriod(fresh, i, p[2], Number(p[3]), { sub: h?.sub, ev: h?.ev })); }
    else if (e.kind === 'pa') { if (done.has(e.rec)) continue; done.add(e.rec); const m = getMark(local, i, p[2], Number(p[3]), p[4]); run(e.rec, markStudent(fresh, i, p[2], Number(p[3]), p[4], { status: m?.st ?? '', reason: m?.r, by: m?.by, note: m?.n })); }
    else if (e.kind === 'tg') { if (done.has(e.rec)) continue; done.add(e.rec); run(e.rec, setTaught(fresh, i, Number(p[2]), getTaught(local, i, Number(p[2])) || { d: '', h: '', u: '' })); }
    else if (e.kind === 'pt') { if (done.has(e.rec)) continue; done.add(e.rec); const n = getNote(local, i, p[2]); run(e.rec, n ? saveNote(fresh, i, n, undefined, true) : deleteNote(fresh, i, p[2])); }
    else if (e.kind === 'po') { if (done.has(e.rec)) continue; done.add(e.rec); run(e.rec, setPortion(fresh, i, Number(p[2]), Number(p[3]), getPortion(local, i, Number(p[2]), Number(p[3])))); }
  }
  const made = fresh.payload.ledger.entries;
  for (const e of made) { const t = at.get(`${e.kind}|${e.rec}|${e.field}`); if (t) e.at = t; }
  fresh.changes = made.length; fresh.dirty = made.length > 0;
  return { ok: true, state: fresh, kept: made.length, skipped };
}
