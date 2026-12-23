// Teacher Pack screens (mobile first). Only reachable when a .studinpack file is opened; nothing here runs for ordinary Excel use.
// Flow: password -> the nav gets one extra step, "Marks & Remarks" (one page: class, subject, test, one grid with row edit).
// "See analysis" turns the chosen class into the same workbook the analysis already reads (handleHomeImport).
// Save re-encrypts and downloads <teacher>_<date>_<time>.studinpack.
import { APP } from '../../core/app-state.js';
import { srT } from '../../core/render-i18n.js';
import { esc, toast } from '../../core/dom-helpers.js';
import { goStep } from '../../core/state-nav.js';
import { openPack, openPackEx, sealPack, sealWithKit, isPack } from '../../core/pack-crypto.js';
import { putDraft, getDraft, clearDraft, claimPack, listDrafts } from '../../dal/teacher-pack/draft-store.js';
import { mergeRefresh, isRefresh } from '../../bal/teacher-pack/pack-merge.js';
import { sealLedger } from '../../bal/teacher-pack/pack-ledger.js';
import { attendanceHtml, attClick, attWire, ATT_CSS } from './pack-attendance-ui.js';
import { attendanceData } from '../../bal/teacher-pack/pack-attendance.js';
import { portionHtml, poClick, PO_CSS } from './pack-portion-ui.js';
import { flowStart, flowHtml, flowClick, trailHtml, FLOW_CSS } from './pack-flow-ui.js';
import { todayHtml, TODAY_CSS } from './pack-today-ui.js';
import { homeHtml, classHeadHtml, railLeft, railRight, HOME_CSS, RAIL_CSS } from './pack-home-ui.js';
import { createState, diffKeys, sectionLabel, isClassTeacher, canEditMarks, getCell, getExtra, showCell, setMark, setAttendance, progress, packFileName, toWorkbookRows, toPayload } from '../../bal/teacher-pack/pack-model.js';

const $ = id => document.getElementById(id);
const ERR = { type: 'tp_err_type', max: 'tp_err_max', days: 'tp_err_days', remark_long: 'tp_err_remark' };
const ATT = 'att'; // the "Absent days & remarks" choice in the subject row (class teacher only)

