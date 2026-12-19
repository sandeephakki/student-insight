// Teacher Pack: the Portion tab. Class, subject and test are picked step by step (pack-flow-ui.js), then she ticks the chapters that are in it. One tap per chapter, saved at once into the pack.
import { srT } from '../../core/render-i18n.js';
import { esc } from '../../core/dom-helpers.js';
import { chaptersFor, getPortion, setPortion, toggleChapter } from '../../bal/teacher-pack/pack-portion.js';
import { flowHtml, trailHtml } from './pack-flow-ui.js';
import { getTaught, setTaught, HOMEWORK_MAX } from '../../bal/teacher-pack/pack-taught.js';
import { todayStr } from '../../bal/teacher-pack/pack-attendance.js';

const shortDate = iso => new Intl.DateTimeFormat(document.documentElement.lang || 'en', { day: 'numeric', month: 'short' }).format(new Date(iso + 'T00:00:00'));

const mySubjects = sec => (sec.subjects || []).filter(s => (sec.subject_ids || []).includes(s.id));
export function poInit(tp, sec) {
  const o = tp.po = tp.po || {};
  if (!sec.tests.some(t => t.id === o.t)) o.t = sec.tests.length ? sec.tests[sec.tests.length - 1].id : null;
  const subs = mySubjects(sec);
  if (!subs.some(s => s.id === o.s)) o.s = (subs.find(s => chaptersFor(sec, s.id).length) || subs[0])?.id ?? null;
  return o;
}

export function portionHtml(tp, sec, h) {
  const o = poInit(tp, sec), st = tp.state, i = tp.sec;
  const pick = flowHtml(tp, 'portion', h); if (pick) return `<div class="tp-po">${pick}</div>`;
  if (!sec.tests.length) return `<div class="card tp-po"><div class="tp-empty">${esc(srT('tp_no_tests'))}</div></div>`;
  const chs = chaptersFor(sec, o.s), on = new Set(getPortion(st, i, o.t, o.s));
  const head = `${trailHtml(tp, 'portion', h)}<h2 class="tp-q">${esc(srT('tpf_chapters_h'))}</h2>`;
  if (!chs.length) return `<div class="tp-po">${head}<div class="card"><div class="tp-empty">${esc(srT('tp_po_none'))}</div></div></div>`;
  return `<div class="tp-po">${head}<div class="card" style="padding:0"><div class="tp-asum" role="status" style="padding:10px 14px 0">${esc(srT('tp_po_count', { n: on.size, m: chs.length }))}</div>
    <div class="tp-act tp-aacts" style="justify-content:flex-start;padding:0 6px"><button class="tp-link" data-tp="po-all">${esc(srT('tp_po_all'))}</button><button class="tp-link" data-tp="po-none">${esc(srT('tp_po_clear'))}</button></div>
    ${chs.map(c => { const tg = getTaught(st, i, c.id); return `<div class="tp-chrow"><button type="button" class="tp-chap" data-tp="po-chap" data-id="${c.id}" aria-pressed="${on.has(c.id)}"><span class="tp-chk" aria-hidden="true">${on.has(c.id) ? '✓' : ''}</span><span><b>${esc(c.no)}.</b> ${esc(c.name)}</span></button><button type="button" class="tp-tg${tg ? ' tp-tg-on' : ''}" data-tp="po-tg" data-id="${c.id}">${tg ? '✓ ' + esc(shortDate(tg.d)) : esc(srT('tp_tg_mark'))}</button></div>`; }).join('')}
    <div class="tp-pfoot"><span>${esc(srT('tp_po_count', { n: on.size, m: chs.length }))}</span><button class="tp-btn tp-primary" data-tp="fl-back" data-m="portion">${esc(srT('tpf_done'))}</button></div></div></div>`;
}

