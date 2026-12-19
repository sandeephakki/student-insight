// Portion model: rules, ledger entry, diff, reload.
import assert from 'node:assert/strict';
import { createState, diffKeys, toPayload } from '../bal/teacher-pack/pack-model.js';
import { setPortion, toggleChapter, getPortion, chaptersFor } from '../bal/teacher-pack/pack-portion.js';
let n = 0; const ok = m => console.log('PASS', ++n, m);
const mk = (pt = []) => createState({ format: 1, pack_id: 'x', rev: 0, teacher: { id: 'T1', name: 'T' },
  sections: [{ class: 'Class-7', section: 'A', role: 'subject_teacher', subject_ids: [10], subjects: [{ id: 10, name: 'Maths' }, { id: 12, name: 'Hindi' }],
    students: [{ id: 'S1', name: 'A' }], tests: [{ id: 5, name: 'Unit 1', max: {} }], cells: [], extras: [],
    ch: [{ id: 1, sub: 10, no: '1', name: 'Fractions' }, { id: 2, sub: 10, no: '2', name: 'Decimals' }, { id: 3, sub: 12, no: '1', name: 'Varnamala' }], pt }] });
let st = mk();
assert.equal(chaptersFor(st.payload.sections[0], 10).length, 2); ok('only her subject\'s chapters are offered');
assert.equal(setPortion(st, 0, 5, 12, [3]).code, 'not_yours'); ok('another subject is refused');
assert.equal(setPortion(st, 0, 9, 10, [1]).code, 'no_test'); ok('unknown test is refused');
assert.equal(setPortion(st, 0, 5, 10, [3]).code, 'chapter'); ok('a chapter of another subject is refused');
assert.ok(setPortion(st, 0, 5, 10, [2, 1, 2]).changed); assert.deepEqual(getPortion(st, 0, 5, 10), [1, 2]); ok('sorted and de-duplicated');
const e = st.payload.ledger.entries.at(-1); assert.deepEqual([e.kind, e.rec, e.field, e.val], ['po', '0|po|5|10', 'c', '1,2']); ok('one ledger entry per change');
assert.equal(setPortion(st, 0, 5, 10, [1, 2]).changed, false); assert.equal(st.payload.ledger.entries.length, 1); ok('same list again changes nothing');
assert.ok(toggleChapter(st, 0, 5, 10, 1).changed); assert.deepEqual(getPortion(st, 0, 5, 10), [2]); assert.ok(setPortion(st, 0, 5, 10, []).changed); assert.equal(st.payload.ledger.entries.at(-1).val, ''); ok('toggle and clear');
setPortion(st, 0, 5, 10, [1]);
const st2 = createState(JSON.parse(JSON.stringify(toPayload(st)))); assert.deepEqual(getPortion(st2, 0, 5, 10), [1]); ok('reload keeps the portion');
assert.ok(diffKeys(mk(), st2).includes('0|po|5|10')); assert.equal(diffKeys(st2, st2).filter(k => k.includes('|po|')).length, 0); ok('diffKeys counts portion changes');
console.log(`ALL PASS (${n})`);
