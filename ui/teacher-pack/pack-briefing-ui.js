// Teacher Pack > More > Meeting briefing: one A4 page per student for the class teacher to read before a parent meeting.
import { srT } from '../../core/render-i18n.js';
import { esc, toast } from '../../core/dom-helpers.js';
import { reportSections } from '../../bal/teacher-pack/pack-parent-report.js';
import { briefingModelsFor } from '../../bal/teacher-pack/pack-briefing.js';
import { buildBriefingBlob } from '../../bal/common/ptm-briefing.js';
import { modal } from './pack-ui.js';
import { fmt, safe, deliver } from './pack-report-ui.js';

export const briefingLabels = () => ({ title: srT('ptm_b_title'), student: srT('rep_student'), cls: srT('rep_class'), id: srT('rep_id'), marks: srT('ptm_b_marks'), subject: srT('rep_col_subject'), avg: srT('ptm_b_avg'), overall: srT('ptm_b_overall'), legend: srT('ptm_b_legend'), no_marks: srT('ptm_b_no_marks'), summary: srT('ptm_b_summary'), strong: srT('ptm_b_strong'), attention: srT('ptm_b_attention'), att: srT('rep_att'), att_line: srT('rep_att_line', { p: '{p}', n: '{n}', pct: '{pct}' }), portion: srT('ptm_b_portion'), remarks: srT('ptm_b_remarks'), past: srT('ptm_b_past'), follow: srT('ptm_b_follow'), this_meeting: srT('ptm_b_this'), dash: '-', prepared: srT('rep_prepared', { t: '{t}' }), page: srT('rep_page'), of: srT('rep_of') });

export function openBriefing(tp) {
  if (!tp) return;
  const st = tp.state, secs = reportSections(st);
  if (!secs.length) { toast(srT('rep_not_ct'), 'info'); return; }
  const m = modal(`<h3>${esc(srT('ptm_b_dialog'))}</h3><div class="tp-rep">
    ${secs.length > 1 ? `<label>${esc(srT('rep_class'))}<select id="pb-sec">${secs.map(x => `<option value="${x.i}">${esc(x.s.class + (x.s.section ? ' ' + x.s.section : ''))}</option>`).join('')}</select></label>` : ''}
    <label>${esc(srT('rep_student'))}<select id="pb-stu"></select></label></div>
    <div class="tp-act"><button class="tp-btn" id="pb-no">${esc(srT('tp_cancel'))}</button><button class="tp-btn tp-primary" id="pb-ok">${esc(srT('rep_make'))}</button></div>`);
  const $ = id => m.ov.querySelector('#' + id), cur = () => secs.length > 1 ? Number($('pb-sec').value) : secs[0].i;
  const fill = () => { $('pb-stu').innerHTML = `<option value="">${esc(srT('rep_all'))}</option>` + st.payload.sections[cur()].students.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join(''); };
  fill(); if (secs.length > 1) $('pb-sec').onchange = fill;
  $('pb-no').onclick = () => m.close();
  $('pb-ok').onclick = async () => {
    const i = cur(), sid = $('pb-stu').value, models = briefingModelsFor(st, i, { studentId: sid, fmt, labels: briefingLabels() });
    if (!models.length) { toast(srT('rep_err_none'), 'error'); return; }
    const sec = st.payload.sections[i], who = sid ? models[0].student.name : srT('rep_all_file');
    const name = `${safe(srT('ptm_b_file'))}_${safe(sec.class + (sec.section ? '_' + sec.section : ''))}_${safe(who)}.pdf`;
    m.close(); await deliver(buildBriefingBlob(window.jspdf.jsPDF, models), name); toast(srT('rep_done'), 'success');
  };
}
