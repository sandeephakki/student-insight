// Period attendance model: rules, copy, events, ledger entries, sufficiency.
import assert from 'node:assert/strict';
import { createState, diffKeys } from '../bal/teacher-pack/pack-model.js';
import { setPeriod, markStudent, markAllPresent, copyPeriod, periodSummary, sufficiency, getMark, validDate, todayStr, openPeriods } from '../bal/teacher-pack/pack-attendance.js';
let n = 0; const ok = m => console.log('PASS', ++n, m);
const mk = () => createState({ format: 1, pack_id: 'x', rev: 0, teacher: { id: 'T1', name: 'T' }, attendance_cfg: { periods: 6, min_days: 2, min_pct: 50 },
  sections: [{ class: 'Class-7', section: 'A', role: 'subject_teacher', subject_ids: [10, 11], subjects: [{ id: 10, name: 'Maths' }, { id: 11, name: 'Science' }, { id: 12, name: 'Hindi' }],
    students: [{ id: 'S1', name: 'A' }, { id: 'S2', name: 'B' }, { id: 'S3', name: 'C' }], tests: [], cells: [], extras: [] }] });
const D = '2026-12-01', E = '2026-12-02';
let st = mk();
assert.equal(markStudent(st, 0, D, 1, 'S1', { status: 'P' }).code, 'period_not_open'); ok('cannot mark before the period is opened');
assert.equal(setPeriod(st, 0, D, 1, { sub: 12 }).code, 'not_yours'); ok('cannot open a period for another teacher\'s subject');
assert.equal(setPeriod(st, 0, D, 9, { sub: 10 }).code, 'period'); ok('period must be within the admin\'s periods per day');
assert.equal(setPeriod(st, 0, '2099-01-01', 1, { sub: 10 }).code, 'date_future'); assert.equal(setPeriod(st, 0, '2026-02-30', 1, { sub: 10 }).code, 'date_format'); ok('future and impossible dates refused');
assert.ok(setPeriod(st, 0, D, 1, { sub: 10 }).ok);
assert.ok(markStudent(st, 0, D, 1, 'S1', { status: 'A' }).changed); assert.ok(markStudent(st, 0, D, 1, 'S1', { reason: 'Sick', by: 'Parent', note: 'fever' }).ok);
assert.equal(getMark(st, 0, D, 1, 'S1').r, 'Sick'); ok('absent with reason, informed-by and note');
assert.equal(markStudent(st, 0, D, 1, 'S2', { status: 'X' }).code, 'status'); assert.equal(markStudent(st, 0, D, 1, 'S1', { by: 'Neighbour' }).code, 'informed_by'); ok('bad status and bad informed-by refused');
assert.ok(markStudent(st, 0, D, 1, 'S2', { status: 'P', reason: 'Sick' }).ok); assert.equal(getMark(st, 0, D, 1, 'S2').r, ''); ok('a reason is kept only for absent or leave');
assert.ok(markStudent(st, 0, D, 1, 'S1', { status: 'P' }).ok); assert.equal(getMark(st, 0, D, 1, 'S1').r, ''); ok('changing absent to present clears the reason');
markStudent(st, 0, D, 1, 'S1', { status: 'A', reason: 'Travel', by: 'Student' });
let c = periodSummary(st, 0, D, 1); assert.deepEqual([c.P, c.A, c.unmarked], [1, 1, 1]); ok('summary: unmarked is not absent');
assert.equal(markAllPresent(st, 0, D, 1).n, 1); c = periodSummary(st, 0, D, 1); assert.deepEqual([c.P, c.A, c.unmarked], [2, 1, 0]); ok('all present fills only the unmarked');
// copy to the next period of the same teacher
let r = copyPeriod(st, 0, D, 1, 2); assert.ok(r.ok); assert.equal(r.n, 3); assert.equal(getMark(st, 0, D, 2, 'S1').r, 'Travel'); ok('copy to the next period brings status, reason and informed-by');
markStudent(st, 0, D, 3, 'S1', { status: 'P' }) ; assert.equal(markStudent(st, 0, D, 3, 'S1', { status: 'P' }).code, 'period_not_open');
setPeriod(st, 0, D, 3, { sub: 11 }); markStudent(st, 0, D, 3, 'S3', { status: 'LV' }); r = copyPeriod(st, 0, D, 1, 3); assert.equal(r.n, 2); assert.equal(getMark(st, 0, D, 3, 'S3').st, 'LV'); ok('copy keeps students already marked in the target');
// special event closes a period
setPeriod(st, 0, D, 4, { sub: 10, ev: 'Sports day' }); assert.equal(markStudent(st, 0, D, 4, 'S1', { status: 'A' }).code, 'event_closed'); assert.equal(periodSummary(st, 0, D, 4).ev, 'Sports day'); ok('a special event closes the period');
r = copyPeriod(st, 0, D, 4, 5); assert.ok(r.event); assert.equal(periodSummary(st, 0, D, 5).ev, 'Sports day'); ok('copying an event period copies the event');
// ledger
const e = st.payload.ledger.entries; assert.ok(e.every((x, i) => x.seq === i + 1)); assert.ok(e.some(x => x.kind === 'pa' && x.rec === `0|pa|${D}|1|S1` && x.field === 'r' && x.val === 'Travel')); assert.ok(e.some(x => x.kind === 'pe' && x.rec === `0|pe|${D}|4` && x.field === 'ev')); ok('every change is a numbered ledger entry');
// no-op changes add nothing
const before = e.length; markStudent(st, 0, D, 1, 'S1', { status: 'A' }); setPeriod(st, 0, D, 1, { sub: 10 }); assert.equal(st.payload.ledger.entries.length, before); ok('repeating the same value adds no entry');
assert.deepEqual(openPeriods(st, 0, D), [1, 2, 3, 4, 5]); ok('open periods are listed in order');
// sufficiency uses the admin's numbers
let s = sufficiency(st, 0); assert.equal(s.days, 1); assert.equal(s.enough, false); setPeriod(st, 0, E, 1, { sub: 10 }); markAllPresent(st, 0, E, 1); s = sufficiency(st, 0); assert.equal(s.days, 2); assert.equal(s.enough, true); ok('sufficiency follows the admin numbers (days and percent marked)');
// reload keeps everything; diffKeys sees attendance changes
const copy = JSON.parse(JSON.stringify(st.payload)); const st2 = createState(copy); assert.equal(getMark(st2, 0, D, 2, 'S1').r, 'Travel'); ok('state rebuilds from the saved payload');
const base = mk(); assert.ok(diffKeys(base, st2).some(k => k.includes('|pa|'))); ok('diffKeys counts attendance changes');
assert.equal(validDate(todayStr()), ''); ok('today is a valid date');
console.log(`ALL PASS (${n})`);
