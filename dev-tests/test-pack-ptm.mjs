// PTM notes in the pack: validation, ledger entries, diff, and replay onto a refreshed pack.
import assert from 'node:assert/strict';
import { createState } from '../bal/teacher-pack/pack-model.js';
import { mergeRefresh } from '../bal/teacher-pack/pack-merge.js';
import { saveNote, deleteNote, listNotes, getNote } from '../bal/teacher-pack/pack-ptm.js';
let n = 0; const ok = (m) => { n++; console.log('ok', m); };
const mk = role => createState({ pack_format: 1, ledger: { entries: [], seq: 0 }, sections: [{ class_id: 1, class: '7', section: 'A', role, subject_ids: [1], students: [{ id: 's1', name: 'Asha' }, { id: 's2', name: 'Ravi' }], subjects: [{ id: 1, name: 'Maths' }], tests: [], cells: [], extras: [], ptm: [] }] });
const T = '2026-12-19';
let st = mk('class_teacher');
let r = saveNote(st, 0, { s: 's1', d: '2026-12-18', who: 'mother', topics: ['marks', 'health'], text: 'Will study daily', follow: '2027-01-10' }, T);
assert.ok(r.ok && r.changed); assert.equal(st.changes, 1); assert.equal(st.payload.ledger.entries.at(-1).kind, 'pt'); ok('save adds note and one ledger entry');
assert.equal(listNotes(st, 0, 's1').length, 1); assert.equal(listNotes(st, 0, 's2').length, 0); ok('listed per student');
assert.equal(saveNote(st, 0, { id: r.id, s: 's1', d: '2026-12-18', who: 'mother', topics: ['marks', 'health'], text: 'Will study daily', follow: '2027-01-10' }, T).changed, false); ok('same values = no change');
for (const [v, c] of [[{ s: 's9', d: T }, 'student'], [{ s: 's1', d: '2026-13-01' }, 'date'], [{ s: 's1', d: '2026-12-30' }, 'future'], [{ s: 's1', d: T, who: 'uncle' }, 'who'], [{ s: 's1', d: T, topics: ['gossip'] }, 'topic'], [{ s: 's1', d: T, text: 'x'.repeat(1001) }, 'text'], [{ s: 's1', d: T, follow: '2026-12-01' }, 'follow'], [{ id: 'nope', s: 's1', d: T }, 'unknown']]) assert.equal(saveNote(st, 0, v, T).code, c, c);
ok('bad input refused with a code');
assert.equal(saveNote(mk('subject_teacher'), 0, { s: 's1', d: T }, T).code, 'not_class_teacher'); ok('subject teacher cannot write');
assert.ok(saveNote(st, 0, { id: r.id, s: 's1', d: '2026-12-18', who: 'father', topics: [], text: 'Edited', follow: '' }, T).changed); assert.equal(getNote(st, 0, r.id).who, 'father'); ok('edit works');
assert.ok(deleteNote(st, 0, r.id).ok); assert.equal(listNotes(st, 0, 's1').length, 0); assert.equal(JSON.parse(st.payload.ledger.entries.at(-1).val), null); ok('delete writes null entry');
// refresh replay: a note written after Pro's last intake survives a refreshed pack; a deleted one stays deleted
{
  const a = mk('class_teacher'); a.payload.pack_id = 'p1';
  const early = saveNote(a, 0, { s: 's1', d: '2026-12-18', who: 'mother', topics: ['marks'], text: 'early', follow: '' }, T).id;
  const seq = a.payload.ledger.entries.at(-1).seq, hash = a.payload.ledger.entries.at(-1).hash;
  const late = saveNote(a, 0, { s: 's1', d: '2026-12-19', who: 'father', topics: [], text: 'late', follow: '' }, T).id;
  const gone = saveNote(a, 0, { s: 's2', d: '2026-12-19', who: 'father', topics: [], text: 'gone', follow: '' }, T).id;
  deleteNote(a, 0, gone);
  const fresh = JSON.parse(JSON.stringify(mk('class_teacher').payload)); fresh.pack_id = 'p1'; fresh.ledger = { entries: [], base: { seq, hash } };
  fresh.sections[0].ptm = [{ id: early, s: 's1', d: '2026-12-18', who: 'mother', topics: ['marks'], text: 'early', follow: '' }];
  const r = mergeRefresh(a, fresh); assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(getNote(r.state, 0, early)?.text, 'early'); assert.equal(getNote(r.state, 0, late)?.text, 'late'); assert.equal(getNote(r.state, 0, gone), null);
  ok('refresh replay keeps the note written after intake and the deletion');
}
console.log(`ALL PASS (${n})`);
