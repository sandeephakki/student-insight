// Pack ledger: entries are numbered and hash-chained; any edit is detected. Also writes the golden file Pro's Rust test reads.
import fs from 'fs';
import { createState, setMark, setAttendance } from '../bal/teacher-pack/pack-model.js';
import { sealLedger, verifyLedger } from '../bal/teacher-pack/pack-ledger.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const sec = { class_id: 1, class: 'Class-7', section: 'A', role: 'class_teacher', subject_ids: [1, 2],
  students: [{ id: 'S1', name: 'Anil' }, { id: 'S2', name: 'Bina' }], subjects: [{ id: 1, name: 'Maths' }, { id: 2, name: 'Science' }],
  tests: [{ id: 9, name: 'Unit 1', max: { 1: 50, 2: 50 } }],
  cells: ['S1', 'S2'].flatMap(s => [1, 2].map(sub => ({ t: 9, s, sub, st: 'P', v: 30 }))),
  extras: [{ t: 9, s: 'S1', absent: 0, remark: '' }, { t: 9, s: 'S2', absent: 1, remark: 'Fever' }] };
const st = createState({ format: 1, pack_id: 'p', rev: 0, year: 2026, institution: { name: 'X' }, teacher: { id: '2026T0007', name: 'Asha' }, sections: [sec] });
ok(st.payload.ledger.entries.length === 0, 'new pack starts with an empty ledger');
setMark(st, 0, 9, 'S1', 1, '45'); setMark(st, 0, 9, 'S2', 2, 'ab'); setAttendance(st, 0, 9, 'S2', { absent: '3', remark: 'Better ✓ ಕನ್ನಡ' });
ok(st.payload.ledger.entries.length === 4, 'each change is one entry (mark, mark, absent, remark)');
setMark(st, 0, 9, 'S1', 1, '45'); ok(st.payload.ledger.entries.length === 4, 'saving the same value again adds nothing');
await sealLedger(st.payload);
const L = st.payload.ledger.entries;
ok(L.every((e, i) => e.seq === i + 1 && e.hash.length === 64 && e.prev === (i ? L[i - 1].hash : '0')), 'entries numbered 1..n and chained');
ok((await verifyLedger(st.payload)).ok, 'chain verifies');
setMark(st, 0, 9, 'S1', 2, '12'); await sealLedger(st.payload);
ok(L.length === 5 && (await verifyLedger(st.payload)).ok && L[0].hash === st.payload.ledger.entries[0].hash, 'later entries extend the chain, old entries unchanged');
const bad = JSON.parse(JSON.stringify(st.payload)); bad.ledger.entries[1].val = '99';
ok(!(await verifyLedger(bad)).ok && (await verifyLedger(bad)).seq === 2, 'an edited entry is detected at its number');
const gap = JSON.parse(JSON.stringify(st.payload)); gap.ledger.entries.splice(2, 1);
ok(!(await verifyLedger(gap)).ok, 'a removed entry is detected');
fs.writeFileSync(new URL('./ledger-golden.json', import.meta.url), JSON.stringify({ ledger: st.payload.ledger }, null, 1));
if (fail) { console.log('FAILED', fail); process.exit(1); } console.log('ALL PASS');
