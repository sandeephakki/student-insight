// Teacher Pack: the Today tab's attendance screen (mobile first). Logic lives in bal/teacher-pack/pack-attendance.js; this file only draws and routes taps.
// Taps: P / A mark a student (tap again to clear); long-press (or the dots) opens the sheet with Late, Leave, reason, informed by and note.
// Unmarked stays unmarked. A closed period (special event) shows the event and no student rows.
import { srT } from '../../core/render-i18n.js';
import { esc } from '../../core/dom-helpers.js';
import { dayInfo, isOffDay } from '../../bal/teacher-pack/pack-calendar.js';
import { setPeriod, markStudent, markAllPresent, copyPeriod, periodSummary, getHeader, getMark, openPeriods, attCfg, todayStr, validDate, sufficiency } from '../../bal/teacher-pack/pack-attendance.js';

const ERR = { period_not_open: 'tp_att_err_open', event_closed: 'tp_att_err_event', not_yours: 'tp_att_err_yours', date_future: 'tp_att_err_future', date_format: 'tp_att_err_date', period: 'tp_att_err_period', note_long: 'tp_att_err_note', subject_needed: 'tp_att_err_subject' };
const STATUS_KEY = { P: 'tp_att_p', A: 'tp_att_a', L: 'tp_att_l', LV: 'tp_att_lv' };
const addDays = (d, n) => { const [y, m, dd] = d.split('-').map(Number), t = new Date(y, m - 1, dd + n); return todayStr(t); };
const niceDate = d => { const [y, m, dd] = d.split('-').map(Number); return new Date(y, m - 1, dd).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }); };

export function attInit(tp) { tp.att = tp.att || { d: todayStr(), p: 1, openSub: null }; return tp.att; }

const mySubjects = sec => sec.subjects.filter(s => (sec.subject_ids || []).includes(s.id));
const subName = (sec, id) => sec.subjects.find(s => s.id === id)?.name || '';

