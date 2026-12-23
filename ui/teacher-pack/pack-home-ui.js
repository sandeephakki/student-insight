// Teacher Pack: Home (today's periods + my classes), the class page header (Attendance | Marks | Portion) and the desktop side panels.
// Same features on every screen size; only where they sit changes. No DOM access except through the strings it returns.
import { srT } from '../../core/render-i18n.js';
import { esc } from '../../core/dom-helpers.js';
import { sectionLabel, isClassTeacher } from '../../bal/teacher-pack/pack-model.js';
import { todayHtml } from './pack-today-ui.js';
import { todayStr } from '../../bal/teacher-pack/pack-attendance.js';
import { todayPlan } from '../../bal/teacher-pack/pack-timetable.js';

export const HOME_CSS = `
  .tp-home h2{margin:2px 0 0;font-size:22px}.tp-home .tp-sub{color:var(--c-text2,#6c6c71);font-size:13px;margin:2px 0 12px}
  .tp-home h3.tp-mc{margin:18px 2px 8px;font-size:16px}
  .tp-tiles{display:grid;grid-template-columns:1fr;gap:10px}
  .tp-tile{display:flex;flex-direction:column;gap:4px;text-align:left;width:100%;padding:13px 15px;border-radius:14px;border:1px solid var(--c-border,#d7ddda);background:var(--c-surface,#fff);color:inherit;font:inherit;cursor:pointer}
  .tp-tile:active{background:var(--c-surface2,rgba(128,128,128,.08))}
  .tp-tn{display:flex;align-items:center;gap:8px}.tp-tn b{font-size:17px}.tp-role{margin-inline-start:auto;font-style:normal;font-size:12px;font-weight:700;padding:3px 10px;border-radius:99px;background:rgba(128,128,128,.14);color:var(--c-text2,#5d6b65)}
  .tp-role.tp-ct{background:var(--c-primary-soft,#e3f1ec);color:var(--c-primary,#0f5c4b)}
  .tp-tile small{color:var(--c-text2,#6c6c71);font-size:12.5px}.tp-tl{font-size:12px;font-weight:700;color:var(--c-primary,#0f5c4b)}
  .tp-glow,.tp-now{border-color:var(--c-primary,#0f5c4b)!important;box-shadow:0 0 0 3px rgba(15,92,75,.18),0 0 16px rgba(15,92,75,.4);animation:tpGlow 2.4s ease-in-out infinite}
  @keyframes tpGlow{50%{box-shadow:0 0 0 3px rgba(15,92,75,.28),0 0 22px rgba(15,92,75,.55)}}
  @media (prefers-reduced-motion:reduce){.tp-glow,.tp-now{animation:none}}
  .tp-day .tp-now{border-radius:10px;padding-inline:8px;margin-inline:-8px}
  .tp-chead{display:flex;align-items:center;gap:8px;margin:4px 0 8px}.tp-chead h2{margin:0;font-size:20px}
  .tp-chead .tp-bk{border:0;background:none;font-size:26px;line-height:1;padding:2px 8px;min-height:40px;color:var(--c-primary,#0f5c4b);cursor:pointer}
  .tp-seg{display:flex;gap:3px;padding:3px;border-radius:12px;background:rgba(128,128,128,.16);margin:0 0 10px;max-width:460px}
  .tp-seg button{flex:1;min-height:40px;border:0;border-radius:9px;background:transparent;font:inherit;font-weight:700;font-size:14px;color:var(--c-text2,#5d6b65);cursor:pointer}
  .tp-seg button[aria-selected=true]{background:var(--c-surface,#fff);color:var(--c-primary,#0f5c4b);box-shadow:0 1px 3px rgba(0,0,0,.14)}
  .tp-rail{display:flex;flex-direction:column;gap:6px;padding:4px 2px}
  .tp-rc{display:flex;flex-direction:column;text-align:left;width:100%;padding:9px 11px;border-radius:10px;border:0;background:transparent;font:inherit;color:inherit;cursor:pointer}
  .tp-rc b{font-size:14.5px}.tp-rc small{font-size:12px;color:var(--c-text2,#5d6b65)}
  .tp-rc.tp-on{background:var(--c-surface,#fff);box-shadow:0 0 0 1px var(--c-border,#d7ddda)}
  .tp-rs{display:flex;flex-direction:column;margin:0 0 6px 14px;padding-inline-start:8px;border-inline-start:2px solid var(--c-border,#d7ddda)}
  .tp-rs button{text-align:left;padding:7px 10px;border:0;background:transparent;border-radius:8px;font:inherit;font-weight:600;font-size:13.5px;color:var(--c-text2,#5d6b65);cursor:pointer}
  .tp-rs button.tp-on{background:var(--c-surface,#fff);color:var(--c-primary,#0f5c4b);box-shadow:0 0 0 1px var(--c-border,#d7ddda)}
  @media (min-width:700px){.tp-tiles{grid-template-columns:repeat(auto-fill,minmax(250px,1fr))}.tp-home .tp-wide{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:22px;align-items:start}.tp-home .tp-wide h3.tp-mc{margin-top:0}}
  @media (min-width:1100px){body.tp-open .tp-home .tp-wide{display:block}body.tp-open .tp-home .tp-wide .tp-daycol{display:none}}`;

