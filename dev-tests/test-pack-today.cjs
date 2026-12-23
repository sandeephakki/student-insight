// Today as the teacher's own period list, from a pack that carries a timetable. Phone-sized browser, clock fixed to a Thursday.
// Needs a static server first:  python3 -m http.server 8000 --bind 127.0.0.1   then   node dev-tests/test-pack-today.cjs
const { chromium } = require('playwright'); const path = require('path'); const assert = require('assert');
const PACK = path.join(__dirname, 'fixtures', 'sample-timetable.studinpack'), PW = 'Sample-Teacher-123', URL = process.env.STUDIN_URL || 'http://127.0.0.1:8000/?theme=theme-2';
let n = 0; const ok = m => console.log(`ok ${++n} ${m}`);
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', isMobile: true, hasTouch: true });
  const pg = await c.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.clock.install({ time: new Date('2026-12-17T09:00:00Z') });
  await pg.goto(URL); await pg.clock.runFor(1500);
  await pg.addStyleTag({ content: '#studin-welcome{display:none!important}' });
  await pg.setInputFiles('#home-import-input', PACK); await pg.fill('#tp-pw', PW); await pg.click('#tp-ok');
  await pg.waitForSelector('#panel-marks .tp-page', { timeout: 30000 }); if (await pg.locator('#tpa-no').count()) await pg.click('#tpa-no'); await pg.waitForTimeout(500); await pg.evaluate(() => window.__studinPackTab('today')); await pg.waitForTimeout(500);
  await pg.waitForSelector('#panel-marks .tp-day', { timeout: 10000 }); ok('Today shows the My day card');
  assert.equal(await pg.locator('#panel-marks .tp-day button.tp-dr').count(), 3); ok('three lessons are listed for Thursday');
  assert.equal(await pg.locator('#panel-marks .tp-day .tp-brk').count(), 2); ok('both breaks of the day are shown');
  assert.match(await pg.locator('#panel-marks .tp-day').innerText(), /09:00/); ok('periods carry their times');
  if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT });
  await pg.locator('#panel-marks .tp-day button.tp-dr').first().evaluate(e => e.click()); await pg.waitForTimeout(500);
  assert.ok(await pg.locator('.tp-att, .tp-att-list, [data-tp="att-set"]').count() > 0 || /Present|Absent/i.test(await pg.locator('#panel-marks').innerText())); ok('tapping a lesson opens that period for attendance');
  assert.deepStrictEqual(errs, []); ok('no page errors'); await b.close(); console.log(`ALL PASS (${n})`);
})().catch(e => { console.error(e); process.exit(1); });
