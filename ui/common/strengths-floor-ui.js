// ui/common/strengths-floor-ui.js — the "Strengths and floor" card inside One Student. Paid only:
// shown in the PWA only while a Teacher Pack is open, never for a free Excel upload. (Pro has its own copy with paidMode() = true.)
import { APP } from '../../core/app-state.js';
import { esc } from '../../core/dom-helpers.js';
import { srT } from '../../core/render-i18n.js';
import { strengthsFloor, MIN_SUBJECTS, MIN_TESTS } from '../../bal/common/strengths-floor.js';

export const paidMode = () => typeof document !== 'undefined' && document.body.classList.contains('tp-open');

export function rowsFor(st) {
  const { subjects = [], tests = [] } = APP.setup || {};
  const weak = (APP.classStats && APP.classStats.subjectWeakness) || [];
  return subjects.map(s => {
    const series = [];
    tests.forEach(t => {
      const m = ((st.testData || {})[t.name] || {}).marks;
      const v = m ? m[s] : undefined;
      if (v === null || v === undefined || v === '' || isNaN(v)) return;
      const mx = (t.maxMarks && t.maxMarks[s]) || 100;
      series.push(Math.min(100, (Number(v) / mx) * 100));
    });
    const c = weak.find(w => w.subject === s);
    return { subject: s, series, classAvg: c ? Number(c.avgClass) : null };
  });
}

const NOTE = { shine: 'sf_note_shine', shine_falling: 'sf_note_shine_falling', rise_up: 'sf_note_rise_up', rise_above: 'sf_note_rise_above', steady: 'sf_note_steady', steady_falling: 'sf_note_steady_falling' };

function groupHtml(titleKey, items, floor, tone) {
  if (!items.length) return '';
  const lines = items.map(i => `<div style="padding:8px 0;border-top:1px solid var(--c-border,#e3e8e5)"><b>${esc(i.subject)}</b> <span style="color:var(--c-text3)">${i.avg}%${i.classAvg !== null ? ' · ' + esc(srT('sf_class_avg', { n: i.classAvg })) : ''}</span>
      <div style="font-size:13px;color:var(--c-text2,inherit)">${esc(srT(NOTE[i.kind], { subject: i.subject, avg: i.avg, cls: i.classAvg === null ? '' : i.classAvg, floor, change: Math.abs(i.trend) }))}</div></div>`).join('');
  return `<div style="margin-top:10px"><div style="font-weight:700;color:${tone}">${esc(srT(titleKey))}</div>${lines}</div>`;
}

export function buildStrengthsFloorHtml(st) {
  if (!paidMode() || !st || (APP.setup && APP.setup.mode === 'individual')) return '';
  const floor = Number((APP.setup || {}).passThreshold) || 35;
  const r = strengthsFloor(rowsFor(st), floor);
  const first = esc(String(st.name || '').split(' ')[0]);
  let body;
  if (!r.enough) body = `<p style="margin:6px 0 0;color:var(--c-text3)">${esc(srT('sf_not_enough', { subjects: MIN_SUBJECTS, tests: MIN_TESTS }))}</p>`;
  else if (!r.shine.length && !r.rise.length && !r.steady.length) body = `<p style="margin:6px 0 0;color:var(--c-text3)">${esc(srT('sf_none', { name: first }))}</p>`;
  else body = `<p style="margin:6px 0 0">${esc(srT('sf_intro', { name: first, floor }))}</p>${groupHtml('sf_group_shine', r.shine, floor, 'var(--c-success-text,#0d6b34)')}${groupHtml('sf_group_rise', r.rise, floor, 'var(--c-info-text,#1a5fb4)')}${groupHtml('sf_group_steady', r.steady, floor, 'var(--c-warn-text,#8a5700)')}`;
  return `<div class="card" style="padding:12px;margin-bottom:14px" id="strengths-floor"><div class="card-title">${esc(srT('sf_title'))}</div>${body}</div>`;
}

// Class-wide view (replaces Who Needs Help for paid users): every student that has enough marks, in rank order,
// each with only the groups that apply to her/him. Students without enough marks are counted, not listed.
export function strengthsFloorClassData() {
  const floor = Number((APP.setup || {}).passThreshold) || 35;
  const shown = []; let hidden = 0;
  const sts = (APP.students || []).slice().sort((a, b) => ((a.analysis || {}).rank || 9999) - ((b.analysis || {}).rank || 9999));
  sts.forEach(st => {
    const r = strengthsFloor(rowsFor(st), floor);
    if (r.enough && (r.shine.length || r.rise.length || r.steady.length)) shown.push({ st, r }); else hidden++;
  });
  return { shown, hidden, floor };
}

export function buildStrengthsFloorClassHtml() {
  const { shown, hidden, floor } = strengthsFloorClassData();
  const tones = { shine: 'var(--c-success-text,#0d6b34)', rise: 'var(--c-primary)', steady: 'var(--c-warn-text,#8a5a00)' };
  const keys = { shine: 'sf_group_shine', rise: 'sf_group_rise', steady: 'sf_group_steady' };
  const cards = shown.map(({ st, r }) => {
    const first = String(st.name || '').split(' ')[0];
    const groups = ['shine', 'rise', 'steady'].filter(k => r[k].length).map(k => {
      const lines = r[k].map(i => `<div style="font-size:13px;margin-top:3px"><b>${esc(i.subject)}</b> <span style="color:var(--c-text3)">${i.avg}%</span> — ${esc(srT(NOTE[i.kind], { subject: i.subject, avg: i.avg, cls: i.classAvg === null ? '' : i.classAvg, floor, change: Math.abs(i.trend) }))}</div>`).join('');
      return `<div style="margin-top:8px"><div style="font-weight:700;color:${tones[k]}">${esc(srT(keys[k]))}</div>${lines}</div>`;
    }).join('');
    return `<div class="card" style="padding:12px;margin-bottom:10px"><div style="font-weight:700">${esc(st.name)} <span style="color:var(--c-text3);font-weight:500">#${esc(String((st.analysis || {}).rank || '-'))} · ${esc(first)}</span></div>${groups}</div>`;
  }).join('');
  const body = shown.length ? cards : `<div class="bucket-empty">${esc(srT('sf_class_empty'))}</div>`;
  const note = hidden && shown.length ? `<p style="color:var(--c-text3);font-size:13px">${esc(srT('sf_class_hidden', { n: hidden }))}</p>` : '';
  return `<div class="bucket-answer-title">${esc(srT('bucket_sf_label'))}</div><p style="color:var(--c-text2)">${esc(srT('sf_class_intro'))}</p>${body}${note}`;
}

/** Paid only: Map(student id -> strengthsFloor result) for the Smart Planner prompt. null in the free app. */
export function strengthsMap(students) {
  if (!paidMode()) return null;
  const floor = Number((APP.setup || {}).passThreshold) || 35;
  return new Map((students || []).map(st => [st.id, strengthsFloor(rowsFor(st), floor)]));
}
