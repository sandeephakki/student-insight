// Parent report: what each subject covered in a period, the homework given, and what comes next. Pure model + A4 portrait drawing.
// Text is the hero: dark text on white, a light grey table header and thin rules, nothing that needs colour or a lot of ink.
import { sanitizePdfDoc } from '../export/export-pdf.js';
import { wrapText } from '../smart-plan/study-plan-pdf.js';

export const NEXT_COUNT = 2;
const W = 210, H = 297, M = 14, CW = W - 2 * M, BOTTOM = H - 18;

/**
 * @param subjects  [{id, name}] in the order they should print
 * @param chapters  [{id, sub, no, name}] in syllabus order
 * @param taught    [{c, d, h, u}] chapter id, taught date, homework, due date (only entries with a date count)
 * @param from,to   ISO dates, both included
 */
export function reportModel({ inst = {}, yearLabel = '', className, student, from, to, subjects, chapters, taught, attendance = null, teacherName = '', fmt = x => x, labels }) {
  const dateOf = new Map(taught.filter(t => t.d).map(t => [t.c, t]));
  const rows = subjects.map(s => {
    const chs = chapters.filter(c => c.sub === s.id), t = c => dateOf.get(c.id);
    const done = chs.filter(c => t(c) && t(c).d >= from && t(c).d <= to).sort((a, b) => t(a).d.localeCompare(t(b).d));
    const hw = chs.filter(c => t(c) && t(c).h && t(c).d <= to && (t(c).u ? t(c).u >= from : t(c).d >= from)).sort((a, b) => (t(a).u || t(a).d).localeCompare(t(b).u || t(b).d));
    const next = chs.filter(c => !t(c) || t(c).d > to).slice(0, NEXT_COUNT);
    const sofar = chs.filter(c => t(c) && t(c).d <= to).length;
    return { subject: s.name, done: done.map(c => `${c.no}. ${c.name} (${fmt(t(c).d)})`), hw: hw.map(c => `${c.no}. ${t(c).h}${t(c).u ? ` (${labels.due} ${fmt(t(c).u)})` : ''}`), next: next.map(c => `${c.no}. ${c.name}`), sofar, total: chs.length };
  }).filter(r => r.total > 0);
  const att = attendance && attendance.total ? { text: labels.att_line.replace('{p}', attendance.present).replace('{n}', attendance.total).replace('{pct}', Math.round(100 * attendance.present / attendance.total)) } : null;
  return { instName: String(inst.name || '').trim(), yearLabel, title: labels.title, period: `${fmt(from)} - ${fmt(to)}`, className, student, rows, att, teacherName, labels };
}

function drawOne(doc, m, newPage) {
  const L = m.labels;
  const font = (style, size, color) => { doc.setFont('helvetica', style); doc.setFontSize(size); doc.setTextColor(...(color || [20, 20, 20])); };
  if (newPage) doc.addPage();
  let y = M;
  if (m.instName) { font('bold', 15); doc.text(m.instName, W / 2, y + 5, { align: 'center' }); y += 8; }
  font('bold', 12); doc.text(`${m.title}${m.yearLabel ? ' · ' + m.yearLabel : ''}`, W / 2, y + 5, { align: 'center' }); y += 7;
  font('normal', 10, [70, 70, 70]); doc.text(`${L.period}: ${m.period}`, W / 2, y + 4, { align: 'center' }); y += 9;
  doc.setDrawColor(60, 60, 60); doc.setLineWidth(0.3); doc.rect(M, y, CW, m.att ? 17 : 11);
  font('bold', 11); doc.text(`${L.student}: ${m.student.name}`, M + 3, y + 5.5); font('normal', 10, [70, 70, 70]); doc.text(`${L.cls}: ${m.className}${m.student.id ? '   ·   ' + L.id + ': ' + m.student.id : ''}`, M + 3, y + 10.2);
  if (m.att) { font('normal', 10); doc.text(`${L.att}: ${m.att.text}`, M + 3, y + 15); }
  y += (m.att ? 17 : 11) + 6;
  const cols = [[L.subject, 26], [L.taught, 62], [L.hw, 52], [L.next, CW - 140]], xs = cols.reduce((a, c) => (a.push(a[a.length - 1] + c[1]), a), [M]);
  const head = () => {
    doc.setFillColor(235, 235, 235); doc.rect(M, y, CW, 7, 'F'); font('bold', 9);
    cols.forEach(([t], i) => doc.text(t, xs[i] + 1.5, y + 4.8)); y += 7;
  };
  head();
  for (const r of m.rows) {
    const cell = (lines, w) => lines.length ? lines.flatMap(t => wrapText(doc, t, w - 3)) : [L.dash];
    const subj = wrapText(doc, r.subject, cols[0][1] - 3), a = cell(r.done, cols[1][1]), b = cell(r.hw, cols[2][1]), c = cell(r.next, cols[3][1]);
    const sofar = `${L.sofar.replace('{a}', r.sofar).replace('{b}', r.total)}`, sofarLines = wrapText(doc, sofar, cols[0][1] - 3);
    const n = Math.max(subj.length + sofarLines.length, a.length, b.length, c.length), rh = 3 + n * 4.1;
    if (y + rh > BOTTOM) { doc.addPage(); y = M; head(); }
    doc.setDrawColor(150, 150, 150); doc.setLineWidth(0.15); doc.line(M, y + rh, W - M, y + rh);
    font('bold', 9.5); subj.forEach((t, i) => doc.text(t, xs[0] + 1.5, y + 4.6 + i * 4.1));
    font('normal', 8, [90, 90, 90]); sofarLines.forEach((t, i) => doc.text(t, xs[0] + 1.5, y + 4.6 + (subj.length + i) * 4.1));
    [[a, 1], [b, 2], [c, 3]].forEach(([lines, ci]) => { font('normal', 9.5, lines[0] === L.dash ? [120, 120, 120] : [20, 20, 20]); lines.forEach((t, i) => doc.text(t, xs[ci] + 1.5, y + 4.6 + i * 4.1)); });
    y += rh;
  }
  if (!m.rows.length) { font('italic', 10, [90, 90, 90]); doc.text(L.empty, M, y + 8); }
}

/** One page per student (a student whose table overflows gets a second page). */
export function drawParentReportPDF(rawDoc, models) {
  const doc = sanitizePdfDoc(rawDoc);
  models.forEach((m, i) => drawOne(doc, m, i > 0));
  const pages = doc.internal.getNumberOfPages(), L = models[0]?.labels || {};
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(110, 110, 110);
    if (models[0]?.teacherName) doc.text(L.prepared.replace('{t}', models[0].teacherName), M, H - 8);
    doc.text(`${L.page} ${p} ${L.of} ${pages}`, W - M, H - 8, { align: 'right' });
  }
  return doc;
}
export function buildParentReportBlob(jsPDF, models) { const doc = new jsPDF('p', 'mm', 'a4'); drawParentReportPDF(doc, models); return doc.output('blob'); }
