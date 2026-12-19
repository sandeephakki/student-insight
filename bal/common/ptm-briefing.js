// PTM briefing: one A4 page per student for the class teacher to read before a parent meeting. Marks by test, strong subjects, subjects that need
// attention, attendance, chapters taught, the class teacher's own test remarks, and notes from earlier meetings. Facts only: nothing is
// scored from notes. Dark text on white, thin rules, a light grey table header, so it prints cleanly in black and white.
import { sanitizePdfDoc } from '../export/export-pdf.js';
import { wrapText } from '../smart-plan/study-plan-pdf.js';

export const STRONG_AT = 75, ATTENTION_BELOW = 50, MAX_TEST_COLS = 5, MAX_REMARKS = 3;
const W = 210, H = 297, M = 14, CW = W - 2 * M, BOTTOM = H - 18;
const pct = (v, max) => (max > 0 ? Math.round((1000 * v) / max) / 10 : null);

/**
 * @param tests    [{id, name, date, max: {subjectId: max}}] in test order
 * @param cells    [{t, s, sub, st, v}]   st 'P' present with marks, 'AB' absent, 'NA' not applicable, '' empty
 * @param extras   [{t, s, absent, remark}]
 * @param chapters [{id, sub}]   @param taught [{c, d}]
 * @param notes    [{d, who, topics[], text, follow}]  earlier meetings for this student, oldest first
 */
export function briefingModel({ inst = {}, yearLabel = '', className, student, subjects, tests, cells, extras = [], attendance = null, chapters = [], taught = [], notes = [], teacherName = '', fmt, labels }) {
  const mine = cells.filter(c => c.s === student.id);
  const shown = tests.filter(t => mine.some(c => c.t === t.id && c.st === 'P' && c.v !== null && c.v !== undefined)).slice(-MAX_TEST_COLS);
  const cellOf = (t, sub) => mine.find(c => c.t === t.id && c.sub === sub);
  const rows = subjects.map(s => {
    const vals = shown.map(t => {
      const c = cellOf(t, s.id), max = t.max && t.max[String(s.id)];
      if (!c) return { txt: '-' };
      if (c.st === 'AB') return { txt: 'AB' };
      if (c.st === 'NA') return { txt: '-' };
      if (c.st !== 'P' || c.v === null || c.v === undefined || !max) return { txt: '-' };
      return { txt: `${pct(c.v, max)}%`, p: pct(c.v, max) };
    });
    const ps = vals.filter(v => v.p !== undefined).map(v => v.p), avg = ps.length ? Math.round(10 * ps.reduce((a, b) => a + b, 0) / ps.length) / 10 : null;
    const trend = ps.length >= 2 ? (ps[ps.length - 1] > ps[ps.length - 2] ? 'up' : ps[ps.length - 1] < ps[ps.length - 2] ? 'down' : 'same') : '';
    const chs = chapters.filter(c => c.sub === s.id), done = chs.filter(c => taught.some(t => t.c === c.id && t.d)).length;
    return { subject: s.name, vals, avg, trend, chTotal: chs.length, chDone: done };
  });
  const overall = shown.map(t => {
    let a = 0, b = 0; subjects.forEach(s => { const c = cellOf(t, s.id), max = t.max && t.max[String(s.id)]; if (c && c.st === 'P' && c.v !== null && c.v !== undefined && max) { a += c.v; b += max; } });
    return { name: t.name, p: b ? pct(a, b) : null };
  });
  const graded = rows.filter(r => r.avg !== null);
  const strong = graded.filter(r => r.avg >= STRONG_AT).sort((x, y) => y.avg - x.avg).slice(0, 3).map(r => r.subject);
  const attention = graded.filter(r => r.avg < ATTENTION_BELOW).sort((x, y) => x.avg - y.avg).slice(0, 3).map(r => r.subject);
  const testName = id => (tests.find(t => t.id === id) || {}).name || '';
  const remarks = extras.filter(e => e.s === student.id && String(e.remark || '').trim()).slice(-MAX_REMARKS).map(e => ({ test: testName(e.t), text: String(e.remark).trim() }));
  const att = attendance && attendance.total ? { text: labels.att_line.replace('{p}', attendance.present).replace('{n}', attendance.total).replace('{pct}', Math.round(100 * attendance.present / attendance.total)), pct: Math.round(100 * attendance.present / attendance.total) } : null;
  return { instName: String(inst.name || '').trim(), yearLabel, className, student, testNames: shown.map(t => t.name), rows, overall, strong, attention, att, remarks, notes: notes.map(n => ({ ...n, dateText: fmt ? fmt(n.d) : n.d, follow_text: n.follow && fmt ? fmt(n.follow) : n.follow })), teacherName, labels };
}

