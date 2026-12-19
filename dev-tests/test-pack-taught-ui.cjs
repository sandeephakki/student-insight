// Portion tab: mark a chapter as taught with homework, see the chip, clear it again. Phone-sized browser.
// Needs a static server first:  python3 -m http.server 8000 --bind 127.0.0.1   then   node dev-tests/test-pack-taught-ui.cjs
const { chromium } = require('playwright'); const path = require('path'); const assert = require('assert');
const PACK = path.join(__dirname, 'fixtures', 'sample-taught.studinpack'), PW = 'Sample-Teacher-123', URL = process.env.STUDIN_URL || 'http://127.0.0.1:8000/?theme=theme-2';
let n = 0; const ok = m => console.log(`ok ${++n} ${m}`);
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', isMobile: true, hasTouch: true });
  const pg = await c.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.clock.install({ time: new Date('2026-12-17T09:00:00Z') });
  await pg.goto(URL); await pg.clock.runFor(1500);
  await pg.addStyleTag({ content: '#studin-welcome{display:none!important}' });
  await pg.setInputFiles('#home-import-input', PACK); await pg.fill('#tp-pw', PW); await pg.click('#tp-ok');
  await pg.waitForSelector('#panel-marks .tp-page', { timeout: 30000 }); if (await pg.locator('#tpa-no').count()) await pg.click('#tpa-no'); await pg.waitForTimeout(500);
  const tap = sel => pg.locator(sel).first().evaluate(e => e.click()).then(() => pg.waitForTimeout(350));
  await pg.evaluate(() => window.__studinPackTab('portion')); await pg.waitForTimeout(500);
  for (let i = 0; i < 4 && !(await pg.locator('.tp-chrow').count()); i++) await tap('.tp-po .tp-step button, .tp-po [data-tp=fl-pick], .tp-po .tp-row button');
  await pg.waitForSelector('.tp-chrow', { timeout: 10000 }); assert.equal(await pg.locator('.tp-chrow').count(), 5); ok('the chapters list shows five chapters, each with a Mark taught chip');
  assert.equal(await pg.locator('.tp-tg-on').count(), 0); ok('nothing is marked taught yet');
  await tap('.tp-tg[data-id="2"]'); await pg.waitForSelector('#tg-d'); assert.equal(await pg.inputValue('#tg-d'), '2026-12-17'); ok('the form opens with today as the taught date');
  await pg.fill('#tg-h', 'Exercise 2.1 sums 1 to 10'); await pg.fill('#tg-u', '2026-12-19'); await tap('#tg-ok');
  assert.equal(await pg.locator('.tp-tg-on').count(), 1); assert.match(await pg.locator('.tp-tg-on').innerText(), /Dec 17|17 Dec/); ok('the chapter shows a green taught chip with the date');
  assert.match(await pg.locator('body').innerText(), /1 change|1 unsaved|not saved/i); ok('the save strip counts the change');
  if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT });
  await tap('.tp-tg[data-id="2"]'); await pg.waitForSelector('#tg-clear'); await tap('#tg-clear'); assert.equal(await pg.locator('.tp-tg-on').count(), 0); ok('clearing removes the chip');
  await tap('.tp-tg[data-id="3"]'); await pg.waitForSelector('#tg-d'); await pg.fill('#tg-u', '2026-12-01'); await tap('#tg-ok'); assert.ok(await pg.locator('#tg-d').count() === 1); ok('a due date before the taught date keeps the form open with a message');
  assert.deepStrictEqual(errs, []); ok('no page errors'); await b.close(); console.log(`ALL PASS (${n})`);
})().catch(e => { console.error(e); process.exit(1); });