function injectCss() {
  if ($('tp-css')) return;
  const s = document.createElement('style'); s.id = 'tp-css';
  s.textContent = `
  .tp-ov{position:fixed;inset:0;z-index:10001;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px}
  .tp-box{background:var(--c-surface,#fff);color:var(--c-text,#1d1d1f);border-radius:12px;padding:18px;width:100%;max-width:420px;box-shadow:0 10px 40px rgba(0,0,0,.25)}
  .tp-box h3{margin:0 0 10px;font-size:17px}
  .tp-box input{width:100%;box-sizing:border-box;font-size:16px;padding:12px;border:1px solid var(--c-border,#ccc);border-radius:8px;margin:8px 0;background:var(--c-surface,#fff);color:inherit}
  .tp-act{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:10px}
  .tp-btn{min-height:44px;min-width:44px;padding:0 16px;font-size:15px;border-radius:10px;border:1px solid var(--c-border,#ccc);background:var(--c-surface,#fff);color:var(--c-text,#1d1d1f);cursor:pointer}
  .tp-btn.tp-primary{background:var(--c-primary,#0F5C4E);border-color:var(--c-primary,#0F5C4E);color:#fff;font-weight:700}
  .tp-err{color:var(--c-danger,#d70015);font-size:13px;margin-top:4px}
  /* page */
  .tp-pl{display:grid;grid-template-columns:1fr auto;gap:4px 10px;padding:8px 0;border-bottom:1px solid var(--c-border,#eee)}.tp-bar{grid-column:1/-1;height:8px;border-radius:9px;background:var(--c-border,#e3e6ea);overflow:hidden}.tp-bar u{display:block;height:100%;background:var(--c-primary)}
  body.tp-subject .step-item[data-step="scholarship"],body.tp-subject #btn-generate-pdfs-center,body.tp-subject [data-action="exportSectionPDFs"],body.tp-subject [data-action="exportAllSectionsPDFs"],body.tp-subject [data-action="exportComparisonReportPDF"]{display:none!important}
  #panel-marks .tp-page{max-width:820px;margin:0 auto;padding:4px 0 24px}
  .tp-state{font-size:13px;font-weight:700;border-radius:99px;padding:4px 10px;background:var(--c-success-bg,#e3f6e9);color:var(--c-success-text,#0d6b34);white-space:nowrap}
  body.tp-demo [data-tp=save],body.tp-demo [data-tp=share],body.tp-demo .tp-ic[data-tp=edit],body.tp-demo .tp-hint{display:none!important}
  .tp-demo-pw{margin:4px 0 8px;text-align:center}.tp-demo-pw code{font-size:18px;font-weight:700;padding:6px 12px;border-radius:8px;background:var(--c-primary-soft,#e8f3ee);user-select:all}
  .tp-state{white-space:normal;display:inline-block;line-height:1.3}.tp-admin{font-size:12px;font-weight:600;opacity:.8}
  .tp-state.tp-dirty{background:var(--c-warn-bg,#fdf1dc);color:var(--c-warn-text,#8a5700)}
  .tp-pills{flex:1 1 auto;display:flex;gap:8px;flex-wrap:wrap;min-width:0}
  .tp-pill{min-height:44px;padding:4px 14px;border-radius:99px;border:1.5px solid var(--c-border-strong,#d2d2d7);background:var(--c-surface,#fff);color:var(--c-text,#1d1d1f);font-size:15px;cursor:pointer;text-align:left;line-height:1.2}
  .tp-pill small{display:block;font-size:11.5px;color:var(--c-text2,#6c6c71)}
  .tp-pill[aria-pressed=true]{background:var(--c-primary-soft,#E8F5F1);border-color:var(--c-primary,#0F5C4E);font-weight:700;color:var(--c-primary,#0F5C4E)}
  .tp-pill[aria-pressed=true] small{color:inherit}
  .tp-gridcard{padding:0;overflow:hidden}
  .tp-gh{display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:12px 14px;background:var(--c-primary-soft,#E8F5F1);border-bottom:1px solid var(--c-border,#e0e0e0)}
  .tp-gh h3{margin:0;font-size:16px}
  .tp-prog{font-size:13px;font-weight:700;color:var(--c-primary,#0F5C4E)}
  .tp-hint{font-size:12.5px;color:var(--c-text2,#6c6c71);padding:8px 14px 0}
  .tp-r{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:6px 10px;align-items:center;padding:6px 14px;min-height:52px;border-bottom:1px solid var(--c-border,#e0e0e0);border-left:4px solid transparent;cursor:pointer}
  .tp-r:nth-child(even){background:var(--c-surface2,#fafafc)}
  .tp-r:hover{background:var(--c-primary-soft,#E8F5F1)}
  .tp-r.tp-edited{border-left-color:var(--c-warn,#c77700)}
  .tp-r.tp-open{cursor:default;background:var(--c-primary-soft,#E8F5F1);border-left-color:var(--c-primary,#0F5C4E)}
  .tp-name{min-width:0;overflow-wrap:anywhere;font-size:15px}
  .tp-val{font-weight:700;font-size:16px;text-align:right;min-width:48px}
  .tp-val.tp-none{font-weight:400;color:var(--c-text3,#6d6d71);font-size:13px}
  .tp-tag{font-size:11px;font-weight:700;color:var(--c-warn-text,#8a5700);margin-inline-start:6px}
  .tp-sub{grid-column:1/-1;font-size:13px;color:var(--c-text2,#6c6c71);overflow-wrap:anywhere}
  .tp-r input,.tp-r textarea{font-size:16px;padding:10px;border:1.5px solid var(--c-border-strong,#d2d2d7);border-radius:8px;box-sizing:border-box;background:var(--c-surface,#fff);color:inherit}
  .tp-r input.tp-in{width:96px;text-align:center}
  .tp-r textarea{width:100%;min-height:72px;grid-column:1/-1}
  .tp-r input.bad,.tp-r textarea.bad{border-color:var(--c-danger,#d70015)}
  .tp-rb{display:flex;gap:6px}
  .tp-ic{min-height:44px;min-width:44px;border-radius:10px;border:1px solid var(--c-border-strong,#d2d2d7);background:var(--c-surface,#fff);color:var(--c-text,#1d1d1f);font-size:18px;cursor:pointer}
  .tp-ic.tp-yes{background:var(--c-primary,#0F5C4E);border-color:var(--c-primary,#0F5C4E);color:#fff}
  .tp-chips{grid-column:1/-1;display:flex;gap:6px}
  .tp-chips .tp-btn{min-height:40px;padding:0 14px;font-size:14px}
  .tp-r .tp-err{grid-column:1/-1;margin:0}
  .tp-foot{display:flex;gap:10px;justify-content:space-between;align-items:center;flex-wrap:wrap;padding:12px 14px}
  .tp-empty{padding:18px 14px;color:var(--c-text2,#6c6c71)}
  .step-item.tp-dirty .tp-navdot{display:inline-block}
  .tp-navdot{display:none;width:8px;height:8px;border-radius:50%;background:var(--c-warn,#c77700)}
  @media (max-width:520px){.tp-step{flex-wrap:wrap}.tp-step .tp-lab{flex:1 1 calc(100% - 40px)}.tp-pills{flex:1 1 100%}.tp-r.tp-open{grid-template-columns:minmax(0,1fr) auto}.tp-r.tp-open .tp-name{grid-column:1/-1}.tp-r.tp-open .tp-rb{grid-column:2}.tp-r.tp-open input.tp-in{grid-column:1}}` + ATT_CSS + PO_CSS + FLOW_CSS + TODAY_CSS + HOME_CSS + RAIL_CSS;
  document.head.appendChild(s);
}

