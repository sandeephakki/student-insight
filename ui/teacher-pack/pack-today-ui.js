// Teacher Pack > Today: "My day", the teacher's own timetable for today as a list of periods. Tapping a lesson opens that period's attendance.
import { esc } from '../../core/dom-helpers.js';
import { srT } from '../../core/render-i18n.js';
import { todayStr } from '../../bal/teacher-pack/pack-attendance.js';
import { getHeader, periodSummary } from '../../bal/teacher-pack/pack-attendance.js';
import { todayPlan, sectionIndexFor } from '../../bal/teacher-pack/pack-timetable.js';

export const TODAY_CSS = `
  .tp-day h3{margin:0 0 8px}.tp-day .tp-hint{padding:4px 0}
  .tp-dr{display:grid;grid-template-columns:52px minmax(0,1fr) auto;gap:2px 10px;align-items:center;width:100%;text-align:left;border:0;border-bottom:1px solid var(--c-border,#eee);background:transparent;color:inherit;padding:10px 0;font:inherit}
  button.tp-dr{cursor:pointer}button.tp-dr:active{background:var(--c-surface2,rgba(128,128,128,.08))}
  .tp-dt{font-size:12px;color:var(--c-text2,#6c6c71);line-height:1.25}.tp-dl{display:flex;flex-direction:column;min-width:0}.tp-dl b{font-weight:600}.tp-dl small{color:var(--c-text2,#6c6c71);font-size:12px}
  .tp-dc{font-size:12px;font-weight:600;white-space:nowrap;color:var(--c-primary,#0f5c4b)}.tp-dc.tp-dn{color:var(--c-text2,#6c6c71);font-weight:500}
  .tp-brk{font-size:12px;color:var(--c-text3,#8a8a8f);padding:6px 0 6px 62px;border-bottom:1px solid var(--c-border,#eee)}`;

const niceDate = iso => new Intl.DateTimeFormat(document.documentElement.lang || 'en', { weekday: 'long', day: 'numeric', month: 'short' }).format(new Date(iso + 'T00:00:00'));

export function todayHtml(tp) {
  const st = tp.state, d = todayStr(), plan = todayPlan(st.payload, d), nowT = new Date().toTimeString().slice(0, 5); let glowed = false;
  if (!plan) return '';
  const head = `<h3>${esc(srT('tp_day_title'))} · ${esc(niceDate(d))}</h3>`;
  const note = plan.status === 'holiday' ? srT('tp_day_holiday', { n: plan.name }) : plan.status === 'weekly_off' ? srT('tp_day_off') : plan.status === 'noschool' ? srT('tp_day_noschool') : plan.status === 'half' ? srT('tp_day_half') : '';
  if (!plan.rows.length) return `<div class="card tp-day">${head}<div class="tp-hint">${esc(note)}</div></div>`;
  const rows = plan.rows.map(r => {
    if (r.kind === 'break') return `<div class="tp-brk">${esc(r.start)}–${esc(r.end)} · ${esc(srT('tp_day_break'))}</div>`;
    const time = `<span class="tp-dt">${esc(r.start)}<br>${esc(r.end)}</span>`;
    if (!r.lessons.length) return `<div class="tp-dr">${time}<span class="tp-dl"><b>${esc(srT('per_period_n', { n: r.period }))}</b><small>${esc(srT('tp_day_free'))}</small></span><span></span></div>`;
    return r.lessons.map(l => {
      const j = sectionIndexFor(st.payload, l), cls = `${l.class}${l.section ? ' ' + l.section : ''}`;
      const extra = l.cover_for ? ` · ${esc(srT('tp_day_cover_for', { n: l.cover_for }))}` : '';
      const label = `<span class="tp-dl"><b>${esc(l.subject)}${l.group ? ` · ${esc(l.group)}` : ''}</b><small>${esc(srT('per_period_n', { n: r.period }))} · ${esc(cls)}${extra}</small></span>`;
      if (l.covered_by) return `<div class="tp-dr">${time}${label}<span class="tp-dc tp-dn">${esc(srT('tp_day_covered_by', { n: l.covered_by }))}</span></div>`;
      if (j < 0) return `<div class="tp-dr">${time}${label}<span></span></div>`;
      const h = getHeader(st, j, d, r.period), mine = h && h.sub === l.subject_id, s = mine ? periodSummary(st, j, d, r.period) : null;
      const chip = !mine ? `<span class="tp-dc">${esc(srT('tp_day_take'))}</span>` : s.unmarked === 0 ? `<span class="tp-dc">✓ ${esc(srT('tp_day_done', { p: s.P, a: s.A }))}</span>` : `<span class="tp-dc tp-dn">${esc(srT('tp_day_left', { n: s.unmarked }))}</span>`;
      const glow = !glowed && r.end > nowT && !(mine && s.unmarked === 0); if (glow) glowed = true;
      return `<button type="button" class="tp-dr${glow ? ' tp-now' : ''}" data-tp="att-go" data-i="${j}" data-p="${r.period}" data-sub="${l.subject_id}">${time}${label}${chip}</button>`;
    }).join('');
  }).join('');
  return `<div class="card tp-day">${head}${note ? `<div class="tp-hint">${esc(note)}</div>` : ''}${rows}</div>`;
}
