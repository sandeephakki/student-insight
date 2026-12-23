// Teacher Pack: step-by-step pickers for the Tests and Portion tabs. One question per screen (class, subject, test), then the work screen.
// A step with only one choice is skipped. The trail on top takes her back to any earlier step. No DOM access here: pack-ui.js paints the html and routes the taps.
import { srT } from '../../core/render-i18n.js';
import { esc } from '../../core/dom-helpers.js';
import { sectionLabel, isClassTeacher, progress } from '../../bal/teacher-pack/pack-model.js';
import { chaptersFor, getPortion } from '../../bal/teacher-pack/pack-portion.js';

const STEPS = ['class', 'subject', 'test'];
const mySubjects = sec => (sec.subjects || []).filter(s => (sec.subject_ids || []).includes(s.id));
// Portion only lists subjects that have chapters (the admin adds them in Pro); if none has, all are shown so she sees why it is empty.
const withChapters = sec => { const all = mySubjects(sec), some = all.filter(s => chaptersFor(sec, s.id).length); return some.length ? some : all; };
const subsOf = (mode, sec, h) => mode === 'tests' ? h.choicesFor(sec) : withChapters(sec);
const getSub = (tp, mode) => mode === 'tests' ? tp.sub : tp.po?.s;
const getTest = (tp, mode) => mode === 'tests' ? tp.test : tp.po?.t;
function setSub(tp, mode, id) { if (mode === 'tests') tp.sub = id; else (tp.po = tp.po || {}).s = id; }
function setTest(tp, mode, id) { if (mode === 'tests') tp.test = id; else (tp.po = tp.po || {}).t = id; }

/** Which steps she actually sees: a step with a single choice is skipped. */
function visible(tp, mode, h) {
  const p = tp.state.payload, sec = p.sections[tp.sec] || p.sections[0];
  return STEPS.filter(s => s === 'class' ? p.sections.length > 1 && !tp.inClass : s === 'subject' ? subsOf(mode, sec, h).length > 1 : sec.tests.length > 1);
}

/** Moves forward over every step that has only one choice, choosing it for her. */
function settle(tp, mode, h) {
  const p = tp.state.payload; let step = tp.fl[mode];
  if (step === 'class' && (p.sections.length < 2 || tp.inClass)) { if (!tp.inClass) h.selectSection(0); step = 'subject'; }
  const sec = p.sections[tp.sec];
  if (step === 'subject') { const ch = subsOf(mode, sec, h); if (ch.length < 2) { setSub(tp, mode, ch[0]?.id ?? null); step = 'test'; } }
  if (step === 'test' && sec.tests.length < 2) { setTest(tp, mode, sec.tests[0]?.id ?? null); step = 'work'; }
  tp.fl[mode] = step;
}

export function flowStart(tp, mode, h) { tp.fl = tp.fl || {}; tp.fl[mode] = 'class'; settle(tp, mode, h); }
export const flowStep = (tp, mode) => tp.fl?.[mode] || 'class';

function trailHtml(tp, mode, h) {
  const p = tp.state.payload, sec = p.sections[tp.sec], step = flowStep(tp, mode), vis = visible(tp, mode, h);
  const at = step === 'work' ? vis.length : vis.indexOf(step);
  const crumbs = vis.slice(0, at === -1 ? 0 : at + (step === 'work' ? 0 : 0)).map(s => {
    const label = s === 'class' ? sectionLabel(sec) : s === 'subject' ? (subsOf(mode, sec, h).find(c => c.id === getSub(tp, mode))?.name || '') : (sec.tests.find(t => t.id === getTest(tp, mode))?.name || '');
    return { s, label };
  });
  const back = at > 0 ? vis[at - 1] : null;
  const root = srT(mode === 'tests' ? 'tpf_root_tests' : 'tpf_root_portion');
  return `<nav class="tp-trail" aria-label="${esc(root)}">${back ? `<button type="button" class="tp-tb" data-tp="fl-go" data-m="${mode}" data-st="${back}" aria-label="${esc(srT('tpf_back'))}">‹</button>` : ''}<span class="tp-troot">${esc(root)}</span>${crumbs.map((c, k) => `<span aria-hidden="true">›</span><button type="button" class="tp-tb${k === crumbs.length - 1 ? ' tp-tlast' : ''}" data-tp="fl-go" data-m="${mode}" data-st="${c.s}">${esc(c.label)}</button>`).join('')}</nav>`;
}
export { trailHtml };

const row = (mode, st, id, title, small, right, extra = '') => `<button type="button" class="tp-pk" data-tp="fl-pick" data-m="${mode}" data-st="${st}" data-id="${esc(String(id))}"${extra}><span><b>${esc(title)}</b>${small ? `<small>${esc(small)}</small>` : ''}</span>${right ? `<em>${right}</em>` : '<i aria-hidden="true">›</i>'}</button>`;