function modal(html) {
  injectCss();
  const ov = document.createElement('div'); ov.className = 'tp-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
  ov.innerHTML = `<div class="tp-box">${html}</div>`; document.body.appendChild(ov);
  return { ov, close: () => ov.remove() };
}

const askPassword = (demo) => new Promise(res => {
  const m = modal(`<h3>${esc(demo ? srT('tp_demo_title') : srT('tp_title'))}</h3><p>${esc(demo ? srT('tp_demo_body') : srT('tp_password_prompt'))}</p>${demo ? `<p class="tp-demo-pw"><code>${esc(srT('tp_demo_pw'))}</code></p>` : ''}<input type="password" id="tp-pw" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="${esc(srT('tp_password'))}"><div class="tp-err" id="tp-pw-err" role="alert"></div>
    <div class="tp-act"><button class="tp-btn" id="tp-no">${esc(srT('tp_cancel'))}</button><button class="tp-btn tp-primary" id="tp-ok">${esc(srT('tp_unlock'))}</button></div>`);
  const pw = m.ov.querySelector('#tp-pw'); pw.focus();
  m.ov.querySelector('#tp-no').onclick = () => { m.close(); res(null); };
  const go = () => { if (pw.value) { m.close(); res(pw.value.trim()); } };
  m.ov.querySelector('#tp-ok').onclick = go; pw.onkeydown = e => { if (e.key === 'Enter') go(); };
});

const ask = (title, body, yes, no) => new Promise(res => {
  const m = modal(`<h3>${esc(title)}</h3><p>${esc(body)}</p><div class="tp-act"><button class="tp-btn" id="tp-n">${esc(no)}</button><button class="tp-btn tp-primary" id="tp-y">${esc(yes)}</button></div>`);
  m.ov.querySelector('#tp-n').onclick = () => { m.close(); res(false); }; m.ov.querySelector('#tp-y').onclick = () => { m.close(); res(true); }; m.ov.querySelector('#tp-y').focus();
});

