// Career path explorer: pick a stage, drill down level by level (school stream, degree, postgraduate, doctorate),
// and see colleges for the chosen degree by state, district and city. Text only (createElement + textContent).
import { srT } from '../../core/render-i18n.js';
import { norm } from '../../bal/explore/courses-logic.js';
import { indexTree, childrenOf, hasOptions, relatedCourses, starts, searchNodes, pathFor, validPathTree, stateSlug, validColleges, districtsOf, citiesOf, filterColleges, safeCollegeUrl } from '../../bal/explore/path-logic.js';
import { examMap, linkState } from '../../bal/explore/courses-logic.js';
import { localDateString, formatDay, isSafeUrl } from '../../bal/explore/feed-logic.js';
import { loadCareers, loadCourses, loadExams, loadLinkStatus, loadStates, loadColleges } from '../../dal/explore/explore-data.js';

const t = (k, p) => srT(k, p);
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null && text !== '') e.textContent = text; return e; }
const C = { ready: false, idx: null, tree: [], exams: new Map(), hosts: [], links: null, courseIds: new Set(), states: [], host: null,
  path: [], q: '', st: '', dist: '', city: '', coll: null, collState: '', shown: 0 };
const PAGE = 20;
const short = (s, n = 90) => (s && s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s || '');

/* ---------- small pieces ---------- */
function optionCard(n, onPick) {
  const b = el('button', 'pathx-opt'); b.type = 'button';
  b.append(el('b', 'pathx-opt-t', n.t));
  if (n.s) b.append(el('span', 'pathx-opt-s', short(n.s)));
  b.addEventListener('click', () => onPick(n));
  return b;
}
function badge(id) {
  const ls = linkState(C.links, id, localDateString());
  if (ls.kind === 'none') return null;
  const lang = window.SR_LANG || 'en';
  const txt = ls.kind === 'ok' ? t('link_ok', { date: formatDay(ls.date, lang) }) : ls.kind === 'changed' ? t('link_changed', { date: formatDay(ls.date, lang) }) : ls.kind === 'moved' ? t('link_moved', { host: ls.host || '' }) : t('link_bad');
  return el('span', 'cr-badge cr-' + ls.kind, txt);
}
function examLinks(ids) {
  const list = (ids || []).map((id) => C.exams.get(id)).filter((e) => e && isSafeUrl(e.url, C.hosts));
  if (!list.length) return null;
  const ul = el('ul', 'pathx-links'); ul.setAttribute('aria-label', t('path_official'));
  list.forEach((e) => {
    const li = el('li'); const a = el('a', 'explore-link cr-examlink', e.name); a.href = e.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
    a.append(el('span', 'sr-only', ' ' + t('explore_opens_new_tab')), el('span', '', ' ↗')); li.append(a);
    const b = badge(e.id); if (b) li.append(' ', b); ul.append(li);
  });
  return ul;
}

/* ---------- state ---------- */
const cur = () => (C.path.length ? C.path[C.path.length - 1] : null);
function pick(n) { C.path.push(n); C.coll = C.coll; renderAll(); }
function goTo(id) { C.path = pathFor(id, C.idx); C.q = ''; renderAll(); window.scrollTo && 0; }
function backTo(i) { C.path = C.path.slice(0, i + 1); renderAll(); }
function reset() { C.path = []; C.q = ''; renderAll(); }

/* ---------- left rail: your path ---------- */
function railEl() {
  const box = el('aside', 'pathx-rail');
  box.append(el('h2', 'pathx-h', t('path_your_path')));
  const ol = el('ol', 'pathx-steps');
  if (!C.path.length) ol.append(el('li', 'pathx-step pathx-step-next', t('path_title_start')));
  C.path.forEach((n, i) => {
    const li = el('li', 'pathx-step ' + (i === C.path.length - 1 ? 'pathx-step-now' : 'pathx-step-done'));
    const b = el('button', 'pathx-step-btn', n.t); b.type = 'button'; b.addEventListener('click', () => backTo(i)); li.append(b); ol.append(li);
  });
  const n = cur();
  if (n && n.lad) n.lad.forEach((l) => ol.append(el('li', 'pathx-step pathx-step-next', l.t)));
  box.append(ol);
  if (C.path.length) {
    const b = el('button', 'pathx-link', t('path_start_over')); b.type = 'button'; b.addEventListener('click', reset); box.append(b);
  }
  return box;
}

