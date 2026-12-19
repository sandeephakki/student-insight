// Pack container: version gate, section migrations, unknown parts survive.
import assert from 'node:assert/strict';
import { migratePayload, SECTION_VERSIONS } from '../bal/teacher-pack/pack-migrate.js';
import { createState, toPayload } from '../bal/teacher-pack/pack-model.js';
let n = 0; const ok = m => console.log('PASS', ++n, m);
const base = () => ({ format: 1, pack_id: 'x', rev: 0, teacher: { id: 'T', name: 'T' }, sections: [] });
let p = base(); assert.deepEqual(migratePayload(p), []); assert.deepEqual(p.manifest.sections_v, SECTION_VERSIONS); assert.equal(p.manifest.pack_format, 1); ok('an old pack without a manifest is read as version 1');
assert.throws(() => migratePayload({ ...base(), format: 2 }), /pack_newer_version/); ok('a newer container is refused');
assert.throws(() => migratePayload({ ...base(), manifest: { sections_v: { attendance: 2 } } }), /pack_newer_version/); ok('a newer section is refused');
const cur = { marks: 3, extra: 1 }, steps = { marks: { 1: q => { q.log = (q.log || '') + 'a'; }, 2: q => { q.log += 'b'; } } };
p = { ...base(), manifest: { sections_v: { marks: 1 } } }; assert.deepEqual(migratePayload(p, steps, cur), ['marks:1>2', 'marks:2>3']); assert.equal(p.log, 'ab'); assert.equal(p.manifest.sections_v.marks, 3); ok('an older section is walked up one step at a time, in order');
p = { ...base(), manifest: { sections_v: { marks: 1 } } }; assert.throws(() => migratePayload(p, { marks: { 1: () => {} } }, cur), /pack_newer_version/); ok('a missing step stops the open instead of guessing');
const f = { ...base(), manifest: { sections_v: { future_grades: 4 }, note: 'keep' }, future_grades: [{ a: 1 }] };
const st = createState(f), back = toPayload(st);
assert.deepEqual(back.future_grades, [{ a: 1 }]); assert.equal(back.manifest.sections_v.future_grades, 4); assert.equal(back.manifest.note, 'keep'); ok('unknown sections and keys pass through untouched');
console.log(`ALL PASS (${n})`);
