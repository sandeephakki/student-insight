// Teacher Pack > More > Meeting notes: the class teacher records what was said at a parent meeting, per student.
import { srT } from '../../core/render-i18n.js';
import { esc, toast } from '../../core/dom-helpers.js';
import { reportSections } from '../../bal/teacher-pack/pack-parent-report.js';
import { listNotes, saveNote, deleteNote, getNote, WHO, TOPICS, NOTE_MAX } from '../../bal/teacher-pack/pack-ptm.js';
import { modal, ask, touchDraft } from './pack-ui.js';

const today = () => new Date().toISOString().slice(0, 10);
const dText = d => { const [y, m, dd] = String(d).split('-'); return y ? `${dd}/${m}/${y}` : ''; };

export function openNotes(tp) {
  if (!tp) return;
  const st = tp.state, secs = reportSections(st);
  if (!secs.length) { toast(srT('rep_not_ct'), 'info'); return; }
  const m = modal(`<h3>${esc(srT('ptn_title'))}</h3><div class="tp-rep">
    ${secs.length > 1 ? `<label>${esc(srT('rep_class'))}<select id="pn-sec">${secs.map(x => `<option value="${x.i}">${esc(x.s.class + (x.s.section ? ' ' + x.s.section : ''))}</option>`).join('')}</select></label>` : ''}
    <label>${esc(srT('rep_student'))}<select id="pn-stu"></select></label></div><div id="pn-list"></div>
    <div class="tp-act"><button class="tp-btn" id="pn-close">${esc(srT('tp_close'))}</button><button class="tp-btn tp-primary" id="pn-add">${esc(srT('ptn_add'))}</button></div>`);
  const $ = id => m.ov.querySelector('#' + id), cur = () => secs.length > 1 ? Number($('pn-sec').value) : secs[0].i;
  const fillStudents = () => { $('pn-stu').innerHTML = st.payload.sections[cur()].students.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join(''); paint(); };
  const paint = () => {
    const notes = listNotes(st, cur(), $('pn-stu').value).reverse();
    $('pn-list').innerHTML = notes.length ? notes.map(n => `<div class="tp-note" data-id="${esc(n.id)}"><b>${esc(dText(n.d))}</b>${n.who ? ' · ' + esc(srT('ptn_who_' + n.who)) : ''}${(n.topics || []).length ? '<br>' + n.topics.map(t => esc(srT('ptn_topic_' + t))).join(', ') : ''}${n.text ? '<br>' + esc(n.text) : ''}${n.follow ? `<br><i>${esc(srT('ptn_follow'))}: ${esc(dText(n.follow))}</i>` : ''}<br><button class="tp-btn" data-a="edit">${esc(srT('ptn_edit'))}</button> <button class="tp-btn" data-a="del">${esc(srT('ptn_del'))}</button></div>`).join('') : `<p>${esc(srT('ptn_none'))}</p>`;
  };
  const changed = () => { touchDraft(); paint(); };
  const form = id => {
    const i = cur(), sid = $('pn-stu').value, n = id ? getNote(st, i, id) : null;
    const f = modal(`<h3>${esc(srT(n ? 'ptn_edit' : 'ptn_add'))}</h3><div class="tp-tgf">
      <label for="pf-d">${esc(srT('ptn_date'))}</label><input type="date" id="pf-d" value="${esc(n?.d || today())}">
      <label for="pf-w">${esc(srT('ptn_who'))}</label><select id="pf-w"><option value=""></option>${WHO.map(w => `<option value="${w}"${n?.who === w ? ' selected' : ''}>${esc(srT('ptn_who_' + w))}</option>`).join('')}</select>
      <label>${esc(srT('ptn_topics'))}</label><div>${TOPICS.map(t => `<label><input type="checkbox" class="pf-t" value="${t}"${(n?.topics || []).includes(t) ? ' checked' : ''}> ${esc(srT('ptn_topic_' + t))}</label>`).join(' ')}</div>
      <label for="pf-x">${esc(srT('ptn_text'))}</label><textarea id="pf-x" rows="4" maxlength="${NOTE_MAX}">${esc(n?.text || '')}</textarea>
      <label for="pf-f">${esc(srT('ptn_follow_opt'))}</label><input type="date" id="pf-f" value="${esc(n?.follow || '')}"></div>
      <div class="tp-act"><button class="tp-btn" id="pf-no">${esc(srT('tp_cancel'))}</button><button class="tp-btn tp-primary" id="pf-ok">${esc(srT('tp_tg_save'))}</button></div>`);
    const q = k => f.ov.querySelector('#' + k);
    q('pf-no').onclick = () => f.close();
    q('pf-ok').onclick = () => {
      const r = saveNote(st, i, { id: n?.id, s: sid, d: q('pf-d').value, who: q('pf-w').value, topics: [...f.ov.querySelectorAll('.pf-t:checked')].map(c => c.value), text: q('pf-x').value, follow: q('pf-f').value });
      if (!r.ok) { toast(srT('ptn_err_' + r.code), 'error'); return; }
      f.close(); changed();
    };
  };
  $('pn-list').onclick = async e => {
    const b = e.target.closest('button[data-a]'); if (!b) return; const id = b.closest('.tp-note').dataset.id;
    if (b.dataset.a === 'edit') return form(id);
    if (await ask(srT('ptn_del'), srT('ptn_del_ask'), srT('ptn_del'), srT('tp_cancel'))) { deleteNote(st, cur(), id); changed(); }
  };
  $('pn-close').onclick = () => m.close(); $('pn-add').onclick = () => form(null); $('pn-stu').onchange = paint;
  if (secs.length > 1) $('pn-sec').onchange = fillStudents; fillStudents();
}
