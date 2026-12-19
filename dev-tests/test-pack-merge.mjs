// Updated pack from Pro merges with the teacher's unsent work; ledger continues from the base.
import assert from 'node:assert/strict';
import { createState, toPayload, setMark, getCell, setAttendance, getExtra } from '../bal/teacher-pack/pack-model.js';
import { setPeriod, markStudent, getMark, todayStr } from '../bal/teacher-pack/pack-attendance.js';
import { setPortion, getPortion } from '../bal/teacher-pack/pack-portion.js';
import { setTaught, getTaught } from '../bal/teacher-pack/pack-taught.js';
import { sealLedger, verifyLedger } from '../bal/teacher-pack/pack-ledger.js';
import { mergeRefresh, isRefresh } from '../bal/teacher-pack/pack-merge.js';
let n = 0; const ok = m => console.log('PASS', ++n, m);
const D = todayStr();
const mk = () => ({ format: 1, pack_id: 'P1', rev: 0, teacher: { id: 'T1', name: 'T' }, attendance_cfg: { periods: 6, min_days: 2, min_pct: 50 },
  sections: [{ class: 'Class-7', section: 'A', role: 'class_teacher', subject_ids: [10], subjects: [{ id: 10, name: 'Maths' }], students: [{ id: 'S1', name: 'A' }, { id: 'S2', name: 'B' }],
    tests: [{ id: 5, name: 'Unit 1', max: { 10: 50 } }], cells: [{ t: 5, s: 'S1', sub: 10, st: '', v: null }, { t: 5, s: 'S2', sub: 10, st: '', v: null }], extras: [{ t: 5, s: 'S1', absent: 0, remark: '' }],
    ch: [{ id: 1, sub: 10, no: '1', name: 'A' }, { id: 2, sub: 10, no: '2', name: 'B' }], pt: [], pe: [], pa: [] }] });
// the teacher works: 3 entries (marks S1, mark S2, remark), then a period
let a = createState(mk());
setMark(a, 0, 5, 'S1', 10, '40'); setMark(a, 0, 5, 'S2', 10, '30'); setAttendance(a, 0, 5, 'S1', { remark: 'Good' });
await sealLedger(a.payload); assert.equal((await verifyLedger(a.payload)).ok, true); ok('ledger seals from entry 1');
// Pro took in entries 1 and 2 only; it sends the pack back with its truth and a base at entry 2
const u = a.payload.ledger.entries[1];
const refresh = JSON.parse(JSON.stringify(mk()));
refresh.sections[0].cells[0] = { t: 5, s: 'S1', sub: 10, st: 'P', v: 40 }; refresh.sections[0].cells[1] = { t: 5, s: 'S2', sub: 10, st: 'P', v: 30 };
refresh.ledger = { v: 1, entries: [], ingested_upto: 2, base: { seq: 2, hash: u.hash } };
assert.equal(isRefresh(refresh), true); ok('a pack with a base and no entries is a refresh');
// she keeps working before opening it: edit S1 mark again, add portion and a period
setMark(a, 0, 5, 'S1', 10, '44'); setPortion(a, 0, 5, 10, [2, 1]); setTaught(a, 0, 1, { d: todayStr(), h: 'Read it', u: '' }); setPeriod(a, 0, D, 1, { sub: 10 }); markStudent(a, 0, D, 1, 'S1', { status: 'A', reason: 'Sick', by: 'Parent' });
const lastAt = a.payload.ledger.entries.at(-1).at;
const r = mergeRefresh(a, refresh);
assert.equal(r.ok, true); const m = r.state;
assert.equal(getCell(m, 0, 5, 'S2', 10).v, 30); assert.equal(getCell(m, 0, 5, 'S1', 10).v, 44); ok('Pro\'s data is the base and her newer mark is kept');
assert.deepEqual(getTaught(m, 0, 1), { d: todayStr(), h: 'Read it', u: '' }); ok('her unsent taught date is kept');
assert.equal(getExtra(m, 0, 5, 'S1').remark, 'Good'); assert.deepEqual(getPortion(m, 0, 5, 10), [1, 2]); assert.equal(getMark(m, 0, D, 1, 'S1').st, 'A'); assert.equal(getMark(m, 0, D, 1, 'S1').r, 'Sick'); ok('unsent remark, portion, period and absence are all kept');
const es = m.payload.ledger.entries; assert.equal(es[0].seq, 3); assert.equal(m.changes, es.length); assert.ok(es.length >= 5); assert.equal(es.at(-1).at, lastAt); ok('new entries continue at 3 with their original times (' + es.length + ' kept)');
await sealLedger(m.payload); assert.equal(m.payload.ledger.entries[0].prev, u.hash); assert.equal((await verifyLedger(m.payload)).ok, true); ok('the chain continues from Pro\'s base and verifies');
assert.deepEqual(r.skipped, []); ok('nothing skipped');
// everything already taken in: nothing to keep
const refresh2 = JSON.parse(JSON.stringify(refresh)); refresh2.ledger.base = { seq: a.payload.ledger.entries.at(-1).seq, hash: a.payload.ledger.entries.at(-1).hash || 'x' };
await sealLedger(a.payload); refresh2.ledger.base = { seq: a.payload.ledger.entries.at(-1).seq, hash: a.payload.ledger.entries.at(-1).hash };
const r2 = mergeRefresh(a, refresh2); assert.equal(r2.ok, true); assert.equal(r2.kept, 0); assert.equal(r2.state.dirty, false); ok('all taken in by Pro: nothing left unsent');
// refusals
assert.equal(mergeRefresh(a, { ...refresh, pack_id: 'X' }).code, 'other_pack');
const bad = JSON.parse(JSON.stringify(refresh)); bad.ledger.base.hash = 'beef'; assert.equal(mergeRefresh(a, bad).code, 'diverged');
assert.equal(mergeRefresh(a, mk()).code, 'not_refresh'); ok('another pack, a different history, or a plain file is not merged');
// a no-copy teacher: opens the refresh alone and continues from the base
const solo = createState(JSON.parse(JSON.stringify(refresh))); setMark(solo, 0, 5, 'S1', 10, '41'); assert.equal(solo.payload.ledger.entries[0].seq, 3); await sealLedger(solo.payload); assert.equal(solo.payload.ledger.entries[0].prev, u.hash); ok('a refresh opened alone starts its entries at base + 1');
console.log(`ALL PASS (${n})`);