// ---- safety copy (IndexedDB, this pack only) ----
let draftTimer = null, hooked = false;
async function writeDraft() {
  const tp = APP.teacherPack; if (!tp) return;
  if (tp.state.changes) {
    const ok = await putDraft(tp.state.payload.pack_id, await sealPack(tp.password, tp.state.payload, 100000), Date.now());
    if (!ok && !tp.draftWarned) { tp.draftWarned = true; toast(srT('tp_no_draft'), 'warn'); }
  }
  keepInstalled(tp); // this phone's pack copy (pack app mode) follows every change and every save
}
/** Pack app mode: only a browser that was set up as a pack phone loads the module. */
function keepInstalled(tp) { try { if (localStorage.getItem('studin_pack_app') === '1' && !tp.demo) import('./pack-app-mode.js').then(m => m.persist(tp)).catch(() => {}); } catch { /* storage blocked: nothing to keep */ } }
const scheduleDraft = () => { clearTimeout(draftTimer); draftTimer = setTimeout(writeDraft, 1500); };
function hookLifecycle() {
  if (hooked) return; hooked = true;
  const flush = () => { clearTimeout(draftTimer); writeDraft(); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  window.addEventListener('pagehide', flush);
}
/** A new academic year starts a new pack. The earlier year's working copy in this browser is offered for removal. */
async function offerRemoveOldYears(tp) {
  const p = tp.state.payload;
  for (const d of await listDrafts()) {
    if (d.packId === p.pack_id) continue;
    let o; try { o = await openPack(tp.password, d.bytes); } catch { continue; }
    if (o.teacher?.id !== p.teacher?.id || !(Number(o.year) < Number(p.year))) continue;
    if (await ask(srT('tp_old_title'), srT('tp_old_body', { year: o.year_label || String(o.year) }), srT('tp_old_yes'), srT('tp_old_no'))) await clearDraft(d.packId);
  }
}
/** A newer backup copy than the file means her last session ended without saving: offer to continue it. */
async function offerResume(tp) {
  const d = await getDraft(tp.state.payload.pack_id), refresh = isRefresh(tp.state.payload);
  if (!d) { if (refresh) toast(srT('tp_refresh_alone'), 'info'); return; }
  let dp; try { dp = await openPack(tp.password, d.bytes); } catch { return; } // made with another password: not ours to open
  if (refresh) { // Pro sent the same pack back updated: its data is the base, her unsent work is put on top
    try {
      const r = mergeRefresh(createState(dp), tp.state.payload);
      if (r.ok) {
        const keys = diffKeys(tp.state, r.state); keys.forEach(k => tp.touched.add(k)); tp.state = r.state; selectSection(0);
        toast(srT(r.kept ? 'tp_merged' : 'tp_refresh_alone', { n: r.kept }), 'info'); return;
      }
    } catch { /* fall through to the ordinary resume question */ }
  }
  const fileAt = Date.parse(tp.state.payload.saved_at || '') || 0;
  if (dp.rev !== tp.state.payload.rev || d.editedAt <= fileAt) return; // the file is as new as the backup
  if (!(await ask(srT('tp_resume_title'), srT('tp_resume_body', { when: new Date(d.editedAt).toLocaleString() }), srT('tp_resume_yes'), srT('tp_resume_no')))) return;
  const base = tp.state, st = createState(dp), keys = diffKeys(base, st);
  st.changes = keys.length; st.dirty = keys.length > 0; keys.forEach(k => tp.touched.add(k)); tp.state = st;
  selectSection(0);
}

function workbookFile(state, i) {
  const wb = XLSX.utils.book_new();
  for (const s of toWorkbookRows(state, i).sheets) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(s.rows), s.name);
  const bytes = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  return new File([bytes], `${sectionLabel(state.payload.sections[i])}.xlsx`, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

/** What she may edit in a class: her subjects, plus absent days and remarks when she is the class teacher. */
const choicesFor = sec => [...sec.subjects.filter(s => canEditMarks(sec, s.id)).map(s => ({ id: s.id, name: s.name })), ...(isClassTeacher(sec) ? [{ id: ATT, name: srT('tp_att_remarks') }] : [])];

/** Entry point: called by handleHomeImportFiles for a .studinpack file. `importFile` is the existing single-file import. */
/** Puts an already decrypted pack on screen. `restore` (installed copy) brings back the unsaved-change count and skips the file questions. Returns false when another tab holds it. */
async function enterPack(bytes, pw, { importFile, demo, fileName, restore }) {
  const opened = await openPackEx(pw, bytes), state = createState(opened.obj);
  if (!demo && !(await claimPack(state.payload.pack_id))) { toast(srT('tp_open_elsewhere'), 'warn'); return false; }
  if (restore) { state.changes = restore.changes || 0; state.dirty = state.changes > 0; }
  APP.teacherPack = { state, password: pw, kit: opened.kit, fileName, importFile, demo: !!demo, sec: 0, sub: null, test: null, view: 'home', inClass: false, editing: null, touched: new Set(restore?.touched || []) };
  selectSection(0);
  if (!demo) { hookLifecycle(); if (!restore) { await offerResume(APP.teacherPack); await offerRemoveOldYears(APP.teacherPack); } }
  document.body.classList.add('tp-open'); document.body.classList.toggle('tp-demo', !!demo);
  import('./pack-app-mode.js').then(m => m.bindAct(importFile)).catch(() => {});   // the More menu works for every open pack
  goStep('marks'); return true;
}
/** Pack app mode unlock: opens this phone's copy with the password the lock released. Throws when the copy cannot be opened. */
export async function openPackBytes(bytes, pw, ctx) { return enterPack(bytes, pw, ctx); }
export { modal, ask, askPassword };
export const touchDraft = () => scheduleDraft();

export async function openPackFile(file, { importFile, demo }) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!isPack(bytes)) { toast(srT('tp_not_pack'), 'warn'); return; }
  for (;;) {
    const pw = await askPassword(demo); if (!pw) return;
    try {
      if (!(await enterPack(bytes, pw, { importFile, demo, fileName: file.name }))) return;
      if (!demo) import('./pack-app-mode.js').then(m => m.afterOpen(APP.teacherPack)).catch(e => console.error(e)); // offers "this phone is my pack app"
      return;
    } catch (e) {
      const key = { pack_too_large: 'tp_too_large', pack_newer_version: 'tp_newer', not_a_pack: 'tp_not_pack' }[e.message];
      if (key) { toast(srT(key), 'warn'); return; }
      toast(srT('tp_wrong'), 'warn'); // wrong password and damaged file look the same on purpose
    }
  }
}

