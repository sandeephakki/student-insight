// Teacher Pack adapter for the parent report: reads one section of the pack and hands the pure report model what it needs.
import { reportModel } from '../common/parent-report.js';

/** Sections the teacher may report on: the classes she is class teacher of. */
export const reportSections = st => (st.payload.sections || []).map((s, i) => ({ i, s })).filter(x => x.s.role === 'class_teacher');

/** Present / counted periods for each student in [from, to]. Leave is not counted; late counts as present; event periods are skipped. */
export function attendanceBetween(sec, from, to) {
  const open = new Set(); (sec.pe || []).forEach(h => { if (!h.ev && h.d >= from && h.d <= to) open.add(`${h.d}|${h.p}`); });
  const by = {};
  for (const m of sec.pa || []) {
    if (!m.st || !open.has(`${m.d}|${m.p}`) || m.st === 'LV') continue;
    const a = (by[m.s] = by[m.s] || { present: 0, total: 0 }); a.total++; if (m.st === 'P' || m.st === 'L') a.present++;
  }
  return by;
}

export function reportModelsFor(st, i, { from, to, studentId = '', fmt, labels }) {
  const p = st.payload, sec = p.sections[i], by = attendanceBetween(sec, from, to);
  const students = (sec.students || []).filter(s => !studentId || s.id === studentId);
  const subjects = (sec.subjects || []).map(s => ({ id: s.id, name: s.name }));
  const className = `${sec.class}${sec.section ? ' ' + sec.section : ''}`;
  return students.map(s => reportModel({ inst: p.institution || {}, yearLabel: p.year_label || '', className, student: { id: s.id, name: s.name }, from, to, subjects, chapters: sec.ch || [], taught: sec.tg || [], attendance: by[s.id] || null, teacherName: p.teacher?.name || '', fmt, labels }));
}
