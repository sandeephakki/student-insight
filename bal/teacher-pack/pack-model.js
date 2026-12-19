// Teacher Pack model — pure functions, no DOM, no imports. State is the decrypted payload (see docs/teacher-pack/SPEC.md in StudIn Pro).
// Rules enforced here (StudIn Pro enforces them again on import; this is only so the teacher sees the problem at once):
//   marks: number 0..max (max two decimals), or AB / NA / empty. Class teacher: every subject of her class. Subject teacher: only her subjects.
//   absent days (whole 0..366) and remarks (<=1000 chars): class teacher only.
import { ensureLedger, addEntry } from './pack-ledger.js';
import { indexAttendance } from './pack-attendance.js';
import { indexPortion, diffPortion } from './pack-portion.js';
import { indexTaught, diffTaught } from './pack-taught.js';
import { indexPtm, diffPtm } from './pack-ptm.js';
import { migratePayload } from './pack-migrate.js';
export const MAX_REMARK = 1000;

const key = (t, s, sub) => `${t}|${s}|${sub}`;

export function createState(payload) {
  const cells = new Map(), extras = new Map();
  migratePayload(payload);
  ensureLedger(payload);
  (payload.sections || []).forEach((sec, i) => {
    (sec.cells || []).forEach(c => cells.set(`${i}|${key(c.t, c.s, c.sub)}`, c));
    (sec.extras || []).forEach(e => extras.set(`${i}|${e.t}|${e.s}`, e));
  });
  const st = { payload, cells, extras, dirty: false, changes: 0 };
  indexAttendance(st);
  indexPortion(st);
  indexTaught(st);
  indexPtm(st);
  return st;
}

export const sectionLabel = sec => `${sec.class}${sec.section ? ' ' + sec.section : ''}`;
export const isClassTeacher = sec => sec.role === 'class_teacher';
export const canEditMarks = (sec, subId) => (sec.subject_ids || []).includes(subId);
export const canEditRemarks = sec => isClassTeacher(sec);

export const getCell = (st, i, t, s, sub) => st.cells.get(`${i}|${key(t, s, sub)}`);
export const getExtra = (st, i, t, s) => st.extras.get(`${i}|${t}|${s}`);

/** What the teacher sees in a box: the number, or AB / NA, or empty. */
export function showCell(c) { if (!c) return ''; if (c.st === 'P') return c.v === null || c.v === undefined ? '' : String(c.v); return c.st || ''; }

/** Checks typed marks. Returns {ok:true, st, v} or {ok:false, code, max?}. Codes are translated by the UI. */
export function parseMarks(raw, max) {
  const t = String(raw ?? '').trim();
  if (t === '') return { ok: true, st: '', v: null };
  const u = t.toUpperCase();
  if (u === 'AB' || u === 'NA') return { ok: true, st: u, v: null };
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return { ok: false, code: 'type' };
  const n = Number(t);
  if (n > max) return { ok: false, code: 'max', max };
  return { ok: true, st: 'P', v: n };
}

export function setMark(st, i, t, s, sub, raw) {
  const sec = st.payload.sections[i];
  if (!canEditMarks(sec, sub)) return { ok: false, code: 'not_yours' };
  const c = getCell(st, i, t, s, sub); if (!c) return { ok: false, code: 'not_in_pack' };
  const test = sec.tests.find(x => x.id === t);
  const r = parseMarks(raw, test?.max?.[String(sub)]);
  if (!r.ok) return r;
  let changed = false;
  if (c.st !== r.st || c.v !== r.v) { c.st = r.st; c.v = r.v; st.dirty = true; st.changes++; changed = true; addEntry(st.payload, { kind: 'mark', rec: `${i}|${t}|${s}|${sub}`, field: 'mark', val: r.st === 'P' ? r.v : r.st }); }
  return { ok: true, changed };
}

export function setAttendance(st, i, t, s, { absent, remark }) {
  const sec = st.payload.sections[i];
  if (!canEditRemarks(sec)) return { ok: false, code: 'not_yours' };
  const e = getExtra(st, i, t, s); if (!e) return { ok: false, code: 'not_in_pack' };
  // Check everything first so a bad value never leaves half of the row saved.
  let d = null, r = null;
  if (absent !== undefined) {
    d = String(absent).trim();
    if (!/^\d{1,3}$/.test(d) || Number(d) > 366) return { ok: false, code: 'days' };
  }
  if (remark !== undefined) {
    r = String(remark).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​⁠﻿‪-‮⁦-⁩]/g, '');
    if (r.length > MAX_REMARK) return { ok: false, code: 'remark_long' };
  }
  let changed = false;
  if (d !== null && e.absent !== Number(d)) { e.absent = Number(d); changed = true; addEntry(st.payload, { kind: 'att', rec: `${i}|${t}|${s}|att`, field: 'absent', val: e.absent }); }
  if (r !== null && e.remark !== r) { e.remark = r; changed = true; addEntry(st.payload, { kind: 'att', rec: `${i}|${t}|${s}|att`, field: 'remark', val: e.remark }); }
  if (changed) { st.dirty = true; st.changes++; }
  return { ok: true, changed };
}

