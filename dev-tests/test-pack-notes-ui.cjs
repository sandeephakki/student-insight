// Pack > More > Meeting notes: add, edit, delete a note for a student; changes counted; the briefing page then carries it. Phone-sized browser.
// Needs a static server first:  python3 -m http.server 8000 --bind 127.0.0.1   then   node dev-tests/test-pack-notes-ui.cjs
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
  await pg.evaluate(() => window.__studinPackAct('notes')); await pg.waitForSelector('#pn-add', { timeout: 10000 }); ok('the Meeting notes dialog opens from the pack menu action');
  assert.match(await pg.locator('#pn-list').innerText(), /No meeting notes/); ok('a student with no notes says so');
  const before = await pg.evaluate(() => window.APP?.teacherPack?.state?.changes ?? 0);
  await tap('#pn-add'); await pg.waitForSelector('#pf-ok'); await pg.fill('#pf-d', '2026-12-16'); await pg.selectOption('#pf-w', 'mother'); await pg.check('.pf-t[value=marks]'); await pg.fill('#pf-x', 'Needs a quiet place to study'); await pg.fill('#pf-f', '2027-01-10'); await tap('#pf-ok');
  assert.match(await pg.locator('#pn-list').innerText(), /Needs a quiet place to study/); ok('the saved note shows in the list with its text');
  assert.match(await pg.locator('#pn-list').innerText(), /16\/12\/2026/); ok('the date reads day/month/year');
  assert.equal(await pg.evaluate(() => window.APP.teacherPack.state.changes), before + 1); ok('it counts as one unsaved change');
  await tap('#pn-list [data-a=edit]'); await pg.waitForSelector('#pf-ok'); await pg.fill('#pf-x', 'x'.repeat(5)); await pg.fill('#pf-f', '2026-12-01'); await tap('#pf-ok');
  assert.ok(await pg.locator('#pf-ok').count()); ok('a follow up before the meeting is refused and the form stays open');
  await pg.fill('#pf-f', ''); await tap('#pf-ok'); assert.match(await pg.locator('#pn-list').innerText(), /xxxxx/); ok('editing works');
  await tap('#pn-list [data-a=del]'); await pg.waitForSelector('#tp-y'); await tap('#tp-y'); assert.match(await pg.locator('#pn-list').innerText(), /No meeting notes/); ok('delete asks first, then removes the note');
  await tap('#pn-add'); await pg.waitForSelector('#pf-ok'); await pg.fill('#pf-x', 'Parent will call about maths'); await tap('#pf-ok'); await tap('#pn-close');
  await pg.evaluate(() => window.__studinPackAct('briefing')); await pg.waitForSelector('#pb-ok'); await pg.selectOption('#pb-stu', { index: 1 });
  const dl = pg.waitForEvent('download', { timeout: 30000 }); await tap('#pb-ok'); const d = await dl; assert.match(d.suggestedFilename(), /\.pdf$/); ok('the briefing still makes a PDF with a note on file');
  assert.deepStrictEqual(errs, []); ok('no page errors'); await b.close(); console.log(`ALL PASS (${n})`);
})().catch(e => { console.error(e); process.exit(1); });