/** Picks a class. The subject stays when she teaches it there, otherwise her first choice. */
function selectSection(i) {
  const tp = APP.teacherPack, sec = tp.state.payload.sections[i], ch = choicesFor(sec);
  tp.sec = i; tp.editing = null;
  document.body.classList.toggle('tp-subject', !isClassTeacher(sec));
  if (!ch.some(c => c.id === tp.sub)) tp.sub = ch[0]?.id ?? null;
  if (!sec.tests.some(t => t.id === tp.test)) tp.test = sec.tests[0]?.id ?? null;
}

const FH = { choicesFor, selectSection };

/** Home -> a class: opens its page on Attendance, with Marks and Portion starting at their first question. */
function openClass(i) {
  const tp = APP.teacherPack; selectSection(i); tp.inClass = true; tp.view = 'today'; tp.editing = null;
  flowStart(tp, 'tests', FH); flowStart(tp, 'portion', FH);
}
/** Desktop side panels (the shell's left and right rails) show my classes and today's periods while a pack page is open. */
function paintRails() {
  if (!APP.teacherPack || !document.getElementById('panel-marks')?.classList.contains('active')) return;
  import('../../core/vs-shell.js').then(m => {
    m.renderShellLeftRail('marks'); m.renderShellRightRail('marks'); wireRails();
    // Once per opened pack: wide screens open both panels (classes left, today right); narrower screens keep them closed so the page has room.
    if (!APP.teacherPack._railSet) {
      APP.teacherPack._railSet = true; const wide = window.innerWidth >= 1100;
      for (const side of ['start', 'end']) { const st = APP.shellState?.[side]; if (st && st.collapsed === wide) m.vsShellToggle(side); }
    }
  }).catch(() => {});
}
function wireRails() {
  for (const id of ['shell-rail-start', 'shell-rail-end']) {
    const el = $(id); if (!el || el._tpRail) continue; el._tpRail = true;
    el.addEventListener('click', e => {
      const b = e.target.closest('.tp-rail [data-tp]'), panel = $('panel-marks'); if (!b || !panel || !APP.teacherPack) return;
      const f = document.createElement('button'); Object.entries(b.dataset).forEach(([k, v]) => { f.dataset[k] = v; }); f.hidden = true; panel.append(f); f.click(); f.remove(); // the same handler as a tap on the page
    });
  }
}
globalThis.__studinPackRail = side => { const tp = APP.teacherPack; return !tp ? '' : side === 'left' ? railLeft(tp) : railRight(tp); };

/** Leaves a demo pack and goes back to the free app's first screen. */
export function exitDemo() { closePack(); goStep('home'); }

