// Attendance in the analysis (paid only: Pack teachers and Pro). Pure logic, no DOM.
// data = { cfg: { min_pct, min_days }, days: school days with at least one period taken, slots: periods taken (events excluded),
//          by: { [studentId]: { P, A, L, LV } } }
// Attendance is only used when there is enough of it. Until then the marks are the guide and the card says so.
export const BAND_GOOD = 90;   // present share from which attendance is simply a support
export const BAND_FAIR = 75;   // below this it may be part of the story

/** @returns {null | {enough, days, markedPct, marked, slots, presentPct, absent, leave, late, band, needDays, needPct}} null when no attendance exists for this class. */
export function insightFor(data, id) {
  if (!data || !data.slots) return null;
  const c = (data.by && data.by[id]) || {}, P = c.P || 0, A = c.A || 0, L = c.L || 0, LV = c.LV || 0, marked = P + A + L + LV;
  const cfg = data.cfg || {}, needDays = cfg.min_days ?? 20, needPct = cfg.min_pct ?? 75;
  const markedPct = Math.round(100 * marked / data.slots), den = P + A + L;
  const presentPct = den ? Math.round(100 * (P + L) / den) : null;
  const enough = data.days >= needDays && markedPct >= needPct && presentPct !== null;
  const band = !enough ? '' : presentPct >= BAND_GOOD ? 'good' : presentPct >= BAND_FAIR ? 'fair' : 'low';
  return { enough, days: data.days, markedPct, marked, slots: data.slots, presentPct, absent: A, leave: LV, late: L, band, needDays, needPct };
}