function drawOne(doc, m, newPage) {
  const L = m.labels;
  const font = (style, size, color) => { doc.setFont('helvetica', style); doc.setFontSize(size); doc.setTextColor(...(color || [20, 20, 20])); };
  const rule = (yy, w) => { doc.setDrawColor(150, 150, 150); doc.setLineWidth(w || 0.15); doc.line(M, yy, W - M, yy); };
  let y = M;
  const head = t => { if (y + 14 > BOTTOM) { doc.addPage(); y = M; } font('bold', 11); doc.text(t, M, y + 4); doc.setDrawColor(60, 60, 60); doc.setLineWidth(0.4); doc.line(M, y + 5.6, W - M, y + 5.6); y += 9; };
  const para = (t, size = 9.5, color) => { font('normal', size, color); wrapText(doc, t, CW).forEach(line => { if (y + 5 > BOTTOM) { doc.addPage(); y = M; font('normal', size, color); } doc.text(line, M, y + 4); y += 4.6; }); };
  if (newPage) doc.addPage();
  if (m.instName) { font('bold', 15); doc.text(m.instName, W / 2, y + 5, { align: 'center' }); y += 8; }
  font('bold', 12); doc.text(`${L.title}${m.yearLabel ? ' · ' + m.yearLabel : ''}`, W / 2, y + 5, { align: 'center' }); y += 9;
  doc.setDrawColor(60, 60, 60); doc.setLineWidth(0.3); doc.rect(M, y, CW, 11);
  font('bold', 11); doc.text(`${L.student}: ${m.student.name}`, M + 3, y + 5.5); font('normal', 10, [70, 70, 70]); doc.text(`${L.cls}: ${m.className}${m.student.id ? '   ·   ' + L.id + ': ' + m.student.id : ''}`, M + 3, y + 10); y += 16;

  head(L.marks);
  if (!m.testNames.length) { para(L.no_marks, 9.5, [90, 90, 90]); y += 2; } else {
    const nT = m.testNames.length, tw = Math.min(22, (CW - 50 - 20) / nT), cols = [[L.subject, 50], ...m.testNames.map(n => [n, tw]), [L.avg, 20]];
    const xs = cols.reduce((a, c) => (a.push(a[a.length - 1] + c[1]), a), [M]);
    doc.setFillColor(235, 235, 235); doc.rect(M, y, CW, 7, 'F'); font('bold', 8.5);
    cols.forEach(([t, w], i) => { const s = wrapText(doc, t, w - 2)[0] || ''; doc.text(s, xs[i] + 1.5, y + 4.8); }); y += 7;
    for (const r of m.rows) {
      if (y + 6.5 > BOTTOM) { doc.addPage(); y = M; }
      rule(y + 6.5); font('bold', 9.5); doc.text(wrapText(doc, r.subject, 47)[0] || '', M + 1.5, y + 4.6);
      font('normal', 9.5); r.vals.forEach((v, i) => doc.text(v.txt, xs[i + 1] + 1.5, y + 4.6));
      const arrow = r.trend === 'up' ? ' +' : r.trend === 'down' ? ' -' : '';
      font('bold', 9.5); doc.text(r.avg === null ? '-' : `${r.avg}%${arrow}`, xs[nT + 1] + 1.5, y + 4.6); y += 6.5;
    }
    font('bold', 9.5); doc.text(L.overall, M + 1.5, y + 4.8); m.overall.forEach((o, i) => doc.text(o.p === null ? '-' : `${o.p}%`, xs[i + 1] + 1.5, y + 4.8)); y += 9;
    para(L.legend, 7.5, [110, 110, 110]); y += 2;
  }
  head(L.summary);
  para(`${L.strong}: ${m.strong.length ? m.strong.join(', ') : L.dash}`); para(`${L.attention}: ${m.attention.length ? m.attention.join(', ') : L.dash}`);
  para(`${L.att}: ${m.att ? m.att.text : L.dash}`); y += 2;
  const part = m.rows.filter(r => r.chTotal).map(r => `${r.subject} ${r.chDone}/${r.chTotal}`).join('  ·  ');
  if (part) { head(L.portion); para(part); y += 2; }
  if (m.remarks.length) { head(L.remarks); m.remarks.forEach(r => para(`${r.test ? r.test + ': ' : ''}${r.text}`)); y += 2; }
  if (m.notes.length) { head(L.past); m.notes.forEach(n => { para(`${n.dateText}${n.who ? ' · ' + n.who : ''}${n.topics && n.topics.length ? ' · ' + n.topics.join(', ') : ''}`, 9, [70, 70, 70]); if (n.text) para(n.text); if (n.follow) para(`${L.follow}: ${n.follow_text || n.follow}`, 9, [70, 70, 70]); y += 1; }); y += 1; }
  head(L.this_meeting);
  const room = Math.max(0, Math.floor((BOTTOM - y) / 8)); for (let i = 0; i < Math.min(room, 8); i++) { rule(y + 7, 0.15); y += 8; }
}

export function drawBriefingPDF(rawDoc, models) {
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
export function buildBriefingBlob(jsPDF, models) { const doc = new jsPDF('p', 'mm', 'a4'); drawBriefingPDF(doc, models); return doc.output('blob'); }
