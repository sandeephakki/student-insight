// Teacher Pack: the teacher's own timetable (payload.timetable, built in Pro). Pure functions, no DOM.
//   timetable = { v, shapes: [{ id, name, is_half, slots: [{ kind, minutes, start, end, period }] }],
//                 weekdays: [{ weekday 1..6, template_id }], lessons: [{ weekday, period, class, section, subject_id, subject, group }],
//                 covers: [{ d, p, class, section, subject_id, subject, role: 'take'|'away', other, note }] }   (one-day cover, built in Pro)
// todayPlan(payload, 'YYYY-MM-DD') -> null when the pack has no timetable, otherwise
//   { status: 'working'|'half'|'holiday'|'weekly_off'|'noschool', name, rows: [{ kind: 'period'|'break', period, start, end, minutes, lessons: [...] }] }
import { dayInfo } from './pack-calendar.js';

export function todayPlan(payload, iso) {
  const tt = payload && payload.timetable;
  if (!tt || !(tt.shapes || []).length) return null;
  const info = dayInfo(payload, iso), [y, m, d] = iso.split('-').map(Number), wd = new Date(y, m - 1, d).getDay();
  if (info.status === 'holiday' || info.status === 'weekly_off') return { status: info.status, name: info.name, rows: [] };
  const map = (tt.weekdays || []).find(w => w.weekday === wd);
  if (!map) return { status: 'noschool', name: '', rows: [] };
  const half = info.status === 'half' ? tt.shapes.find(s => s.is_half) : null;
  const shape = half || tt.shapes.find(s => s.id === map.template_id);
  if (!shape) return { status: 'noschool', name: '', rows: [] };
  const covers = (tt.covers || []).filter(c => c.d === iso);
  const lessonsAt = p => {
    const mine = (tt.lessons || []).filter(l => l.weekday === wd && l.period === p).map(l => {
      const c = covers.find(x => x.role === 'away' && x.p === p && x.class === l.class && (x.section || '') === (l.section || '') && x.subject_id === l.subject_id);
      return c ? { ...l, covered_by: c.other } : l;
    });
    const taking = covers.filter(c => c.role === 'take' && c.p === p).map(c => ({ weekday: wd, period: p, class: c.class, section: c.section, subject_id: c.subject_id, subject: c.subject, group: '', cover_for: c.other, note: c.note || '' }));
    return mine.concat(taking);
  };
  const rows = shape.slots.map(s => ({
    kind: s.kind === 'period' ? 'period' : 'break', period: s.period || null, start: s.start, end: s.end, minutes: s.minutes,
    lessons: s.kind === 'period' ? lessonsAt(s.period) : [],
  }));
  return { status: info.status === 'half' ? 'half' : 'working', name: info.name, rows };
}

/** The index of the pack section (class + section) a lesson belongs to, or -1 when the teacher has no marks section for it. */
export const sectionIndexFor = (payload, lesson) => (payload.sections || []).findIndex(s => s.class === lesson.class && (s.section || '') === (lesson.section || ''));
