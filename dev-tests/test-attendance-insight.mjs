// Attendance in the analysis: only used when there is enough of it.
import assert from 'node:assert/strict';
import { insightFor } from '../bal/common/attendance-insight.js';
import { createState } from '../bal/teacher-pack/pack-model.js';
import { setPeriod, markStudent, attendanceData } from '../bal/teacher-pack/pack-attendance.js';
let n = 0; const ok = m => console.log('PASS', ++n, m);
const cfg = { min_pct: 75, min_days: 2 };
assert.equal(insightFor(null, 'S1'), null); assert.equal(insightFor({ cfg, days: 0, slots: 0, by: {} }, 'S1'), null); ok('no attendance, no card');
let r = insightFor({ cfg, days: 1, slots: 2, by: { S1: { P: 2 } } }, 'S1'); assert.equal(r.enough, false); assert.equal(r.band, ''); ok('too few school days: marks are the guide');
r = insightFor({ cfg, days: 3, slots: 10, by: { S1: { P: 2, A: 1 } } }, 'S1'); assert.equal(r.enough, false); assert.equal(r.markedPct, 30); ok('too few periods marked for this student');
r = insightFor({ cfg, days: 3, slots: 10, by: { S1: { P: 9, A: 1 } } }, 'S1'); assert.deepEqual([r.enough, r.presentPct, r.band, r.absent], [true, 90, 'good', 1]); ok('90% present is good');
r = insightFor({ cfg, days: 3, slots: 10, by: { S1: { P: 8, A: 2 } } }, 'S1'); assert.equal(r.band, 'fair');
r = insightFor({ cfg, days: 3, slots: 10, by: { S1: { P: 6, A: 4 } } }, 'S1'); assert.equal(r.band, 'low'); ok('80% fair, 60% low');
r = insightFor({ cfg, days: 3, slots: 10, by: { S1: { P: 6, L: 2, A: 0, LV: 2 } } }, 'S1'); assert.deepEqual([r.presentPct, r.leave, r.late], [100, 2, 2]); ok('late counts as present, leave is not held against the student');
assert.equal(insightFor({ cfg, days: 3, slots: 10, by: {} }, 'S9').enough, false); ok('a student with nothing marked is not enough');
const st = createState({ format: 1, pack_id: 'x', rev: 0, teacher: { id: 'T', name: 'T' }, attendance_cfg: { periods: 6, min_days: 2, min_pct: 50 },
  sections: [{ class: 'C', section: 'A', role: 'class_teacher', subject_ids: [10], subjects: [{ id: 10, name: 'M' }], students: [{ id: 'S1', name: 'A' }, { id: 'S2', name: 'B' }], tests: [], cells: [], extras: [], pe: [], pa: [] }] });
for (const d of ['2026-12-01', '2026-12-02']) { setPeriod(st, 0, d, 1, { sub: 10 }); markStudent(st, 0, d, 1, 'S1', { status: 'P' }); markStudent(st, 0, d, 1, 'S2', { status: 'A', reason: 'Sick', by: 'Parent' }); }
setPeriod(st, 0, '2026-12-02', 2, { sub: 10, ev: 'Sports day' });
const d = attendanceData(st, 0); assert.deepEqual([d.days, d.slots, d.by.S1.P, d.by.S2.A, d.cfg.min_days], [2, 2, 2, 2, 2]); ok('pack attendance becomes analysis data; an event period is not counted (2 days, 2 periods)');
console.log(`ALL PASS (${n})`);