export function attendanceHtml(tp, sec, opt) {
  const a = attInit(tp), st = tp.state, i = tp.sec, cfg = attCfg(st.payload), open = new Set(openPeriods(st, i, a.d));
  const h = getHeader(st, i, a.d, a.p), sum = periodSummary(st, i, a.d, a.p);
  const chips = Array.from({ length: cfg.periods }, (_, k) => k + 1).map(p => {
    const hh = getHeader(st, i, a.d, p), s = hh ? periodSummary(st, i, a.d, p) : null;
    const mark = !hh ? '' : hh.ev ? '★' : s.unmarked === 0 ? '✓' : '•';
    return `<button type="button" class="tp-pill tp-per" data-tp="att-per" data-p="${p}" aria-pressed="${p === a.p}"><b>P${p}</b>${mark ? `<small>${mark}</small>` : ''}</button>`;
  }).join('');
  const date = `<div class="tp-datebar"><button type="button" class="tp-btn" data-tp="att-prev" aria-label="${esc(srT('tp_att_prev'))}">‹</button><label class="tp-date"><input type="date" id="tp-att-date" value="${esc(a.d)}" max="${esc(todayStr())}" aria-label="${esc(srT('tp_att_date'))}"><span>${esc(niceDate(a.d))}${a.d === todayStr() ? ` · ${esc(srT('tp_att_today'))}` : ''}</span></label><button type="button" class="tp-btn" data-tp="att-next" ${a.d >= todayStr() ? 'disabled' : ''} aria-label="${esc(srT('tp_att_next'))}">›</button></div>`;
  const klass = !opt?.noClass && st.payload.sections.length > 1 ? `<div class="tp-pills" role="group" style="margin-top:8px">${st.payload.sections.map((s, k) => `<button type="button" class="tp-pill" data-tp="sec" data-i="${k}" aria-pressed="${k === i}">${esc(s.class)}${s.section ? ' ' + esc(s.section) : ''}</button>`).join('')}</div>` : '';
  const di = dayInfo(st.payload, a.d), calBanner = isOffDay(di) || di.status === 'half'
    ? `<div class="tp-hint tp-caloff" role="note">${esc(srT(di.status === 'holiday' ? 'tp_cal_holiday' : di.status === 'half' ? 'tp_cal_half' : 'tp_cal_off', { n: di.name }))}</div>` : '';
  let body;
  if (!h) {
    const subs = mySubjects(sec);
    body = `<div class="tp-hint">${esc(srT('tp_att_not_open', { p: a.p }))}</div><div class="tp-pills" role="group" aria-label="${esc(srT('tp_step_subject'))}">${subs.map(s => `<button type="button" class="tp-pill" data-tp="att-sub" data-id="${s.id}" aria-pressed="${a.openSub === s.id}">${esc(s.name)}</button>`).join('')}</div>
      <div class="tp-act" style="margin-top:10px"><button class="tp-btn tp-primary" data-tp="att-open" ${a.openSub ? '' : 'disabled'}>${esc(srT('tp_att_open_btn', { p: a.p }))}</button><button class="tp-btn" data-tp="att-event">${esc(srT('tp_att_event'))}</button>${open.size && a.p > 1 && getHeader(st, i, a.d, a.p - 1) ? `<button class="tp-btn" data-tp="att-copy">${esc(srT('tp_att_copy', { p: a.p - 1 }))}</button>` : ''}</div>`;
  } else if (h.ev) {
    body = `<div class="tp-event">★ ${esc(srT('tp_att_event_closed', { e: h.ev }))}</div><div class="tp-act"><button class="tp-btn" data-tp="att-event">${esc(srT('tp_att_event_edit'))}</button></div>`;
  } else {
    const prevOpen = a.p > 1 && getHeader(st, i, a.d, a.p - 1) && !getHeader(st, i, a.d, a.p - 1).ev;
    const rows = sec.students.map(s => {
      const m = getMark(st, i, a.d, a.p, s.id), stt = m?.st || '', away = stt === 'A' || stt === 'LV';
      const why = away ? (m.r || m.by ? `${m.r ? esc(m.r) : ''}${m.r && m.by ? ' · ' : ''}${m.by ? esc(m.by) : ''}` : `<span class="tp-need">${esc(srT('tp_att_reason_needed'))}</span>`) : stt === 'L' ? esc(srT('tp_att_l')) : '';
      return `<div class="tp-ar" data-s="${esc(s.id)}"><div class="tp-an"><span class="tp-aname">${esc(s.name)}</span>${why ? `<button type="button" class="tp-awhy" data-tp="att-sheet" data-s="${esc(s.id)}">${why}</button>` : ''}</div>
        <button type="button" class="tp-pa tp-p" data-tp="att-st" data-v="P" data-s="${esc(s.id)}" aria-pressed="${stt === 'P'}" aria-label="${esc(srT('tp_att_p'))}">P</button>
        <button type="button" class="tp-pa tp-a" data-tp="att-st" data-v="A" data-s="${esc(s.id)}" aria-pressed="${away}" aria-label="${esc(srT('tp_att_a'))}">${stt === 'LV' ? 'LV' : 'A'}</button>
        <button type="button" class="tp-pa tp-dots" data-tp="att-sheet" data-s="${esc(s.id)}" aria-label="${esc(srT('tp_att_more'))}">⋯</button></div>`;
    }).join('');
    body = `<div class="tp-ahead"><b>${esc(subName(sec, h.sub))}</b> · P${a.p} <button type="button" class="tp-link" data-tp="att-subchg">${esc(srT('tp_att_change'))}</button></div>
      <div class="tp-act tp-aacts">${prevOpen ? `<button class="tp-btn" data-tp="att-copy">${esc(srT('tp_att_copy', { p: a.p - 1 }))}</button>` : ''}<button class="tp-btn" data-tp="att-all">${esc(srT('tp_att_all'))}</button><button class="tp-btn" data-tp="att-event">${esc(srT('tp_att_event'))}</button></div>
      <div class="tp-asum" role="status">${esc(srT('tp_att_summary', { p: sum.P, a: sum.A + sum.LV, l: sum.L, u: sum.unmarked }))}</div>${rows}`;
  }
  const su = sufficiency(st, i);
  const foot = `<div class="tp-hint tp-asuff">${esc(su.enough ? srT('tp_att_enough') : srT('tp_att_building', { d: su.days, nd: su.need_days }))}</div>`;
  return `<div class="card tp-att">${opt?.noClass ? '' : `<h3>${esc(srT('tp_att_title'))} · ${esc(sec.class)}${sec.section ? ' ' + esc(sec.section) : ''}</h3>`}${date}${calBanner}${klass}<div class="tp-pills tp-pers" role="group" aria-label="${esc(srT('tp_att_periods'))}">${chips}</div><div class="tp-abody">${body}</div></div>${foot}`;
}

