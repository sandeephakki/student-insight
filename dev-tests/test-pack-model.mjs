// Teacher Pack model: privileges, marks rules, workbook shape.
import { createState, setMark, setAttendance, parseMarks, toWorkbookRows, toPayload, showCell, getCell } from '../bal/teacher-pack/pack-model.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const sec = (role, subject_ids, extras = true) => ({
  class_id: 1, class: 'Class-7', section: 'A', role, subject_ids,
  students: [{ id: 'S1', name: 'Anil', gender: 'M' }, { id: 'S2', name: 'Bina', gender: 'F' }],
  subjects: [{ id: 1, name: 'Maths' }, { id: 2, name: 'Science' }], tests: [{ id: 9, name: 'Unit 1', date: '2026-08-01', max: { 1: 50, 2: 50 } }],
  cells: ['S1', 'S2'].flatMap(s => [1, 2].map(sub => ({ t: 9, s, sub, st: s === 'S2' && sub === 1 ? 'AB' : 'P', v: s === 'S2' && sub === 1 ? null : 30 }))),
  extras: extras ? [{ t: 9, s: 'S1', absent: 0, remark: '' }, { t: 9, s: 'S2', absent: 1, remark: 'Fever' }] : [],
});
const pay = (...s) => ({ format: 1, pack_id: 'p', rev: 0, year: 2026, institution: { name: 'X School' }, teacher: { name: 'Asha' }, sections: s });
const st = createState(pay(sec('class_teacher', [1, 2])));
ok(setMark(st, 0, 9, 'S1', 1, '45').ok && getCell(st, 0, 9, 'S1', 1).v === 45 && st.dirty, 'class teacher edits marks');
ok(setMark(st, 0, 9, 'S1', 1, '51').code === 'max', 'over max refused');
ok(setMark(st, 0, 9, 'S1', 1, '4x').code === 'type', 'letters refused');
ok(setMark(st, 0, 9, 'S1', 1, '4.555').code === 'type', 'three decimals refused');
ok(setMark(st, 0, 9, 'S1', 1, 'ab').ok && showCell(getCell(st, 0, 9, 'S1', 1)) === 'AB', 'ab -> AB');
ok(setMark(st, 0, 9, 'S1', 1, '').ok && showCell(getCell(st, 0, 9, 'S1', 1)) === '', 'empty clears');
ok(setAttendance(st, 0, 9, 'S2', { absent: '3', remark: 'Better' }).ok, 'class teacher edits absent days and remark');
ok(setAttendance(st, 0, 9, 'S2', { absent: '-1' }).code === 'days' && setAttendance(st, 0, 9, 'S2', { absent: '400' }).code === 'days', 'bad days refused');
ok(setAttendance(st, 0, 9, 'S2', { remark: 'x'.repeat(1001) }).code === 'remark_long', 'long remark refused');
setAttendance(st, 0, 9, 'S2', { remark: 'a‮b\u0007c' }); ok(getCell(st, 0, 9, 'S2', 2) && st.extras.get('0|9|S2').remark === 'abc', 'hidden control characters stripped');
const sub = createState(pay(sec('subject_teacher', [1], false)));
ok(setMark(sub, 0, 9, 'S1', 2, '10').code === 'not_yours', 'subject teacher cannot edit another subject');
ok(setMark(sub, 0, 9, 'S1', 1, '10').ok, 'subject teacher edits her own subject');
ok(setAttendance(sub, 0, 9, 'S1', { remark: 'hi' }).code === 'not_yours', 'subject teacher cannot write remarks');
ok(parseMarks('0', 50).v === 0 && parseMarks('50', 50).ok && !parseMarks('-1', 50).ok, 'edge marks');
const wb = toWorkbookRows(st, 0);
ok(wb.sheets.map(s => s.name).join() === 'SETUP,STUDENTS,Unit 1', 'sheet names');
const t = wb.sheets[2].rows; ok(t[0].join() === 'Student ID,Maths Marks,Science Marks,Absent Days,Remark', 'class teacher sheet header');
ok(t[2][1] === null, 'AB goes to the analysis as a blank (the analysis reads blank as absent, and no "invalid number" warning)');
const ts = toWorkbookRows(sub, 0).sheets[2].rows; ok(ts[0].join() === 'Student ID,Maths Marks,Science Marks', 'subject teacher sheet has no absent/remark columns');
ok(toPayload(st).rev === 1 && st.payload.rev === 0, 'save bumps rev on a copy');
process.exit(fail ? 1 : 0);