/** Called by goStep('marks'). */
export function renderMarksPage() {
  injectCss();
  const panel = $('panel-marks'), tp = APP.teacherPack;
  if (!panel) return;
  if (!tp) { panel.innerHTML = ''; return; }
  const st = tp.state, p = st.payload, sec = p.sections[tp.sec], ch = choicesFor(sec), att = tp.sub === ATT;
  if (!tp.fl) { flowStart(tp, 'tests', FH); flowStart(tp, 'portion', FH); }
  const test = sec.tests.find(t => t.id === tp.test);
  const dirty = st.changes > 0, sub = [p.year_label, p.institution?.name].filter(Boolean).map(esc).join(' · ');
  const admin = !tp.demo && p.ledger?.ingested_upto ? esc(srT('tp_admin_upto', { n: p.ledger.ingested_upto })) : '';
  const strip = `<div class="tp-thin"><div class="tp-who2">${esc(p.teacher?.name || '')}${sub || admin ? `<small>${[sub, admin].filter(Boolean).join(' · ')}</small>` : ''}</div><button class="tp-sv" data-tp="save">${esc(srT('tp_save'))}</button><span class="tp-state${dirty ? ' tp-dirty' : ''}" id="tp-state">${esc(tp.demo ? srT('tp_demo_badge') : stateText(tp, dirty, st))}</span></div>`;
  let body;
  const head = tp.inClass && tp.view !== 'home' ? classHeadHtml(tp, sec) : '';
  if (tp.view === 'home') {
    body = homeHtml(tp);
  } else if (tp.view === 'today' && tp.inClass) {
    body = head + attendanceHtml(tp, sec, { noClass: true });
  } else if (tp.view === 'today') {
    const lines = [];
    for (const t of sec.tests) for (const c of ch) { if (c.id === ATT) continue; const pr = progress(st, tp.sec, t.id, c.id); lines.push(`<div class="tp-pl"><span>${esc(c.name)} · ${esc(t.name)}</span><b>${esc(srT('tp_today_progress', { done: pr.done, total: pr.total }))}</b><i class="tp-bar"><u style="width:${pr.total ? Math.round(100 * pr.done / pr.total) : 0}%"></u></i></div>`); }
    body = todayHtml(tp) + attendanceHtml(tp, sec) + `<div class="card"><h3>${esc(srT('tp_today_portion'))} · ${esc(sectionLabel(sec))}</h3>${lines.join('') || `<div class="tp-empty">${esc(srT('tp_no_tests'))}</div>`}</div>`;
  } else if (tp.view === 'portion') {
    body = head + portionHtml(tp, sec, FH);
  } else {
    const max = !att && test ? test.max[String(tp.sub)] : null;
    const pr = !att && test && tp.sub !== null ? progress(st, tp.sec, test.id, tp.sub) : null;
    const rows = !test ? `<div class="tp-empty">${esc(srT('tp_no_tests'))}</div>` : !ch.length ? `<div class="tp-empty">${esc(srT('tp_no_subjects'))}</div>` : sec.students.map(s => rowHtml(tp, sec, test, s, att)).join('');
    body = head + (flowHtml(tp, 'tests', FH) || `${trailHtml(tp, 'tests', FH)}<div class="card tp-gridcard" style="margin-top:8px">
      <div class="tp-gh"><h3>${esc(!test ? '' : att ? srT('tp_title_att', { test: test.name }) : srT('tp_title_marks', { subject: ch.find(c => c.id === tp.sub)?.name || '', test: test.name, max }))}</h3>${pr ? `<span class="tp-prog" id="tp-prog">${esc(srT('tp_entered', { done: pr.done, total: pr.total }))}</span>` : ''}</div>
      ${test && ch.length ? `<div class="tp-hint">${esc(srT(att ? 'tp_hint_att' : 'tp_hint'))}</div>` : ''}
      <div id="tp-rows">${rows}</div></div>`);
  }
  panel.innerHTML = `<div class="tp-page">${strip}${body}</div>`;
  document.querySelector('.step-item[data-step="marks"]')?.classList.toggle('tp-dirty', dirty);
  paintRails();
  const open = panel.querySelector('.tp-r.tp-open input,.tp-r.tp-open textarea'); if (open) { open.focus(); if (open.select && open.tagName === 'INPUT') open.select(); }
}

/** The bottom bar of a pack teacher calls this. */
export function packTab(k) {
  const tp = APP.teacherPack; if (!tp) return;
  if (k === 'analysis') { commitRow($('panel-marks')); return seeAnalysis($('panel-marks')); }
  if (k === 'home') { tp.view = 'home'; tp.inClass = false; tp.editing = null; if (!document.getElementById('panel-marks')?.classList.contains('active')) goStep('marks'); else renderMarksPage(); return; }
  if (k === 'today' || k === 'portion' || k === 'tests') {
    const active = document.getElementById('panel-marks')?.classList.contains('active');
    if (active && k !== 'today' && (tp.view || 'tests') === k) flowStart(tp, k, FH); // tapping the open tab again goes back to its first question
    tp.view = k; tp.editing = null; if (!active) goStep('marks'); else renderMarksPage();
  }
}
globalThis.__studinPackTab = packTab;

