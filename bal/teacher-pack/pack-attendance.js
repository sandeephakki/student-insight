// Teacher Pack: period attendance. Pure functions, no DOM. Data lives in the payload so the pack stays one flexible file:
//   payload.attendance_cfg  set by the admin in Pro: periods per day, statuses, reason chips, "informed by" roles, sufficiency numbers.
//   sections[i].pe  period headers   {d:'2026-12-09', p:3, sub:<subject id>, ev:'Sports day'|''}   (ev set = special event: the period is closed)
//   sections[i].pa  student marks    {d, p, s:<student id>, st:'P'|'A'|'L'|'LV', r:reason, by:informed-by, n:note}
// Unmarked is never absent: a student with no row in `pa` is simply "not marked".
// Ledger keys: `section|pe|date|period` (fields sub, ev) and `section|pa|date|period|student` (fields st, r, by, n).
import { addEntry } from './pack-ledger.js';

export const DEFAULT_CFG = Object.freeze({
  periods: 8, statuses: ['P', 'A', 'L', 'LV'],
  reasons: ['Sick', 'Family function', 'Travel', 'Festival', 'Other'],
  informed_by: ['Parent', 'Guardian', 'Student', 'Not informed'],
  min_pct: 75, min_days: 20
});
export const attCfg = payload => ({ ...DEFAULT_CFG, ...(payload.attendance_cfg || {}) });
export const MAX_NOTE = 200;

export const todayStr = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function validDate(s, today = todayStr()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s))) return 'format';
  const [y, m, d] = s.split('-').map(Number), t = new Date(Date.UTC(y, m - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return 'format';
  return s > today ? 'future' : '';
}

const hk = (i, d, p) => `${i}|${d}|${p}`, mk = (i, d, p, s) => `${i}|${d}|${p}|${s}`;
const clean = t => String(t ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​⁠﻿‪-‮⁦-⁩]/g, '');

/** Builds the lookup maps; called by createState. */
export function indexAttendance(st) {
  st.pe = new Map(); st.pa = new Map();
  (st.payload.sections || []).forEach((sec, i) => {
    sec.pe = sec.pe || []; sec.pa = sec.pa || [];
    sec.pe.forEach(h => st.pe.set(hk(i, h.d, h.p), h));
    sec.pa.forEach(m => st.pa.set(mk(i, m.d, m.p, m.s), m));
  });
}
export const getHeader = (st, i, d, p) => st.pe.get(hk(i, d, p));
export const getMark = (st, i, d, p, s) => st.pa.get(mk(i, d, p, s));
const touch = st => { st.dirty = true; st.changes++; };

function checkPeriod(st, i, d, p) {
  const sec = st.payload.sections[i]; if (!sec) return 'not_in_pack';
  const bad = validDate(d); if (bad) return 'date_' + bad;
  if (!Number.isInteger(p) || p < 1 || p > attCfg(st.payload).periods) return 'period';
  return '';
}

/** Opens (or edits) a period: which of her subjects it was, and an optional special event that closes it. */
export function setPeriod(st, i, d, p, { sub, ev } = {}) {
  const e = checkPeriod(st, i, d, p); if (e) return { ok: false, code: e };
  const sec = st.payload.sections[i];
  if (sub !== undefined && !(sec.subject_ids || []).includes(sub)) return { ok: false, code: 'not_yours' };
  let h = getHeader(st, i, d, p), changed = false;
  if (!h) { if (sub === undefined) return { ok: false, code: 'subject_needed' }; h = { d, p, sub, ev: '' }; sec.pe.push(h); st.pe.set(hk(i, d, p), h); changed = true; addEntry(st.payload, { kind: 'pe', rec: `${i}|pe|${d}|${p}`, field: 'sub', val: sub }); }
  else if (sub !== undefined && h.sub !== sub) { h.sub = sub; changed = true; addEntry(st.payload, { kind: 'pe', rec: `${i}|pe|${d}|${p}`, field: 'sub', val: sub }); }
  if (ev !== undefined) { const t = clean(ev).trim().slice(0, 60); if (h.ev !== t) { h.ev = t; changed = true; addEntry(st.payload, { kind: 'pe', rec: `${i}|pe|${d}|${p}`, field: 'ev', val: t }); } }
  if (changed) touch(st);
  return { ok: true, changed };
}