export const ATT_CSS = `
  .tp-pers{flex-wrap:nowrap!important;overflow-x:auto;scrollbar-width:none;padding-bottom:2px}.tp-pers::-webkit-scrollbar{display:none}.tp-pers .tp-pill{flex:none}
  .tp-datebar{display:flex;gap:8px;align-items:center;margin:6px 0 10px}.tp-datebar .tp-btn{padding:0 12px}.tp-date{position:relative;flex:1;display:flex;align-items:center;justify-content:center;min-height:44px;border:1.5px solid var(--c-border-strong,#d2d2d7);border-radius:10px;font-weight:700;background:var(--c-surface,#fff)}
  .tp-date input{position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer}.tp-pers{margin:8px 0 12px}.tp-per{min-width:52px;padding:4px 10px;text-align:center}.tp-per small{display:inline;margin-left:3px;font-size:12px;color:var(--c-primary,#0F5C4E)}
  .tp-ahead{display:flex;align-items:center;gap:8px;margin:4px 0 8px}.tp-link{background:none;border:0;color:var(--c-primary,#0F5C4E);font-weight:700;text-decoration:underline;min-height:44px;padding:0 6px;cursor:pointer}
  .tp-aacts{flex-wrap:wrap;margin:0 0 8px}.tp-asum{font-weight:700;padding:8px 0;border-top:1px solid var(--c-border,#e0e0e0);border-bottom:1px solid var(--c-border,#e0e0e0);margin-bottom:2px}
  .tp-ar{display:grid;grid-template-columns:minmax(0,1fr) 52px 52px 44px;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid var(--c-border,#e0e0e0)}
  .tp-aname{display:block;font-weight:600;overflow:hidden;text-overflow:ellipsis}.tp-awhy{background:none;border:0;padding:0;min-height:28px;font-size:13px;color:var(--c-text2,#6c6c71);text-align:left;cursor:pointer}.tp-need{color:var(--c-danger,#b3261e);font-weight:700}
  .tp-pa{min-height:44px;border-radius:10px;border:1.5px solid var(--c-border-strong,#d2d2d7);background:var(--c-surface,#fff);font-size:16px;font-weight:800;cursor:pointer;color:var(--c-text,#1d1d1f);touch-action:manipulation}
  .tp-pa.tp-p[aria-pressed=true]{background:var(--c-success,#1c7c4a);border-color:var(--c-success,#1c7c4a);color:#fff}.tp-pa.tp-a[aria-pressed=true]{background:var(--c-danger,#b3261e);border-color:var(--c-danger,#b3261e);color:#fff}.tp-dots{font-size:20px;color:var(--c-text2,#6c6c71)}
  .tp-event{padding:14px;border-radius:12px;background:var(--c-warn-bg,#fdf1dc);color:var(--c-warn-text,#8a5700);font-weight:700;margin-bottom:8px}.tp-asuff{margin-top:8px}
  .tp-sheet-st{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}.tp-sheet-st .tp-pill{flex:1 1 40%}.tp-chips{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 10px}
  body.tp-demo [data-tp=att-open],body.tp-demo [data-tp=att-copy],body.tp-demo [data-tp=att-all],body.tp-demo [data-tp=att-event],body.tp-demo [data-tp=att-subchg]{display:none!important}`;