/* ---------- centre ---------- */
function startStrip() {
  const strip = el('div', 'pathx-strip');
  const row = el('div', 'pathx-strip-row');
  const wrap = el('div', 'pathx-field'); const lab = el('label', 'pathx-lab', t('path_finished')); lab.htmlFor = 'pathx-start';
  const sel = el('select'); sel.id = 'pathx-start'; sel.className = 'pathx-select';
  starts(C.tree).forEach((n) => { const o = el('option', '', n.t); o.value = n.id; sel.append(o); });
  const first = C.path[0]; if (first) sel.value = first.id;
  wrap.append(lab, sel);
  const go = el('button', 'pathx-go', t('path_go')); go.type = 'button';
  go.addEventListener('click', () => { const n = C.idx.byId.get(sel.value); if (n) { C.path = [n]; C.q = ''; renderAll(); } });
  const sw = el('div', 'pathx-field pathx-field-grow'); const sl = el('label', 'pathx-lab', t('path_search')); sl.htmlFor = 'pathx-q';
  const q = el('input'); q.type = 'search'; q.id = 'pathx-q'; q.className = 'pathx-input'; q.placeholder = t('path_search'); q.autocomplete = 'off'; q.value = C.q;
  let timer = null; q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { C.q = q.value; renderMain(); }, 150); });
  sw.append(sl, q);
  row.append(wrap, go, sw); strip.append(row);
  return strip;
}
function resultsEl() {
  const hits = searchNodes(C.tree, C.q, C.idx);
  const box = el('section', 'pathx-block'); box.append(el('h3', 'pathx-h3', t('path_search_results')));
  if (!hits.length) { box.append(el('p', 'pathx-note', t('courses_none'))); return box; }
  const ul = el('ul', 'pathx-results');
  hits.forEach((h) => {
    const li = el('li'); const b = el('button', 'pathx-result'); b.type = 'button';
    b.append(el('b', '', h.node.t), el('span', 'pathx-crumb', pathFor(h.node.id, C.idx).slice(0, -1).map((x) => x.t).join(' › ')));
    b.addEventListener('click', () => goTo(h.node.id)); li.append(b); ul.append(li);
  });
  box.append(ul); return box;
}
function startCards() {
  const box = el('section', 'pathx-block');
  box.append(el('h2', 'pathx-h2', t('path_title_start')), el('p', 'pathx-note', t('path_hint_start')));
  const g = el('div', 'pathx-grid');
  starts(C.tree).forEach((n) => g.append(optionCard(n, (x) => { C.path = [x]; renderAll(); })));
  box.append(g); return box;
}
function detailEl(n) {
  const box = el('section', 'pathx-detail');
  box.append(el('h2', 'pathx-h2 pathx-title', n.t));
  if (n.s) box.append(el('p', 'pathx-sub', n.s));
  const facts = [];
  if (n.x) facts.push([t('path_entry'), n.x]);
  if (facts.length) { const g = el('dl', 'pathx-facts'); facts.forEach(([k, v]) => { g.append(el('dt', '', k), el('dd', '', v)); }); box.append(g); }
  const links = examLinks(n.ex); if (links) box.append(el('h3', 'pathx-h3', t('path_official')), links);
  const ids = [...relatedCourses(n, C.idx)].filter((id) => C.courseIds.has(id));
  if (ids.length) {
    const b = el('button', 'pathx-secondary', t('path_related', { n: ids.length })); b.type = 'button';
    b.addEventListener('click', () => document.dispatchEvent(new CustomEvent('explore:courses', { detail: { ids, label: n.t } })));
    box.append(b);
  }
  if (n.lad && n.lad.length) {
    box.append(el('h3', 'pathx-h3', t('path_leads')));
    const row = el('div', 'pathx-ladder');
    const mk = (txt, sub, on) => { const s = el('span', 'pathx-rung' + (on ? ' pathx-rung-on' : '')); s.append(el('b', '', txt)); if (sub) s.append(el('small', '', sub)); return s; };
    row.append(mk(n.t, t('path_stage_ug'), true));
    n.lad.forEach((l) => { row.append(el('span', 'pathx-arrow', '→'), mk(l.t, l.k === 'Doctorate' || l.k === 'Doctorate-level' ? t('path_stage_phd') : t('path_stage_pg'), false)); });
    box.append(row);
    const ul = el('ul', 'pathx-ladnotes'); n.lad.forEach((l) => ul.append(el('li', '', l.t + ': ' + l.s))); box.append(ul);
  }
  return box;
}
function optionsEl(n) {
  const kids = childrenOf(n, C.idx);
  const box = el('section', 'pathx-block');
  box.append(el('h3', 'pathx-h3', t('path_pick_next')), el('p', 'pathx-note', t('path_pick_next_hint')));
  const g = el('div', 'pathx-grid');
  kids.forEach((k) => g.append(optionCard(k, pick)));
  box.append(g); return box;
}
function mainEl() {
  const m = el('main', 'pathx-main'); m.id = 'pathx-main';
  m.append(startStrip());
  const body = el('div', 'pathx-body'); body.id = 'pathx-body'; m.append(body);
  return m;
}
function renderMain() {
  const body = C.host.querySelector('#pathx-body'); if (!body) return;
  body.replaceChildren();
  if (C.q.trim()) { body.append(resultsEl()); return; }
  const n = cur();
  if (!n) { body.append(startCards()); return; }
  body.append(detailEl(n));
  if (hasOptions(n, C.idx)) body.append(optionsEl(n)); else body.append(el('p', 'pathx-note', t('path_end_note')));
}

