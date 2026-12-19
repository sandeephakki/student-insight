// Smart Planner, strengths-first (paid only: Pack teachers and Pro). Pure functions, no DOM.
// The app works out each student's strengths and floor from the marks (bal/common/strengths-floor.js) and hands the AI
// the result as FACT, the same way it hands over the trend. The free prompt never gets any of this.

/** One short fact line for a student, or '' when there is not enough data (never guess). */
export function profileXml(sf, scrub, xe) {
  if (!sf || !sf.enough) return '';
  const sc = scrub || (s => s), esc = xe || (s => s);
  const names = a => a.map(i => esc(sc(i.subject))).join(', ');
  const parts = [['shine', sf.shine], ['rise', sf.rise], ['steady', sf.steady]].filter(([, a]) => a.length).map(([k, a]) => `${k}="${names(a)}"`);
  return parts.length ? `<profile ${parts.join(' ')}/>` : '';
}

export const STRENGTHS_RULE = `STRENGTHS FIRST: some students carry a <profile> line, computed by the app from the marks, so treat it as FACT. shine = subjects where the student is clearly strong; rise = subjects that are growing or above the class; steady = subjects near the pass line that only need to stay safely above it. Build the plan on strengths: the Summary says first where the student is strongest, at least one FocusAreas line is about extending a shine or rise subject (name a chapter where the rules allow), and NextSteps keep the steady subjects manageable with small steps, not a long list of fixes. A student with no <profile> line has too little data: do not guess strengths for them and write as usual. Never invent a strength that the marks do not show.`;