/** One student: status 'P' | 'A' | 'L' | 'LV', or '' to clear. Reason, informed-by and note apply to A and LV only. */
export function markStudent(st, i, d, p, s, { status, reason, by, note } = {}) {
  const e = checkPeriod(st, i, d, p); if (e) return { ok: false, code: e };
  const sec = st.payload.sections[i], cfg = attCfg(st.payload), h = getHeader(st, i, d, p);
  if (!h) return { ok: false, code: 'period_not_open' };
  if (h.ev) return { ok: false, code: 'event_closed' };
  if (!(sec.subject_ids || []).includes(h.sub)) return { ok: false, code: 'not_yours' };
  if (!sec.students.some(x => x.id === s)) return { ok: false, code: 'not_in_pack' };
  if (status !== undefined && status !== '' && !cfg.statuses.includes(status)) return { ok: false, code: 'status' };
  if (note !== undefined && String(note).length > MAX_NOTE) return { ok: false, code: 'note_long' };
  if (by !== undefined && by !== '' && !cfg.informed_by.includes(by)) return { ok: false, code: 'informed_by' };
  let m = getMark(st, i, d, p, s), changed = false;
  const put = (field, key, val) => { if ((m ? m[key] : '') !== val) { if (!m) { m = { d, p, s, st: '', r: '', by: '', n: '' }; sec.pa.push(m); st.pa.set(mk(i, d, p, s), m); } m[key] = val; changed = true; addEntry(st.payload, { kind: 'pa', rec: `${i}|pa|${d}|${p}|${s}`, field, val }); } };
  if (status !== undefined) {
    put('st', 'st', status);
    if (status === '' || status === 'P' || status === 'L') { for (const [f, k] of [['r', 'r'], ['by', 'by'], ['n', 'n']]) if (m && m[k]) put(f, k, ''); }
  }
  const absentLike = m && (m.st === 'A' || m.st === 'LV');
  if (reason !== undefined && absentLike) put('r', 'r', clean(reason).trim().slice(0, 60));
  if (by !== undefined && absentLike) put('by', 'by', by);
  if (note !== undefined && absentLike) put('n', 'n', clean(note).trim());
  if (changed) touch(st);
  return { ok: true, changed };
}

/** Marks every student who has no status yet as present. */
export function markAllPresent(st, i, d, p) {
  const sec = st.payload.sections[i]; let n = 0;
  for (const s of sec.students) { if (!getMark(st, i, d, p, s.id)?.st) { const r = markStudent(st, i, d, p, s.id, { status: 'P' }); if (!r.ok) return r; if (r.changed) n++; } }
  return { ok: true, n };
}

/** Copies what was taken in period `from` into period `to` of the same day (same subject teacher, another period). Students already marked in `to` are kept. */
export function copyPeriod(st, i, d, from, to) {
  if (from === to) return { ok: false, code: 'period' };
  const src = getHeader(st, i, d, from); if (!src) return { ok: false, code: 'period_not_open' };
  let r = setPeriod(st, i, d, to, { sub: getHeader(st, i, d, to)?.sub ?? src.sub }); if (!r.ok) return r;
  const sec = st.payload.sections[i]; let n = 0;
  if (src.ev) { r = setPeriod(st, i, d, to, { ev: src.ev }); return r.ok ? { ok: true, n: 0, event: true } : r; }
  for (const s of sec.students) {
    const m = getMark(st, i, d, from, s.id); if (!m || !m.st || getMark(st, i, d, to, s.id)?.st) continue;
    r = markStudent(st, i, d, to, s.id, { status: m.st, reason: m.r, by: m.by, note: m.n }); if (!r.ok) return r; if (r.changed) n++;
  }
  return { ok: true, n };
}

/** Counts for one period: P, A, L, LV, how many are not marked, and the event if there is one. */
export function periodSummary(st, i, d, p) {
  const sec = st.payload.sections[i], h = getHeader(st, i, d, p), c = { P: 0, A: 0, L: 0, LV: 0, unmarked: 0, total: sec.students.length, ev: h?.ev || '', open: !!h, sub: h?.sub };
  for (const s of sec.students) { const m = getMark(st, i, d, p, s.id); if (m && m.st) c[m.st]++; else c.unmarked++; }
  return c;
}
/** Which periods of a day were opened, in order. */
export const openPeriods = (st, i, d) => (st.payload.sections[i].pe || []).filter(h => h.d === d).map(h => h.p).sort((a, b) => a - b);

/** Is there enough attendance for analysis to use it? Share of periods marked and number of school days, against the admin's numbers. */
export function sufficiency(st, i) {
  const sec = st.payload.sections[i], cfg = attCfg(st.payload), days = new Set();
  let marked = 0, slots = 0;
  for (const h of sec.pe || []) { if (h.ev) continue; days.add(h.d); slots += sec.students.length; }
  for (const m of sec.pa || []) if (m.st) marked++;
  const pct = slots ? Math.round(100 * marked / slots) : 0;
  return { days: days.size, pct, enough: days.size >= cfg.min_days && pct >= cfg.min_pct, need_days: cfg.min_days, need_pct: cfg.min_pct };
}

/** Attendance of one section in the shape the analysis reads (see bal/common/attendance-insight.js). */
export function attendanceData(st, i) {
  const sec = st.payload.sections[i], cfg = attCfg(st.payload), days = new Set(), open = new Set(), by = {};
  let slots = 0;
  for (const h of sec.pe || []) { if (h.ev) continue; days.add(h.d); open.add(`${h.d}|${h.p}`); slots++; }
  for (const m of sec.pa || []) {
    if (!m.st || !open.has(`${m.d}|${m.p}`)) continue;
    (by[m.s] = by[m.s] || { P: 0, A: 0, L: 0, LV: 0 })[m.st]++;
  }
  return { cfg: { min_pct: cfg.min_pct, min_days: cfg.min_days }, days: days.size, slots, by };
}
