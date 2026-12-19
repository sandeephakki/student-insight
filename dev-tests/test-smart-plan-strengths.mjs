// Smart Planner strengths-first: paid prompts carry the app's strengths facts and the rule; the free prompt is untouched.
import assert from 'node:assert/strict';
import { computeEligibility } from '../bal/smart-plan/eligibility.js';
import { buildPrompt } from '../bal/smart-plan/prompt-builder.js';
import { profileXml, STRENGTHS_RULE } from '../bal/smart-plan/strengths-first.js';
import { strengthsFloor } from '../bal/common/strengths-floor.js';
import fx from './fixtures/sample01.json' with { type: 'json' };

let n = 0; const ok = (name, c) => { assert.ok(c, name); n++; };
const T = fx.setup.tests.map(t => t.name);
const { eligible } = computeEligibility(fx.students, T);
const pick = eligible.filter(e => ['C7A001', 'C7A007', 'C7A026'].includes(e.id));
const rowsFor = st => fx.setup.subjects.map(s => {
  const series = [];
  fx.setup.tests.forEach(t => { const v = ((st.testData || {})[t.name] || {}).marks?.[s]; if (v === null || v === undefined || v === '' || isNaN(v)) return; series.push(Math.min(100, Number(v) / ((t.maxMarks && t.maxMarks[s]) || 100) * 100)); });
  return { subject: s, series, classAvg: null };
});
const strengths = new Map(fx.students.map(st => [st.id, strengthsFloor(rowsFor(st), 35)]));

const tok = 'T0K3N';
const free = buildPrompt(pick, fx.students, fx.setup, { token: tok });
const freeAgain = buildPrompt(pick, fx.students, fx.setup, { token: tok, strengths: null });
ok('free prompt has no strengths text', !free.xmlString.includes('STRENGTHS FIRST') && !free.xmlString.includes('<profile'));
ok('no strengths flag is byte for byte the same prompt', free.xmlString === freeAgain.xmlString);

const paid = buildPrompt(pick, fx.students, fx.setup, { token: tok, strengths });
ok('paid prompt has the rule once', paid.xmlString.split('STRENGTHS FIRST').length === 2);
ok('paid prompt has profile lines for students with enough marks', (paid.xmlString.match(/<profile /g) || []).length >= 1);
ok('profile goes inside the student tag', /<student id="[^"]+">(<trend [^\n]*?\/>)?<profile /.test(paid.xmlString));
ok('output format and labels are unchanged', ['Summary:', 'SubjectNotes:', 'FocusAreas:', 'NextSteps:', 'ParentNote:'].every(l => paid.xmlString.includes(l)));
ok('paid differs from free only by the new parts', paid.xmlString.replace(STRENGTHS_RULE + '\n', '').replace(/<profile [^>]*\/>/g, '') === free.xmlString);
const lc = paid.xmlString.toLowerCase();
for (const nm of fx.students.map(s => s.name).concat([fx.setup.instName])) ok('no name leak: ' + nm, !lc.includes(nm.toLowerCase()));

ok('not enough data gives no profile', profileXml({ enough: false, shine: [], rise: [], steady: [] }) === '' && profileXml(null) === '');
const sf = { enough: true, shine: [{ subject: 'Maths' }], rise: [], steady: [{ subject: 'Hindi "x"' }] };
ok('profile lists only the groups that have subjects, escaped', profileXml(sf, null, s => String(s).replace(/"/g, '&quot;')) === '<profile shine="Maths" steady="Hindi &quot;x&quot;"/>');
ok('the rule forbids guessing', /do not guess/.test(STRENGTHS_RULE) && /Never invent/.test(STRENGTHS_RULE));
console.log(`ALL PASS (${n})`);
