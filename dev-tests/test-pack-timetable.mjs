import assert from 'node:assert/strict';
import { todayPlan, sectionIndexFor } from '../bal/teacher-pack/pack-timetable.js';
let n = 0; const ok = m => console.log('ok', ++n, m);
const slot = (kind, minutes, start, end, period = null) => ({ kind, minutes, start, end, period });
const full = { id: 1, name: 'Full day', is_half: false, slots: [slot('period', 40, '09:00', '09:40', 1), slot('period', 40, '09:40', '10:20', 2), slot('short_break', 10, '10:20', '10:30'), slot('period', 40, '10:30', '11:10', 3)] };
const half = { id: 2, name: 'Half day', is_half: true, slots: [slot('period', 30, '09:00', '09:30', 1), slot('period', 30, '09:30', '10:00', 2)] };
const p = { sections: [{ class: 'Class-7', section: 'A' }, { class: 'Class-8', section: '' }],
  calendar: { v: 1, rule: { start_day: '2026-06-01', end_day: '2027-03-31', week_off: [0], sat_work: '1,3' }, days: [{ day: '2026-12-16', kind: 'holiday', name: 'Local fair' }, { day: '2026-12-18', kind: 'half', name: '' }] },
  timetable: { v: 1, shapes: [full, half], weekdays: [1, 2, 3, 4, 5].map(w => ({ weekday: w, template_id: 1 })),
    lessons: [{ weekday: 2, period: 1, class: 'Class-7', section: 'A', subject_id: 1, subject: 'Maths', group: '' }, { weekday: 2, period: 3, class: 'Class-8', section: '', subject_id: 1, subject: 'Maths', group: '' },
              { weekday: 5, period: 1, class: 'Class-7', section: 'A', subject_id: 1, subject: 'Maths', group: 'Hindi' }] } };
const tue = todayPlan(p, '2026-12-15');
assert.equal(tue.status, 'working'); assert.deepEqual(tue.rows.map(r => r.kind), ['period', 'period', 'break', 'period']); ok('a working Tuesday lists periods and the break');
assert.equal(tue.rows[0].lessons[0].subject, 'Maths'); assert.equal(tue.rows[1].lessons.length, 0); assert.equal(tue.rows[3].lessons[0].class, 'Class-8'); ok('her lessons sit in the right periods, free periods are empty');
assert.equal(tue.rows[2].start, '10:20'); ok('clock times come from the day shape');
const fri = todayPlan(p, '2026-12-18'); assert.equal(fri.status, 'half'); assert.equal(fri.rows.length, 2); assert.equal(fri.rows[0].lessons[0].group, 'Hindi'); ok('a listed half day uses the half-day shape');
assert.equal(todayPlan(p, '2026-12-16').status, 'holiday'); assert.equal(todayPlan(p, '2026-12-16').name, 'Local fair'); assert.equal(todayPlan(p, '2026-12-16').rows.length, 0); ok('a holiday has no periods and carries its name');
assert.equal(todayPlan(p, '2026-12-20').status, 'weekly_off'); ok('Sunday is a weekly off day');
assert.equal(todayPlan(p, '2026-12-19').status, 'noschool'); ok('a working Saturday with no day shape is "no school"');
assert.equal(todayPlan({ sections: [] }, '2026-12-15'), null); ok('an older pack without a timetable gives null');
assert.equal(sectionIndexFor(p, tue.rows[0].lessons[0]), 0); assert.equal(sectionIndexFor(p, tue.rows[3].lessons[0]), 1); assert.equal(sectionIndexFor(p, { class: 'Class-9', section: '' }), -1); ok('a lesson finds its marks section');
// One-day cover (Tuesday 15 Dec 2026): her period 1 Maths is taken by Ravi; she takes Class-9 period 2 for Meena.
const cv = { ...p, timetable: { ...p.timetable, covers: [
  { d: '2026-12-15', p: 1, class: 'Class-7', section: 'A', subject_id: 1, subject: 'Maths', role: 'away', other: 'Ravi Kumar', note: '' },
  { d: '2026-12-15', p: 2, class: 'Class-9', section: '', subject_id: 3, subject: 'Science', role: 'take', other: 'Meena Iyer', note: 'Lab' },
  { d: '2026-12-22', p: 3, class: 'Class-8', section: '', subject_id: 1, subject: 'Maths', role: 'away', other: 'Ravi Kumar', note: '' }] } };
const c15 = todayPlan(cv, '2026-12-15');
assert.equal(c15.rows[0].lessons[0].covered_by, 'Ravi Kumar'); assert.equal(c15.rows[0].lessons.length, 1); ok('a period someone else covers stays in her day, marked "covered by"');
assert.equal(c15.rows[1].lessons[0].cover_for, 'Meena Iyer'); assert.equal(c15.rows[1].lessons[0].subject, 'Science'); assert.equal(c15.rows[1].lessons[0].note, 'Lab'); ok('a period she covers appears in the free slot, marked "cover for"');
assert.equal(c15.rows[3].lessons[0].covered_by, undefined); ok('a cover on another date does not touch other days');
assert.equal(sectionIndexFor(cv, c15.rows[1].lessons[0]), -1); ok('a cover for a class not in her pack has no marks section');
assert.equal(todayPlan(p, '2026-12-15').rows[0].lessons[0].covered_by, undefined); ok('a pack without covers is unchanged');
console.log(`ALL PASS (${n})`);