function rowHtml(tp, sec, test, s, att) {
  const st = tp.state, i = tp.sec, open = tp.editing === s.id, key = `${i}|${test.id}|${tp.sub}|${s.id}`, edited = tp.touched.has(key);
  const cls = `tp-r${open ? ' tp-open' : ''}${edited ? ' tp-edited' : ''}`, tag = edited ? `<span class="tp-tag">${esc(srT('tp_changed'))}</span>` : '';
  const nm = `<div class="tp-name">${esc(s.name)}${tag}</div>`;
  const btns = `<div class="tp-rb"><button class="tp-ic tp-yes" data-tp="ok" aria-label="${esc(srT('tp_ok'))}">✓</button><button class="tp-ic" data-tp="no" aria-label="${esc(srT('tp_cancel_row'))}">✕</button></div>`;
  if (!att) {
    const v = showCell(getCell(st, i, test.id, s.id, tp.sub));
    if (open) return `<div class="${cls}" data-s="${esc(s.id)}">${nm}<input class="tp-in" type="text" inputmode="decimal" enterkeyhint="next" autocomplete="off" value="${esc(v)}" aria-label="${esc(s.name)}">${btns}
      <div class="tp-chips"><button class="tp-btn" data-tp="chip" data-val="AB">AB</button><button class="tp-btn" data-tp="chip" data-val="NA">NA</button></div><div class="tp-err" role="alert"></div></div>`;
    return `<div class="${cls}" data-s="${esc(s.id)}" role="button" tabindex="0" aria-label="${esc(srT('tp_edit_row', { name: s.name }))}">${nm}<div class="tp-val${v ? '' : ' tp-none'}">${esc(v || srT('tp_no_mark'))}</div><button class="tp-ic" data-tp="edit" tabindex="-1" aria-hidden="true">✎</button></div>`;
  }
  const e = getExtra(st, i, test.id, s.id) || { absent: 0, remark: '' };
  if (open) return `<div class="${cls}" data-s="${esc(s.id)}">${nm}<input class="tp-in" type="text" inputmode="numeric" enterkeyhint="next" autocomplete="off" data-f="absent" value="${esc(String(e.absent))}" aria-label="${esc(srT('tp_days'))}: ${esc(s.name)}">${btns}
    <textarea data-f="remark" maxlength="1000" enterkeyhint="done" placeholder="${esc(srT('tp_remark'))}" aria-label="${esc(srT('tp_remark'))}: ${esc(s.name)}">${esc(e.remark)}</textarea><div class="tp-err" role="alert"></div></div>`;
  return `<div class="${cls}" data-s="${esc(s.id)}" role="button" tabindex="0" aria-label="${esc(srT('tp_edit_row', { name: s.name }))}">${nm}<div class="tp-val">${esc(srT('tp_absent_n', { n: e.absent }))}</div><button class="tp-ic" data-tp="edit" tabindex="-1" aria-hidden="true">✎</button><div class="tp-sub">${esc(e.remark || srT('tp_no_remark'))}</div></div>`;
}

/** Saves the open row. Returns false (and shows why) when a value is not allowed. */
function commitRow(panel) {
  const tp = APP.teacherPack, row = panel.querySelector('.tp-r.tp-open'); if (!row) return true;
  const st = tp.state, sid = row.dataset.s, test = st.payload.sections[tp.sec].tests.find(t => t.id === tp.test), att = tp.sub === ATT;
  const r = att ? setAttendance(st, tp.sec, test.id, sid, { absent: row.querySelector('[data-f=absent]').value, remark: row.querySelector('[data-f=remark]').value })
    : setMark(st, tp.sec, test.id, sid, tp.sub, row.querySelector('input').value);
  if (!r.ok) {
    row.querySelectorAll('input,textarea').forEach(x => x.classList.add('bad'));
    row.querySelector('.tp-err').textContent = srT(ERR[r.code] || 'tp_err_type', { max: test.max[String(tp.sub)] });
    return false;
  }
  if (r.changed) { tp.touched.add(`${tp.sec}|${test.id}|${tp.sub}|${sid}`); scheduleDraft(); }
  tp.editing = null; return true;
}

const stamp = () => packFileName(APP.teacherPack?.state.payload.teacher?.name);

const savedKey = id => 'si-pack-saved-' + id;
const lastSavedAt = tp => { try { return localStorage.getItem(savedKey(tp.state.payload.pack_id)) || ''; } catch { return ''; } };
/** The one line that tells the teacher whether anything is at risk: unsent count, or "No data to sync" with the last save time. */
function stateText(tp, dirty, st) {
  if (dirty) return st.changes === 1 ? srT('tp_state_dirty_one') : srT('tp_state_dirty', { n: st.changes });
  const at = lastSavedAt(tp); if (!at) return srT('tp_state_clean');
  const d = new Date(at); return srT('tp_state_clean_at', { t: d.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) });
}

/** Re-encrypts with the same password. The file name carries the date and time of this save. */
export async function savePack(share) {
  const tp = APP.teacherPack; if (!tp) return;
  if (tp.demo) return toast(srT('tp_demo_block'), 'info');
  const payload = toPayload(tp.state);
  await sealLedger(payload);
  const bytes = tp.kit ? await sealWithKit(tp.kit, payload) : await sealPack(tp.password, payload);
  const name = stamp();
  if (share) {
    try { await navigator.share({ files: [new File([bytes], name, { type: 'application/octet-stream' })] }); } catch (e) { if (e.name === 'AbortError') return; throw e; }
  } else {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 8000);
  }
  tp.state.payload = payload; tp.state.dirty = false; tp.state.changes = 0; tp.touched.clear(); tp.lastSaved = name; try { localStorage.setItem(savedKey(payload.pack_id), new Date().toISOString()); } catch {} // the file now on disk is this one
  toast(srT('tp_saved'), 'success'); renderMarksPage(); keepInstalled(tp);
  // Never cleared on its own: the teacher decides once her file is safe.
  if (await ask(srT('tp_clear_title'), srT('tp_clear_body', { name }), srT('tp_clear_yes'), srT('tp_clear_no'))) await clearDraft(payload.pack_id);
}