/** The list for the current step, with its trail and question. Null when she is on the work screen. */
export function flowHtml(tp, mode, h) {
  const step = flowStep(tp, mode); if (step === 'work') return null;
  const st = tp.state, p = st.payload, sec = p.sections[tp.sec] || p.sections[0];
  let q, rows;
  if (step === 'class') {
    q = 'tpf_which_class';
    rows = p.sections.map((s, i) => row(mode, 'class', i, sectionLabel(s), srT(isClassTeacher(s) ? 'tp_role_class' : 'tp_role_subject') + ' · ' + srT('tp_students', { n: s.students.length }), ''));
  } else if (step === 'subject') {
    q = 'tpf_which_subject';
    rows = subsOf(mode, sec, h).map(c => row(mode, 'subject', c.id, c.name, c.id === 'att' ? srT('tpf_class_only') : mode === 'portion' ? srT('tpf_chapters_n', { n: chaptersFor(sec, c.id).length }) : '', ''));
  } else {
    q = mode === 'tests' ? 'tpf_which_test' : 'tpf_for_test';
    const sub = getSub(tp, mode);
    rows = sec.tests.map(t => {
      if (mode === 'tests') {
        if (sub === 'att' || sub === null) return row(mode, 'test', t.id, t.name, '', '');
        const pr = progress(st, tp.sec, t.id, sub), tone = pr.total && pr.done === pr.total ? 'ok' : pr.done ? 'part' : 'none';
        const txt = tone === 'ok' ? srT('tpf_all_in', { done: pr.done, total: pr.total }) : tone === 'none' ? srT('tpf_not_started') : srT('tp_today_progress', { done: pr.done, total: pr.total });
        return row(mode, 'test', t.id, t.name, srT('tpf_out_of', { max: t.max[String(sub)] }), `<span class="tp-tone tp-${tone}">${esc(txt)}</span>`);
      }
      const n = chaptersFor(sec, sub).length, on = getPortion(st, tp.sec, t.id, sub).length;
      return row(mode, 'test', t.id, t.name, srT('tpf_chapters_n', { n }), n ? `<span class="tp-tone tp-${on ? 'ok' : 'none'}">${esc(on ? srT('tpf_chosen_n', { n: on }) : srT('tpf_none_yet'))}</span>` : '');
    });
  }
  return `${trailHtml(tp, mode, h)}<h2 class="tp-q">${esc(srT(q))}</h2><div class="tp-pklist">${rows.join('') || `<div class="tp-empty">${esc(srT(step === 'test' ? 'tp_no_tests' : 'tp_no_subjects'))}</div>`}</div>`;
}

/** Routes one tap. Returns true when it was a flow key. */
export function flowClick(k, b, tp, h) {
  if (!k.startsWith('fl-')) return false;
  const mode = b.dataset.m; tp.fl = tp.fl || {};
  if (k === 'fl-go') { tp.fl[mode] = b.dataset.st; tp.editing = null; }
  else if (k === 'fl-back') { const vis = visible(tp, mode, h), cur = flowStep(tp, mode), at = cur === 'work' ? vis.length : vis.indexOf(cur); if (at > 0) tp.fl[mode] = vis[at - 1]; tp.editing = null; }
  else if (k === 'fl-pick') {
    const st = b.dataset.st, id = b.dataset.id;
    if (st === 'class') { h.selectSection(Number(id)); tp.fl[mode] = 'subject'; }
    else if (st === 'subject') { setSub(tp, mode, id === 'att' ? 'att' : Number(id)); tp.fl[mode] = 'test'; }
    else { setTest(tp, mode, Number(id)); tp.fl[mode] = 'work'; }
    tp.editing = null; settle(tp, mode, h);
  }
  return true;
}

export const FLOW_CSS = `
  .tp-thin{position:sticky;top:0;z-index:5;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:4px 10px;margin:0 0 6px;padding:6px 2px 8px;background:var(--c-bg,var(--c-surface,#fff));border-bottom:1px solid var(--c-border,#e0e0e0)}
  .tp-thin .tp-who2{font-weight:700;font-size:15px;min-width:0;overflow-wrap:anywhere}.tp-thin .tp-who2 small{display:block;font-weight:500;font-size:11.5px;color:var(--c-text2,#6c6c71)}
  .tp-thin .tp-sv{min-height:36px;min-width:64px;padding:0 16px;border-radius:9px;border:0;background:var(--c-primary,#0F5C4E);color:#fff;font-weight:700;font-size:14px;cursor:pointer}
  .tp-thin .tp-state{grid-column:1/-1;justify-self:start;max-width:100%;font-size:12px;padding:3px 10px;white-space:normal}
  .tp-trail{display:flex;align-items:center;flex-wrap:wrap;gap:4px 6px;padding:10px 2px 0;font-size:13px;color:var(--c-text2,#6c6c71)}
  .tp-trail .tp-tb{border:0;background:none;padding:6px 4px;min-height:36px;font-size:13px;color:var(--c-text2,#6c6c71);cursor:pointer}.tp-trail .tp-tb.tp-tlast{color:var(--c-primary,#0F5C4E);font-weight:700}
  .tp-trail .tp-tb:first-child{font-size:20px;line-height:1;padding:2px 8px}
  .tp-q{margin:4px 2px 10px;font-size:20px}
  .tp-pklist{display:flex;flex-direction:column;gap:8px}
  .tp-pk{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:56px;padding:12px 14px;border-radius:14px;border:1px solid var(--c-border,#d7ddda);background:var(--c-surface,#fff);color:var(--c-text,#1d1d1f);text-align:left;font-size:16px;cursor:pointer}
  .tp-pk b{font-weight:700}.tp-pk small{display:block;margin-top:2px;font-size:12px;color:var(--c-text2,#6c6c71)}.tp-pk i{font-style:normal;font-size:22px;color:var(--c-text2,#6c6c71)}
  .tp-pk em{font-style:normal;font-size:12.5px;font-weight:700;white-space:nowrap}
  .tp-tone.tp-ok{color:var(--c-success-text,#0d6b34)}.tp-tone.tp-part{color:var(--c-warn-text,#8a5700)}.tp-tone.tp-none{color:var(--c-text2,#6c6c71);font-weight:600}
  .tp-pfoot{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;border-top:1px solid var(--c-border,#e0e0e0)}
  .tp-po .tp-link{border:0;background:none;color:var(--c-primary,#0F5C4E);font-weight:600;font-size:13px;min-height:36px;padding:0 8px;cursor:pointer}
  @media (max-width:768px){body.tp-open #stepper{display:none!important}body.tp-open{--content-top:58px}body.tp-open #main{padding-top:6px}}`;