export const PO_CSS = `
  .tp-chap{display:flex;align-items:center;gap:12px;width:100%;min-height:52px;padding:8px 4px;background:none;border:0;border-bottom:1px solid var(--c-border,#e0e0e0);text-align:left;font-size:16px;color:var(--c-text,#1d1d1f);cursor:pointer;touch-action:manipulation}
  .tp-chk{flex:0 0 28px;height:28px;border-radius:8px;border:2px solid var(--c-border-strong,#d2d2d7);display:flex;align-items:center;justify-content:center;font-weight:800;color:#fff}
  .tp-chap[aria-pressed=true] .tp-chk{background:var(--c-success,#1c7c4a);border-color:var(--c-success,#1c7c4a)}
  .tp-chrow{display:flex;align-items:center;gap:6px;border-bottom:1px solid var(--c-border,#e0e0e0)}.tp-chrow .tp-chap{flex:1;min-width:0;border-bottom:0}
  .tp-tg{flex:0 0 auto;min-height:36px;padding:0 10px;border-radius:18px;border:1px solid var(--c-border-strong,#d2d2d7);background:transparent;color:var(--c-text2,#6c6c71);font-size:13px;cursor:pointer;touch-action:manipulation}.tp-tg-on{color:var(--c-success,#1c7c4a);border-color:var(--c-success,#1c7c4a);font-weight:600}
  .tp-tgf label{display:block;margin:8px 0 2px;font-size:13px;color:var(--c-text2,#6c6c71)}.tp-tgf input{width:100%;box-sizing:border-box;min-height:44px;font-size:16px}
  .tp-po .tp-pills{margin:6px 0}body.tp-demo [data-tp=po-chap],body.tp-demo [data-tp=po-all],body.tp-demo [data-tp=po-none]{cursor:default}`;

/** Routes one tap. Returns true when the key was a portion key. */
export function poClick(k, b, tp, ctx) {
  if (!k.startsWith('po-')) return false;
  const st = tp.state, i = tp.sec, sec = st.payload.sections[i], o = poInit(tp, sec);
  if (tp.demo && ['po-chap', 'po-all', 'po-none', 'po-tg'].includes(k)) { ctx.toast(srT('tp_demo_block'), 'info'); return true; }
  if (k === 'po-tg') { taughtDialog(tp, Number(b.dataset.id), ctx); return true; }
  if (k === 'po-chap') toggleChapter(st, i, o.t, o.s, Number(b.dataset.id));
  else if (k === 'po-all') setPortion(st, i, o.t, o.s, chaptersFor(sec, o.s).map(c => c.id));
  else if (k === 'po-none') setPortion(st, i, o.t, o.s, []);
  ctx.again(); return true;
}

/** The small form for one chapter: the date it was finished, optional homework and its due date. */
function taughtDialog(tp, c, ctx) {
  const st = tp.state, i = tp.sec, ch = (st.payload.sections[i].ch || []).find(x => x.id === c), cur = getTaught(st, i, c);
  const m = ctx.modal(`<h3>${esc(srT('tp_tg_title'))}</h3><p>${esc(ch.no)}. ${esc(ch.name)}</p><div class="tp-tgf">
    <label for="tg-d">${esc(srT('tp_tg_date'))}</label><input type="date" id="tg-d" value="${esc(cur?.d || todayStr())}">
    <label for="tg-h">${esc(srT('tp_tg_hw'))}</label><input type="text" id="tg-h" maxlength="${HOMEWORK_MAX}" value="${esc(cur?.h || '')}">
    <label for="tg-u">${esc(srT('tp_tg_due'))}</label><input type="date" id="tg-u" value="${esc(cur?.u || '')}"></div>
    <div class="tp-act">${cur ? `<button class="tp-btn" id="tg-clear">${esc(srT('tp_tg_clear'))}</button>` : ''}<button class="tp-btn" id="tg-no">${esc(srT('tp_cancel'))}</button><button class="tp-btn tp-primary" id="tg-ok">${esc(srT('tp_tg_save'))}</button></div>`);
  const done = r => { if (!r.ok) { ctx.toast(srT('tp_tg_err_' + r.code), 'error'); return; } m.close(); ctx.again(); };
  m.ov.querySelector('#tg-no').onclick = () => m.close();
  m.ov.querySelector('#tg-ok').onclick = () => done(setTaught(st, i, c, { d: m.ov.querySelector('#tg-d').value, h: m.ov.querySelector('#tg-h').value, u: m.ov.querySelector('#tg-u').value }));
  m.ov.querySelector('#tg-clear')?.addEventListener('click', () => done(setTaught(st, i, c, { d: '', h: '', u: '' })));
}
