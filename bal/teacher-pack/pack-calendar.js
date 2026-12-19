// Teacher Pack: the school calendar the admin set in Pro (payload.calendar = { v, rule, days }). Same rules as Pro's calendar.rs.
//   rule: { start_day, end_day, week_off: [0..5], sat_work: 'all' | 'none' | '1,3' ... }, days: [{ day, kind: holiday|half|work, name }]
// dayInfo(payload, 'YYYY-MM-DD') -> { status: 'working'|'half'|'weekly_off'|'holiday'|'outside'|'unknown', name }
export function dayInfo(payload, iso) {
  const cal = payload && payload.calendar;
  if (!cal || !cal.rule) return { status: 'unknown', name: '' };
  const listed = (cal.days || []).find(d => d.day === iso);
  if (listed) return { status: listed.kind === 'holiday' ? 'holiday' : listed.kind === 'half' ? 'half' : 'working', name: listed.name || '' };
  if (iso < cal.rule.start_day || iso > cal.rule.end_day) return { status: 'outside', name: '' };
  const [y, m, d] = iso.split('-').map(Number), wd = new Date(y, m - 1, d).getDay();
  if (wd === 6) {
    const nth = Math.floor((d - 1) / 7) + 1, r = String(cal.rule.sat_work || 'all');
    const works = r === 'all' ? true : r === 'none' ? false : r.split(',').map(Number).includes(nth);
    return { status: works ? 'working' : 'weekly_off', name: '' };
  }
  return { status: (cal.rule.week_off || []).includes(wd) ? 'weekly_off' : 'working', name: '' };
}
export const isOffDay = info => info.status === 'holiday' || info.status === 'weekly_off';