/** Bottom sheet for one student: status (incl. Late, Leave), reason chips, informed by, note. */
function openSheet(tp, sid, ctx) {
  const a = tp.att, st = tp.state, i = tp.sec, sec = st.payload.sections[i], cfg = attCfg(st.payload), m = getMark(st, i, a.d, a.p, sid) || {}, name = sec.students.find(s => s.id === sid)?.name || '';
  const chipRow = (list, cur, f) => `<div class="tp-chips" role="group">${list.map(x => `<button type="button" class="tp-pill" data-f="${f}" data-v="${esc(x)}" aria-pressed="${cur === x}">${esc(x)}</button>`).join('')}</div>`;
  const mo = ctx.modal(`<h3>${esc(name)}</h3><div class="tp-sheet-st" role="group">${cfg.statuses.map(s => `<button type="button" class="tp-pill" data-f="st" data-v="${s}" aria-pressed="${m.st === s}">${esc(srT(STATUS_KEY[s]))}</button>`).join('')}</div>
    <div id="tp-why"><div class="tp-lab">${esc(srT('tp_att_reason'))}</div>${chipRow(cfg.reasons, m.r, 'r')}<div class="tp-lab">${esc(srT('tp_att_informed'))}</div>${chipRow(cfg.informed_by, m.by, 'by')}
    <textarea id="tp-note" class="tp-in" rows="2" maxlength="200" placeholder="${esc(srT('tp_att_note'))}">${esc(m.n || '')}</textarea></div>
    <div class="tp-act"><button class="tp-btn" id="tp-sc">${esc(srT('tp_att_clear'))}</button><button class="tp-btn tp-primary" id="tp-sd">${esc(srT('tp_att_done'))}</button></div>`);
  const cur = { st: m.st || '', r: m.r || '', by: m.by || '' }, why = mo.ov.querySelector('#tp-why');
  const paint = () => { why.style.display = cur.st === 'A' || cur.st === 'LV' ? '' : 'none'; mo.ov.querySelectorAll('[data-f]').forEach(b => b.setAttribute('aria-pressed', String(cur[b.dataset.f] === b.dataset.v))); };
  paint();
  mo.ov.addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; const f = b.dataset.f; cur[f] = cur[f] === b.dataset.v && f !== 'st' ? '' : b.dataset.v; paint(); });
  mo.ov.querySelector('#tp-sc').onclick = () => { markStudent(st, i, a.d, a.p, sid, { status: '' }); mo.close(); ctx.again(); };
  mo.ov.querySelector('#tp-sd').onclick = () => {
    const r = markStudent(st, i, a.d, a.p, sid, { status: cur.st || undefined, reason: cur.r, by: cur.by, note: mo.ov.querySelector('#tp-note').value });
    if (!r.ok) return ctx.toast(srT(ERR[r.code] || 'tp_att_err'), 'warn');
    mo.close(); ctx.again();
  };
}

function askEvent(tp, ctx) {
  const a = tp.att, h = getHeader(tp.state, tp.sec, a.d, a.p);
  const mo = ctx.modal(`<h3>${esc(srT('tp_att_event'))}</h3><p>${esc(srT('tp_att_event_body'))}</p><input type="text" id="tp-ev" class="tp-in" maxlength="60" value="${esc(h?.ev || '')}" placeholder="${esc(srT('tp_att_event_ph'))}"><div class="tp-act"><button class="tp-btn" id="tp-en">${h?.ev ? esc(srT('tp_att_event_remove')) : esc(srT('tp_cancel'))}</button><button class="tp-btn tp-primary" id="tp-ey">${esc(srT('tp_att_done'))}</button></div>`);
  const go = text => {
    const sec = tp.state.payload.sections[tp.sec];
    const r = setPeriod(tp.state, tp.sec, a.d, a.p, { sub: h?.sub ?? a.openSub ?? mySubjects(sec)[0]?.id, ev: text });
    if (!r.ok) return ctx.toast(srT(ERR[r.code] || 'tp_att_err'), 'warn');
    mo.close(); ctx.again();
  };
  mo.ov.querySelector('#tp-en').onclick = () => h?.ev ? go('') : mo.close();
  mo.ov.querySelector('#tp-ey').onclick = () => { const v = mo.ov.querySelector('#tp-ev').value.trim(); if (v) go(v); };
  mo.ov.querySelector('#tp-ev').focus();
}

