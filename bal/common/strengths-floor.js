// Strengths and floor (paid only: Pack teachers and Pro). Pure logic, no DOM.
// For one student it sorts the subjects that have enough marks into three honest groups and leaves the rest alone:
//   shine  = clearly strong, worth stretching          rise   = growing or above the class, ready to go further
//   steady = near the pass line, only needs to stay safely above it
// Nobody is forced into a group. With too little data it says so instead of guessing.

export const MIN_SUBJECTS = 2;   // subjects that have enough marks
export const MIN_TESTS = 2;      // marks a subject needs before we talk about its trend
const SHINE_AVG = 75;            // a strong score on its own
const SHINE_OVER_CLASS = 10;     // or this far above the class and at least SHINE_MIN
const SHINE_MIN = 60;
const RISE_TREND = 4;            // points gained across the tests
const STEADY_ROOM = 10;          // within this of the pass line
const SOFT_ROOM = 20;            // within this of the pass line and falling

const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const r0 = n => Math.round(n);

/** Change across the tests: last minus first for 2–3 marks, last two against first two for 4 or more. */
export function trendOf(series) {
  const n = series.length;
  if (n < 2) return 0;
  return n >= 4 ? mean(series.slice(-2)) - mean(series.slice(0, 2)) : series[n - 1] - series[0];
}

/**
 * rows: [{ subject, series: [percent per test, nulls already removed], classAvg: number|null }]
 * floor: the institution's pass line in percent.
 * Returns { enough, reason, shine, rise, steady, best } where each item is { subject, avg, classAvg, trend, kind }.
 */
export function strengthsFloor(rows, floor) {
  const usable = (rows || []).filter(r => r && Array.isArray(r.series) && r.series.length >= MIN_TESTS);
  if (usable.length < MIN_SUBJECTS) return { enough: false, reason: (rows || []).some(r => r && r.series && r.series.length) ? 'tests' : 'subjects', shine: [], rise: [], steady: [], best: null };
  const out = { enough: true, reason: null, shine: [], rise: [], steady: [], best: null };
  const f = Number.isFinite(floor) ? floor : 35;
  for (const r of usable) {
    const avg = mean(r.series), trend = trendOf(r.series), latest = r.series[r.series.length - 1];
    const cls = Number.isFinite(r.classAvg) ? r.classAvg : null;
    const item = { subject: r.subject, avg: r0(avg), classAvg: cls === null ? null : r0(cls), trend: r0(trend), latest: r0(latest), kind: '' };
    const falling = trend <= -RISE_TREND, rising = trend >= RISE_TREND;
    if (avg < f + STEADY_ROOM || latest < f + 5 || (avg < f + SOFT_ROOM && falling)) { item.kind = falling ? 'steady_falling' : 'steady'; out.steady.push(item); }
    else if (avg >= SHINE_AVG || (cls !== null && avg >= cls + SHINE_OVER_CLASS && avg >= SHINE_MIN)) { item.kind = falling ? 'shine_falling' : 'shine'; out.shine.push(item); }
    else if (rising || (cls !== null && avg >= cls + 3)) { item.kind = rising ? 'rise_up' : 'rise_above'; out.rise.push(item); }
  }
  const byAvg = (a, b) => b.avg - a.avg;
  out.shine.sort(byAvg); out.rise.sort(byAvg); out.steady.sort((a, b) => a.avg - b.avg);
  out.best = [...out.shine, ...out.rise, ...out.steady].sort(byAvg)[0] || null;
  return out;
}
