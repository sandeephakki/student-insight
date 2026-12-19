// Teacher Pack > More > Parent report: choose the class, the period and one student or all, then get an A4 PDF to print or send on.
import { srT } from '../../core/render-i18n.js';
import { esc, toast } from '../../core/dom-helpers.js';
import { validDate } from '../../bal/teacher-pack/pack-attendance.js';
import { reportSections, reportModelsFor } from '../../bal/teacher-pack/pack-parent-report.js';
import { buildParentReportBlob } from '../../bal/common/parent-report.js';
import { modal } from './pack-ui.js';

const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fmt = s => new Intl.DateTimeFormat(document.documentElement.lang || 'en', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(s + 'T00:00:00'));
const labels = () => ({ title: srT('rep_title'), period: srT('rep_period'), student: srT('rep_student'), cls: srT('rep_class'), id: srT('rep_id'), att: srT('rep_att'), att_line: srT('rep_att_line', { p: '{p}', n: '{n}', pct: '{pct}' }), subject: srT('rep_col_subject'), taught: srT('rep_col_taught'), hw: srT('rep_col_hw'), next: srT('rep_col_next'), due: srT('rep_due'), dash: '-', sofar: srT('rep_sofar', { a: '{a}', b: '{b}' }), empty: srT('rep_empty'), prepared: srT('rep_prepared', { t: '{t}' }), page: srT('rep_page'), of: srT('rep_of') });
export const safe = t => String(t).replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Report';

function presets() { const t = new Date(), w = new Date(t); w.setDate(t.getDate() - 6); return { week: [iso(w), iso(t)], month: [iso(new Date(t.getFullYear(), t.getMonth(), 1)), iso(t)] }; }

/** Share through the phone's share sheet when it can take a file (WhatsApp, e-mail, Drive...), otherwise download it. */
export async function deliver(blob, name) {
  const file = new File([blob], name, { type: 'application/pdf' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export function openReport(tp) {
  if (!tp) return;
  const st = tp.state, secs = reportSections(st);
  if (!secs.length) { toast(srT('rep_not_ct'), 'info'); return; }
  const pr = presets();
  const m = modal(`<h3>${esc(srT('rep_dialog_title'))}</h3><div class="tp-rep">
    ${secs.length > 1 ? `<label>${esc(srT('rep_class'))}<select id="rep-sec">${secs.map(x => `<option value="${x.i}">${esc(x.s.class + (x.s.section ? ' ' + x.s.section : ''))}</option>`).join('')}</select></label>` : ''}
    <label>${esc(srT('rep_period'))}<select id="rep-per"><option value="week">${esc(srT('rep_p_week'))}</option><option value="month">${esc(srT('rep_p_month'))}</option><option value="custom">${esc(srT('rep_p_custom'))}</option></select></label>
    <div id="rep-custom" hidden><label>${esc(srT('rep_from'))}<input type="date" id="rep-from" value="${pr.week[0]}"></label><label>${esc(srT('rep_to'))}<input type="date" id="rep-to" value="${pr.week[1]}"></label></div>
    <label>${esc(srT('rep_student'))}<select id="rep-stu"></select></label></div>
    <div class="tp-act"><button class="tp-btn" id="rep-no">${esc(srT('tp_cancel'))}</button><button class="tp-btn tp-primary" id="rep-ok">${esc(srT('rep_make'))}</button></div>`);
  const $ = id => m.ov.querySelector('#' + id), curSec = () => secs.length > 1 ? Number($('rep-sec').value) : secs[0].i;
  const fillStudents = () => { $('rep-stu').innerHTML = `<option value="">${esc(srT('rep_all'))}</option>` + st.payload.sections[curSec()].students.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join(''); };
  fillStudents(); if (secs.length > 1) $('rep-sec').onchange = fillStudents;
  $('rep-per').onchange = () => { $('rep-custom').hidden = $('rep-per').value !== 'custom'; };
  $('rep-no').onclick = () => m.close();
  $('rep-ok').onclick = async () => {
    const per = $('rep-per').value, [from, to] = per === 'custom' ? [$('rep-from').value, $('rep-to').value] : pr[per];
    if (validDate(from) || validDate(to) || from > to) { toast(srT('rep_err_dates'), 'error'); return; }
    const i = curSec(), sid = $('rep-stu').value;
    const models = reportModelsFor(st, i, { from, to, studentId: sid, fmt, labels: labels() });
    if (!models.length) { toast(srT('rep_err_none'), 'error'); return; }
    const sec = st.payload.sections[i], who = sid ? models[0].student.name : srT('rep_all_file');
    const name = `${safe(srT('rep_file'))}_${safe(sec.class + (sec.section ? '_' + sec.section : ''))}_${safe(who)}_${from}_to_${to}.pdf`;
    m.close(); await deliver(buildParentReportBlob(window.jspdf.jsPDF, models), name); toast(srT('rep_done'), 'success');
  };
}
