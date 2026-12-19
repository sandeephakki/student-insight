// One Student: the attendance card (paid only). Reads APP.attendanceData, set by the host app when the analysis runs.
import { srT } from '../../core/render-i18n.js';
import { esc } from '../../core/dom-helpers.js';
import { paidMode } from './strengths-floor-ui.js';
import { insightFor, BAND_FAIR } from '../../bal/common/attendance-insight.js';

export function buildAttendanceInsightHtml(st) {
  if (!paidMode() || !st) return '';
  const r = insightFor(APP.attendanceData, st.id);
  if (!r) return '';
  const first = esc(String(st.name || '').split(' ')[0]);
  const line = r.enough
    ? `<div style="font-size:22px;font-weight:700">${r.presentPct}%</div><div style="color:var(--c-text3)">${esc(srT('att_in_present', { days: r.days, absent: r.absent }))}</div>
       <p style="margin:8px 0 0">${esc(srT('att_in_' + r.band, { name: first, fair: BAND_FAIR }))}</p>`
    : `<p style="margin:0;color:var(--c-text3)">${esc(srT('att_in_few', { days: r.days, needDays: r.needDays, pct: r.markedPct, needPct: r.needPct }))}</p>`;
  return `<div class="card" style="padding:12px;margin-bottom:14px" id="attendance-insight"><div class="card-title">${esc(srT('att_in_title'))}</div>${line}</div>`;
}