/** The payload to encrypt back into the same file: same content, rev + 1. */
export function toPayload(st) { return { ...st.payload, rev: (st.payload.rev || 0) + 1, saved_at: new Date().toISOString() }; }

/** Keys of everything that differs between the file's state (a) and a backup copy's state (b): `section|test|subject-or-att|student`. */
export function diffKeys(a, b) {
  const out = [];
  (b.payload.sections || []).forEach((sec, i) => {
    for (const c of sec.cells || []) { const o = a.cells.get(`${i}|${key(c.t, c.s, c.sub)}`); if (!o || o.st !== c.st || o.v !== c.v) out.push(`${i}|${c.t}|${c.sub}|${c.s}`); }
    for (const e of sec.extras || []) { const o = a.extras.get(`${i}|${e.t}|${e.s}`); if (!o || o.absent !== e.absent || o.remark !== e.remark) out.push(`${i}|${e.t}|att|${e.s}`); }
    for (const h of sec.pe || []) { const o = a.pe.get(`${i}|${h.d}|${h.p}`); if (!o || o.sub !== h.sub || o.ev !== h.ev) out.push(`${i}|pe|${h.d}|${h.p}`); }
    for (const m of sec.pa || []) { const o = a.pa.get(`${i}|${m.d}|${m.p}|${m.s}`); if (!o || o.st !== m.st || o.r !== m.r || o.by !== m.by || o.n !== m.n) out.push(`${i}|pa|${m.d}|${m.p}|${m.s}`); }
  });
  out.push(...diffPortion(a, b));
  out.push(...diffTaught(a, b));
  out.push(...diffPtm(a, b));
  return out;
}

/** How many students have a mark (a number, AB or NA) for this test and subject. */
export function progress(st, i, t, sub) {
  const sec = st.payload.sections[i]; let done = 0;
  for (const s of sec.students) { const c = getCell(st, i, t, s.id, sub); if (c && c.st) done++; }
  return { done, total: sec.students.length };
}

/** File name for a saved pack: teacher name + date + time, so the latest save is easy to see. Local time. */
export function packFileName(teacherName, d = new Date()) {
  const p = n => String(n).padStart(2, '0');
  const who = String(teacherName || 'Teacher').normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'Teacher';
  return `${who}_${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}.studinpack`;
}

const academicYear = y => `${y}-${String((y + 1) % 100).padStart(2, '0')}`;
const sheetName = n => String(n).replace(/[\[\]:*?\/\\]/g, '-').slice(0, 31) || 'Test';

/**
 * Rows for the workbook shape the StudIn analysis already reads (SETUP, STUDENTS, one sheet per test).
 * Returns {sheets: [{name, rows}]} (array-of-arrays); the caller turns them into a SheetJS workbook.
 */
export function toWorkbookRows(st, i) {
  const p = st.payload, sec = p.sections[i], ins = p.institution || {};
  const subs = sec.subjects, ct = isClassTeacher(sec);
  const setup = [['MODE', null], ['Usage Mode', 'institution'], ['INSTITUTION', null], ['Institution Name', ins.name || 'School'], ['Type', ins.type || ''], ['Location', ins.location || ''], ['Contact', ''],
    ['CLASS / BATCH', null], ['Class / Batch', sec.class], ['Section', sec.section || ''], ['Academic Year', academicYear(p.year)], ['Teacher Name', p.teacher?.name || ''], ['SUBJECTS', null]];
  subs.forEach((s, n) => setup.push([`Subject ${n + 1}`, s.name]));
  setup.push(['TESTS', null]);
  const names = sec.tests.map(t => sheetName(t.name));
  sec.tests.forEach((t, n) => {
    setup.push([`Test ${n + 1} Name`, names[n]], [`Test ${n + 1} Date`, t.date || '']);
    subs.forEach(s => setup.push([`Max Marks - ${s.name} (Test ${n + 1})`, t.max[String(s.id)] ?? 0]));
  });
  setup.push(['SCORING CONFIG', null], ['Pass Threshold %', 35], ['Absent Alert (days)', 3], ['Drop Alert %', 20], ['Display Marks', 'Yes'], ['Display Percentage', 'Yes'], ['Display Grade', 'Yes'], ['Display Pass/Fail', 'Yes']);
  const sheets = [{ name: 'SETUP', rows: setup }, { name: 'STUDENTS', rows: [['Student ID', 'Full Name', 'Gender'], ...sec.students.map(s => [s.id, s.name, s.gender || ''])] }];
  sec.tests.forEach((t, n) => {
    const head = ['Student ID', ...subs.map(s => `${s.name} Marks`), ...(ct ? ['Absent Days'] : []), ...(ct ? ['Remark'] : [])];
    const rows = [head];
    for (const s of sec.students) {
      const row = [s.id];
      for (const sub of subs) { const c = getCell(st, i, t.id, s.id, sub.id); row.push(!c ? null : c.st === 'P' ? c.v : null); }
      if (ct) { const e = getExtra(st, i, t.id, s.id); row.push(e ? e.absent : 0, e ? e.remark : ''); }
      rows.push(row);
    }
    sheets.push({ name: names[n], rows });
  });
  return { sheets };
}
