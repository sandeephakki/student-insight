// Teacher Pack adapter for the PTM briefing: reads one class-teacher section and hands the pure briefing model what it needs.
import { briefingModel } from '../common/ptm-briefing.js';
import { attendanceBetween } from './pack-parent-report.js';

export function briefingModelsFor(st, i, { studentId = '', fmt, labels }) {
  const p = st.payload, sec = p.sections[i], by = attendanceBetween(sec, '0000-01-01', '9999-12-31');
  const students = (sec.students || []).filter(s => !studentId || s.id === studentId);
  const subjects = (sec.subjects || []).map(s => ({ id: s.id, name: s.name }));
  const className = `${sec.class}${sec.section ? ' ' + sec.section : ''}`;
  return students.map(s => briefingModel({ inst: p.institution || {}, yearLabel: p.year_label || '', className, student: { id: s.id, name: s.name }, subjects, tests: sec.tests || [], cells: sec.cells || [], extras: sec.extras || [],
    attendance: by[s.id] || null, chapters: sec.ch || [], taught: sec.tg || [], notes: (sec.ptm || []).filter(n => n.s === s.id).sort((a, b) => a.d.localeCompare(b.d)), teacherName: (p.teacher && p.teacher.name) || '', fmt, labels }));
}