async function seeAnalysis(panel) {
  const tp = APP.teacherPack; if (!commitRow(panel)) { renderMarksPage(); return; }
  APP.attendanceData = attendanceData(tp.state, tp.sec);
  await tp.importFile(workbookFile(tp.state, tp.sec));
  goStep('home');
  // "See analysis" means the analysis, not one more button to find: press Run Analysis as soon as the import has enabled it.
  for (let i = 0; i < 25; i++) { const run = $('btn-home-run-analysis'); if (run && !run.disabled && run.offsetParent) { run.click(); break; } await new Promise(r => setTimeout(r, 120)); }
}

/** One handler for the whole page (set once; the panel's markup is rebuilt on every change). */
function wire(panel) {
  if (panel._tpWired) return; panel._tpWired = true;
  const again = () => renderMarksPage();
  attWire(panel, { again, modal, toast, tp: () => APP.teacherPack });
  const startEdit = sid => { const tp = APP.teacherPack; if (tp.editing === sid) return; if (!commitRow(panel)) { again(); return; } tp.editing = sid; again(); };
  panel.addEventListener('click', async e => {
    const tp = APP.teacherPack; if (!tp) return;
    const b = e.target.closest('[data-tp]'), row = e.target.closest('.tp-r');
    if (tp.demo && (row || (b && ['edit', 'ok', 'chip', 'save'].includes(b.dataset.tp)))) return toast(srT('tp_demo_block'), 'info');
    if (!b && row && !row.classList.contains('tp-open')) return startEdit(row.dataset.s);
    if (!b) return;
    const k = b.dataset.tp;
    if (k === 'edit') return startEdit(row.dataset.s);
    if (k === 'ok') { if (commitRow(panel)) again(); return; } // a refused value keeps the row open with its message
    if (k === 'no') { tp.editing = null; return again(); }
    if (k === 'chip') { const inp = row.querySelector('input'); inp.value = inp.value.toUpperCase() === b.dataset.val ? '' : b.dataset.val; if (commitRow(panel)) again(); return; }
    if (k === 'save') return savePack(false);
    if (k === 'home-go') { if (!commitRow(panel)) return again(); tp.view = 'home'; tp.inClass = false; return again(); }
    if (k === 'cls-open') { if (!commitRow(panel)) return again(); openClass(Number(b.dataset.i)); return again(); }
    if (k === 'cls-analysis') { selectSection(Number(b.dataset.i)); return packTab('analysis'); }
    if (k === 'seg') { if (!commitRow(panel)) return again(); const v = b.dataset.v; if (tp.view === v && v !== 'today') flowStart(tp, v, FH); tp.view = v; tp.editing = null; return again(); }
    if (k === 'att-go') { tp.inClass = true; tp.view = 'today'; }
    if (attClick(k, b, tp, { again, modal, toast, tp: () => APP.teacherPack })) return;
    if (poClick(k, b, tp, { again, toast, modal })) return;
    if (!commitRow(panel)) return again(); // a pill never throws away a half-typed row
    flowClick(k, b, tp, FH);
    again();
  });
  panel.addEventListener('keydown', e => {
    const tp = APP.teacherPack; if (!tp) return;
    const row = e.target.closest('.tp-r');
    if (tp.demo) { if (row && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toast(srT('tp_demo_block'), 'info'); } return; }
    if (row && !row.classList.contains('tp-open') && (e.key === 'Enter' || e.key === ' ') && e.target === row) { e.preventDefault(); return startEdit(row.dataset.s); }
    if (!row || !row.classList.contains('tp-open')) return;
    if (e.key === 'Escape') { tp.editing = null; return again(); }
    if (e.key !== 'Enter' || e.shiftKey) return;
    const att = tp.sub === ATT;
    if (att && e.target.dataset.f === 'absent') { e.preventDefault(); row.querySelector('textarea').focus(); return; }
    e.preventDefault();
    if (!commitRow(panel)) return again();
    const rows = [...panel.querySelectorAll('.tp-r')], next = rows[rows.indexOf(row) + 1];
    tp.editing = next ? next.dataset.s : null; again();
  });
}

/** Wired lazily from goStep('marks'). */
export function showMarksPage() { const panel = $('panel-marks'); if (panel) wire(panel); renderMarksPage(); }

/** Leaves pack mode (an Excel file was chosen instead). */
export function closePack() {
  APP.teacherPack = null; document.body.classList.remove('tp-open', 'tp-demo');
  const p = $('panel-marks'); if (p) p.innerHTML = '';
  document.querySelector('.step-item[data-step="marks"]')?.classList.remove('tp-dirty');
}