/* ---------- right panel: colleges ---------- */
async function pickState(state) {
  C.st = state; C.dist = ''; C.city = ''; C.coll = null; C.collState = ''; C.shown = 0;
  if (!state) { renderColleges(); return; }
  try { const d = await loadColleges(stateSlug(state)); if (validColleges(d)) { C.coll = d; } else C.coll = null; } catch (e) { C.coll = null; }
  C.collState = state; renderColleges();
}
function sel(label, value, opts, onChange, id) {
  const w = el('div', 'pathx-field'); const l = el('label', 'pathx-lab', label); l.htmlFor = id;
  const s = el('select'); s.id = id; s.className = 'pathx-select';
  opts.forEach(([v, txt]) => { const o = el('option', '', txt); o.value = v; s.append(o); }); s.value = value;
  s.addEventListener('change', () => onChange(s.value)); w.append(l, s); return w;
}
function renderColleges() {
  const box = C.host.querySelector('#pathx-colleges'); if (!box) return;
  box.replaceChildren();
  const n = cur();
  const ids = n ? new Set([...relatedCourses(n, C.idx)].filter((id) => C.courseIds.has(id))) : new Set();
  box.append(el('h2', 'pathx-h', n && ids.size ? t('path_colleges_for', { name: n.t }) : t('path_colleges')));
  if (!n || !ids.size) { box.append(el('p', 'pathx-note', t('path_pick_degree'))); return; }
  box.append(sel(t('path_state'), C.st, [['', t('path_all')], ...C.states.map((s) => [s, s])], (v) => pickState(v), 'pathx-state'));
  if (!C.st) { box.append(el('p', 'pathx-note', t('path_choose_state'))); return; }
  if (!C.coll) {
    box.append(el('p', 'pathx-note', t('path_no_list', { state: C.st })));
    const ul = el('ul', 'pathx-links');
    ['aishe', 'nirf', 'nmc', 'aicte', 'ugc'].map((id) => C.exams.get(id)).filter((e) => e && isSafeUrl(e.url, C.hosts)).forEach((e) => {
      const li = el('li'); const a = el('a', 'explore-link cr-examlink', e.name); a.href = e.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.append(el('span', '', ' ↗')); li.append(a); ul.append(li);
    });
    box.append(ul); return;
  }
  const dists = districtsOf(C.coll), cities = citiesOf(C.coll, C.dist);
  box.append(sel(t('path_district'), C.dist, [['', t('path_all')], ...dists.map((d) => [d, d])], (v) => { C.dist = v; C.city = ''; C.shown = 0; renderColleges(); }, 'pathx-dist'));
  box.append(sel(t('path_city'), C.city, [['', t('path_all')], ...cities.map((d) => [d, d])], (v) => { C.city = v; C.shown = 0; renderColleges(); }, 'pathx-city'));
  const list = filterColleges(C.coll, { district: C.dist, city: C.city, courseIds: ids });
  if (!list.length) { box.append(el('p', 'pathx-note', t('path_none_match'))); }
  else {
    const card = el('div', 'pathx-collist'); const upto = list.slice(0, Math.max(C.shown, PAGE)); C.shown = upto.length;
    upto.forEach((c) => {
      const row = el('div', 'pathx-college'); row.append(el('b', '', c.name), el('span', 'pathx-note', [c.type, c.city].filter(Boolean).join(' · ')));
      const u = safeCollegeUrl(c.url); if (u) { const a = el('a', 'explore-link', t('path_college_site')); a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.append(el('span', '', ' ↗')); row.append(a); }
      card.append(row);
    });
    box.append(card);
    if (upto.length < list.length) { const m = el('button', 'pathx-secondary', t('path_more')); m.type = 'button'; m.addEventListener('click', () => { C.shown += PAGE; renderColleges(); }); box.append(m); }
  }
  box.append(el('p', 'pathx-note', t('path_list_note', { source: C.coll.source || '—', date: C.coll.updated || '—' })));
}
function renderRail() { const old = C.host.querySelector('.pathx-rail'); if (old) old.replaceWith(railEl()); }
function renderAll() { renderRail(); renderMain(); renderColleges(); const s = C.host.querySelector('#pathx-start'); if (s && C.path[0]) s.value = C.path[0].id; }

