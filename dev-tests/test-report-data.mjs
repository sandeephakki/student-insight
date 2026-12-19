// Report maths reads marks exactly like the workbook import does (audit 2026-12-05, finding 6).
import { testMatrix } from '../bal/common/report-data.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const setup = { subjects: ['Maths'], tests: [{ name: 'T1', maxMarks: { Maths: 100 } }] };
const cell = raw => testMatrix({ testData: { T1: { marks: { Maths: raw }, absents: 0, remark: '' } } }, setup)[0].cells[0];
ok(cell(47).v === 47 && cell('47').v === 47 && cell('23.5').v === 23.5 && cell('1,234').v === 100, 'numbers, decimals and grouped numbers are read (clamped to the maximum)');
ok(cell('1e2').v === null, '"1e2" is not 100 (it is not a mark)');
ok(cell('12abc').v === null && cell('10/20').v === null, 'partly numeric text is not a mark');
ok(cell('AB').v === null && cell('').v === null && cell(undefined).v === null && cell(null).v === null, 'AB / blank stay absent');
process.exit(fail ? 1 : 0);
