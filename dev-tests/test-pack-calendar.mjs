import assert from 'node:assert/strict';
import { dayInfo, isOffDay } from '../bal/teacher-pack/pack-calendar.js';
import { migratePayload, SECTION_VERSIONS } from '../bal/teacher-pack/pack-migrate.js';
let n = 0; const ok = m => console.log('ok', ++n, m);
const p = { calendar: { v: 1, rule: { start_day: '2026-06-01', end_day: '2027-03-31', week_off: [0], sat_work: '1,3' }, days: [
  { day: '2026-12-16', kind: 'holiday', name: 'Local fair' }, { day: '2026-12-20', kind: 'work', name: 'Make-up' }, { day: '2026-12-18', kind: 'half', name: '' }] } };
assert.equal(dayInfo(p, '2026-12-15').status, 'working'); ok('a Tuesday works');
assert.deepEqual(dayInfo(p, '2026-12-16'), { status: 'holiday', name: 'Local fair' }); ok('a listed holiday');
assert.equal(dayInfo(p, '2026-12-20').status, 'working'); ok('a listed working Sunday wins over the week');
assert.equal(dayInfo(p, '2026-12-18').status, 'half'); ok('half day');
assert.equal(dayInfo(p, '2026-12-13').status, 'weekly_off'); ok('Sunday off');
assert.deepEqual(['05', '12', '19', '26'].map(d => dayInfo(p, `2026-12-${d}`).status), ['working', 'weekly_off', 'working', 'weekly_off']); ok('1st and 3rd Saturdays work');
assert.equal(dayInfo(p, '2027-05-01').status, 'outside'); ok('outside the year');
assert.equal(dayInfo({}, '2026-12-15').status, 'unknown'); ok('old pack without a calendar is fine');
assert.ok(isOffDay(dayInfo(p, '2026-12-13')) && !isOffDay(dayInfo(p, '2026-12-18'))); ok('half days are not off days');
const old = { format: 1, calendar: p.calendar, manifest: { pack_format: 1, sections_v: { marks: 1 } } }; migratePayload(old);
assert.equal(old.manifest.sections_v.calendar, 1); assert.equal(old.manifest.sections_v.timetable, 1); assert.equal(SECTION_VERSIONS.calendar, 1); ok('manifest lists the calendar and timetable sections');
console.log(`ALL PASS (${n})`);