export async function buildPath(host) {
  C.host = host;
  if (C.ready) { renderAll(); return; }
  host.replaceChildren(el('p', 'pathx-note', t('explore_loading')));
  let doc, courses, exams, states;
  try { [doc, courses, exams, states] = await Promise.all([loadCareers(), loadCourses().catch(() => null), loadExams().catch(() => null), loadStates().catch(() => null)]); } catch (e) { doc = null; }
  if (!validPathTree(doc)) { host.replaceChildren(el('p', 'pathx-note', t('path_load_failed'))); return; }
  try { C.links = await loadLinkStatus(); } catch (e) { C.links = null; }
  C.tree = doc.tree; C.idx = indexTree(doc.tree);
  C.exams = exams ? examMap(exams) : new Map(); C.hosts = exams ? exams.hosts : [];
  C.courseIds = new Set(courses && Array.isArray(courses.courses) ? courses.courses.map((c) => c.id) : []);
  C.states = states && Array.isArray(states.states) ? states.states : [];
  const shell = el('div', 'pathx-shell');
  const right = el('aside', 'pathx-colleges'); right.id = 'pathx-colleges';
  shell.append(railEl(), mainEl(), right);
  host.replaceChildren(shell);
  C.ready = true; renderAll();
}
export function pathApi() { return { goTo, reset }; }