/** Routes one tap. Returns true when the key was an attendance key. Editing keys are blocked in a demo pack, viewing keys are not. */
export function attClick(k, b, tp, ctx) {
  if (!k.startsWith('att-')) return false;
  const a = attInit(tp), st = tp.state, i = tp.sec, sec = st.payload.sections[i];
  const VIEW = ['att-prev', 'att-next', 'att-per', 'att-go'];
  if (tp.demo && !VIEW.includes(k)) { ctx.toast(srT('tp_demo_block'), 'info'); return true; }
  const fail = r => { if (!r.ok) ctx.toast(srT(ERR[r.code] || 'tp_att_err'), 'warn'); return r.ok; };
  if (k === 'att-prev') { a.d = addDays(a.d, -1); a.p = 1; }
  else if (k === 'att-next') { if (validDate(addDays(a.d, 1))) return true; a.d = addDays(a.d, 1); a.p = 1; }
  else if (k === 'att-per') { a.p = Number(b.dataset.p); a.openSub = null; }
  else if (k === 'att-sub') a.openSub = Number(b.dataset.id);
  else if (k === 'att-go') { // a lesson on the Today list: show that class and period, opening the period with its subject unless this is a demo
    const j = Number(b.dataset.i), sub = Number(b.dataset.sub); tp.sec = j; a.d = todayStr(); a.p = Number(b.dataset.p); a.openSub = sub || null;
    if (!tp.demo && sub && !getHeader(st, j, a.d, a.p)) fail(setPeriod(st, j, a.d, a.p, { sub }));
  }
  else if (k === 'att-open') { if (!fail(setPeriod(st, i, a.d, a.p, { sub: a.openSub }))) return true; }
  else if (k === 'att-st') {
    const v = b.dataset.v, m = getMark(st, i, a.d, a.p, b.dataset.s), cur = m?.st || '';
    if (!fail(markStudent(st, i, a.d, a.p, b.dataset.s, { status: cur === v || (v === 'A' && cur === 'LV') ? '' : v }))) return true;
  }
  else if (k === 'att-all') { if (!fail(markAllPresent(st, i, a.d, a.p))) return true; }
  else if (k === 'att-copy') { const r = copyPeriod(st, i, a.d, a.p - 1, a.p); if (!fail(r)) return true; ctx.toast(srT('tp_att_copied', { n: r.n || 0 }), 'success'); }
  else if (k === 'att-sheet') { openSheet(tp, b.dataset.s, ctx); return true; }
  else if (k === 'att-event') { askEvent(tp, ctx); return true; }
  else if (k === 'att-subchg') {
    const subs = mySubjects(sec), h = getHeader(st, i, a.d, a.p), idx = subs.findIndex(s => s.id === h.sub), nx = subs[(idx + 1) % subs.length];
    if (subs.length > 1) fail(setPeriod(st, i, a.d, a.p, { sub: nx.id }));
  }
  ctx.again(); return true;
}

/** Date picker + long-press, wired once on the panel. */
export function attWire(panel, ctx) {
  panel.addEventListener('change', e => {
    const tp = ctx.tp(); if (!tp || e.target.id !== 'tp-att-date') return;
    const a = attInit(tp), v = e.target.value; if (!validDate(v)) { a.d = v; a.p = 1; a.openSub = null; ctx.again(); } else ctx.toast(srT('tp_att_err_future'), 'warn');
  });
  let timer = null, fired = false;
  panel.addEventListener('pointerdown', e => { const b = e.target.closest('.tp-pa[data-tp=att-st]'); if (!b) return; fired = false; timer = setTimeout(() => { fired = true; const tp = ctx.tp(); if (tp && !tp.demo) openSheet(tp, b.dataset.s, ctx); }, 450); });
  const stop = () => clearTimeout(timer);
  panel.addEventListener('pointerup', stop); panel.addEventListener('pointercancel', stop); panel.addEventListener('pointerleave', stop);
  panel.addEventListener('click', e => { if (fired) { e.stopPropagation(); e.preventDefault(); fired = false; } }, true);
}
