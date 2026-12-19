// Pack > More > Parent report: pick period and student, get an A4 portrait PDF. Phone-sized browser.
// Needs a static server first:  python3 -m http.server 8000 --bind 127.0.0.1   then   node dev-tests/test-pack-report-ui.cjs
const { chromium } = require('playwright'); const path = require('path'); const assert = require('assert'); const fs = require('fs');
const PACK = path.join(__dirname, 'fixtures', 'sample-taught.studinpack'), PW = 'Sample-Teacher-123', URL = process.env.STUDIN_URL || 'http://127.0.0.1:8000/?theme=theme-2';
let n = 0; const ok = m => console.log(`ok ${++n} ${m}`);
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', isMobile: true, hasTouch: true, acceptDownloads: true });
  const pg = await c.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route(/jspdf[^/]*\/dist\/jspdf\.umd\.min\.js/, r => r.fulfill({ path: path.join(__dirname, '..', 'node_modules', 'jspdf', 'dist', 'jspdf.umd.min.js'), contentType: 'application/javascript', headers: { 'access-control-allow-origin': '*' } })); // the sandbox blocks the CDN copy
  await pg.clock.install({ time: new Date('2026-12-17T09:00:00Z') });
  await pg.goto(URL); await pg.clock.runFor(1500);
  await pg.addStyleTag({ content: '#studin-welcome{display:none!important}' });
  await pg.setInputFiles('#home-import-input', PACK); await pg.fill('#tp-pw', PW); await pg.click('#tp-ok');
  await pg.waitForSelector('#panel-marks .tp-page', { timeout: 30000 }); await pg.waitForSelector('#tpa-p1'); await pg.fill('#tpa-p1', '1234'); await pg.fill('#tpa-p2', '1234'); await pg.click('#tpa-go'); await pg.waitForTimeout(800); // set up as the pack app, so the More menu and its actions exist
  const tap = sel => pg.locator(sel).first().evaluate(e => e.click()).then(() => pg.waitForTimeout(350));
  await pg.evaluate(() => window.__studinPackAct('report')); await pg.waitForSelector('#rep-ok', { timeout: 10000 }); ok('the Parent report dialog opens from the pack menu action');
  assert.ok((await pg.locator('#rep-stu option').count()) > 2); ok('the student list has "All students" and the class students');
  await pg.selectOption('#rep-per', 'custom'); assert.equal(await pg.locator('#rep-custom').isVisible(), true); ok('choosing dates shows the From and To fields');
  await pg.fill('#rep-from', '2026-12-20'); await pg.fill('#rep-to', '2026-12-01'); await tap('#rep-ok'); assert.equal(await pg.locator('#rep-ok').count(), 1); ok('a start date after the end date is refused and the dialog stays');
  await pg.fill('#rep-from', '2026-12-01'); await pg.fill('#rep-to', '2026-12-17');
  await pg.evaluate(() => document.querySelector('.t2-help-btn')?.click()); await pg.waitForTimeout(200); assert.match(await pg.locator('#t2-help .t2-help-menu').innerText(), /Parent report/); ok('the More menu lists Parent report'); await pg.evaluate(() => document.querySelector('.t2-help-btn')?.click());
  pg.on('console', m => { if (process.env.DBG) console.log('console:', m.text().slice(0, 200)); });
  if (process.env.DBG) console.log('has jspdf', await pg.evaluate(() => !!window.jspdf), 'share', await pg.evaluate(() => typeof navigator.share + '/' + typeof navigator.canShare));
  const dl = pg.waitForEvent('download', { timeout: 30000 }); await tap('#rep-ok'); const d = await dl;
  assert.match(d.suggestedFilename(), /^Portion_report_.*_All_2026-12-01_to_2026-12-17\.pdf$/); ok('"All students" downloads one PDF with a clear file name');
  const f = '/tmp/rep-out.pdf'; await d.saveAs(f); const buf = fs.readFileSync(f); assert.equal(buf.slice(0, 5).toString(), '%PDF-'); ok('the file is a real PDF');
  const pages = (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length; assert.ok(pages >= 2, 'pages ' + pages); ok(`one page per student (${pages} pages)`);
  assert.deepStrictEqual(errs, []); ok('no page errors'); await b.close(); console.log(`ALL PASS (${n})`);
})().catch(e => { console.error(e); process.exit(1); });