const niceDate = () => new Intl.DateTimeFormat(document.documentElement.lang || 'en', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
const roleOf = sec => isClassTeacher(sec) ? ['tp_role_class', true] : ['tp_role_subject', false];

function tile(tp, sec, i, glow) {
  const [rk, ct] = roleOf(sec), subs = (sec.subjects || []).filter(s => (sec.subject_ids || []).includes(s.id)).map(s => s.name).join(', ');
  return `<button type="button" class="tp-tile${glow ? ' tp-glow' : ''}" data-tp="cls-open" data-i="${i}"><span class="tp-tn"><b>${esc(sectionLabel(sec))}</b><em class="tp-role${ct ? ' tp-ct' : ''}">${esc(srT(rk))}</em></span><small>${esc(srT('tp_students', { n: sec.students.length }))}${subs ? ' · ' + esc(subs) : ''}</small><span class="tp-tl">${esc(srT('tpn_tile_links'))}</span></button>`;
}

/** Home: today's periods, then my classes. The period that is on now glows; with no timetable the first class glows instead. */
export function homeHtml(tp) {
  const p = tp.state.payload, day = todayHtml(tp), hasDay = !!todayPlan(p, todayStr());
  const tiles = p.sections.map((s, i) => tile(tp, s, i, !hasDay && i === 0)).join('');
  return `<div class="tp-home"><h2>${esc(srT('tpn_home_title'))}</h2><div class="tp-sub">${esc(niceDate())}</div>
    <div class="tp-wide">${day ? `<div class="tp-daycol">${day}</div>` : ''}<div><h3 class="tp-mc">${esc(srT('tpn_my_classes'))}</h3><div class="tp-tiles">${tiles}</div></div></div></div>`;
}

/** Top of a class page: back to Home, the class and role, and the three work areas. */
export function classHeadHtml(tp, sec) {
  const [rk, ct] = roleOf(sec), v = tp.view;
  const seg = [['today', 'tpn_seg_att'], ['tests', 'tpn_seg_marks'], ['portion', 'tpn_seg_portion']].map(([k, t]) => `<button type="button" role="tab" data-tp="seg" data-v="${k}" aria-selected="${v === k}">${esc(srT(t))}</button>`).join('');
  return `<div class="tp-chead"><button type="button" class="tp-bk" data-tp="home-go" aria-label="${esc(srT('tpn_back_home'))}">‹</button><h2>${esc(sectionLabel(sec))}</h2><em class="tp-role${ct ? ' tp-ct' : ''}">${esc(srT(rk))}</em></div><div class="tp-seg" role="tablist">${seg}</div>`;
}

/** Desktop left panel: my classes, with the open class's areas under it. */
export function railLeft(tp) {
  const p = tp.state.payload;
  const rows = p.sections.map((s, i) => {
    const open = tp.inClass && tp.sec === i, [rk] = roleOf(s);
    const sub = open ? `<div class="tp-rs">${[['today', 'tpn_seg_att'], ['tests', 'tpn_seg_marks'], ['portion', 'tpn_seg_portion']].map(([k, t]) => `<button type="button" data-tp="seg" data-v="${k}" class="${tp.view === k ? 'tp-on' : ''}">${esc(srT(t))}</button>`).join('')}<button type="button" data-tp="cls-analysis" data-i="${i}">${esc(srT('tp_tab_analysis'))}</button></div>` : '';
    return `<button type="button" class="tp-rc${open ? ' tp-on' : ''}" data-tp="cls-open" data-i="${i}"><b>${esc(sectionLabel(s))}</b><small>${esc(srT(rk))}</small></button>${sub}`;
  }).join('');
  return `<div class="tp-rail">${rows}</div>`;
}
/** Desktop right panel: today's periods. */

export const RAIL_CSS = `
  .tp-rail .tp-dr{grid-template-columns:44px minmax(0,1fr);padding:8px 0}.tp-rail .tp-dr .tp-dc{grid-column:2;justify-self:start}
  .tp-rail .tp-dl small{overflow-wrap:anywhere}.tp-rail .tp-brk{padding-left:54px}`;
export const railRight = tp => { const d = todayHtml(tp); return d ? `<div class="tp-rail">${d}</div>` : ''; };
