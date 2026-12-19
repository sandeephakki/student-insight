// Pack app mode in a phone-sized browser: first open, PIN setup, lock, wrong PIN waits, forgot PIN, idle lock, remove.
// Needs a static server first:  python3 -m http.server 8000 --bind 127.0.0.1   then   node dev-tests/test-pack-app-mode.cjs
const { chromium } = require('playwright'); const path = require('path'); const assert = require('assert');
const PACK = path.join(__dirname, 'fixtures', 'sample-asha-class7.studinpack'), PW = 'Sample-Teacher-123', URL = process.env.STUDIN_URL || 'http://127.0.0.1:8000/?theme=theme-2';
let n = 0; const ok = m => console.log(`ok ${++n} ${m}`);
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', isMobile: true, hasTouch: true });
  const pg = await c.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.clock.install({ time: new Date('2026-12-16T09:00:00Z') });
  const pin = async d => { for (const ch of d) await pg.click(`.tpa-keys [data-k="${ch}"]`); };
  const locked = () => pg.locator('.tpa-keys').count().then(x => x === 1);
  await pg.goto(URL); await pg.clock.runFor(1500);
  await pg.addStyleTag({ content: '#studin-welcome{display:none!important}' });
  await pg.setInputFiles('#home-import-input', PACK); await pg.fill('#tp-pw', PW); await pg.click('#tp-ok');
  await pg.waitForSelector('#tpa-p1', { timeout: 30000 }); ok('first open offers the unlock setup');
  await pg.fill('#tpa-p1', '1234'); await pg.fill('#tpa-p2', '1234'); if (await pg.locator('#tpa-bio').count()) await pg.uncheck('#tpa-bio'); await pg.click('#tpa-go'); await pg.waitForTimeout(800);
  assert.ok(await pg.evaluate(() => document.documentElement.classList.contains('tp-app'))); ok('phone is now a pack phone');
  assert.ok(!(await pg.locator('#topbar .studin-tabs').isVisible())); ok('Careers and the free tabs are hidden');
  await pg.reload(); await pg.waitForSelector('.tpa-keys'); ok('reopening shows the lock screen');
  for (let i = 0; i < 5; i++) { await pin('0000'); await pg.waitForTimeout(150); } ok('five wrong PINs are allowed with no wait');
  await pin('0000'); await pg.waitForTimeout(200);
  assert.match(await pg.locator('.tpa-msg').innerText(), /\d+/); assert.ok(await locked()); ok('the sixth wrong PIN starts a wait and stays locked');
  await pin('1234'); await pg.waitForTimeout(300); assert.ok(await locked()); ok('even the right PIN is refused during the wait');
  await pg.clock.fastForward(40000); await pg.waitForTimeout(300);
  await pg.click('.tpa-lock [data-a=forgot]'); await pg.waitForSelector('#tp-pw'); await pg.fill('#tp-pw', 'wrong-password'); await pg.click('#tp-ok'); await pg.waitForTimeout(1500);
  assert.ok(await pg.locator('#tp-pw').count() || await pg.locator('.tp-err').count()); ok('forgot PIN with a wrong pack password is refused');
  await pg.fill('#tp-pw', PW); await pg.click('#tp-ok'); await pg.waitForSelector('#tpa-n1', { timeout: 20000 });
  await pg.fill('#tpa-n1', '4321'); await pg.fill('#tpa-n2', '4321'); await pg.click('#tpa-ny'); await pg.waitForSelector('#panel-marks .tp-page', { timeout: 20000 }); ok('forgot PIN with the pack password sets a new PIN and opens the pack');
  await pg.reload(); await pg.waitForSelector('.tpa-keys'); await pin('1234'); await pg.waitForTimeout(400); assert.ok(await locked()); await pin('4321'); await pg.waitForSelector('#panel-marks .tp-page', { timeout: 20000 }); ok('the old PIN stops working and the new one opens the pack');
  await pg.clock.fastForward(4 * 60 * 1000); await pg.waitForTimeout(500); assert.ok(await locked()); ok('three idle minutes lock the app again');
  await pin('4321'); await pg.waitForSelector('#panel-marks .tp-page', { timeout: 20000 });
  const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }), p2 = await c2.newPage(); await p2.goto(URL); await p2.waitForTimeout(1200);
  assert.ok(!(await p2.evaluate(() => document.documentElement.classList.contains('tp-app')))); ok('another browser on the same phone stays the free app');
  await pg.evaluate(() => setTimeout(() => window.__studinPackAct('remove'), 0)); await pg.click('#tp-y'); await pg.waitForSelector('#tp-pw'); await pg.fill('#tp-pw', PW); await pg.click('#tp-ok'); await pg.waitForTimeout(2500);
  assert.notStrictEqual(await pg.evaluate(() => localStorage.getItem('studin_pack_app')), '1'); ok('removing the pack returns this phone to the free app');
  assert.deepStrictEqual(errs, []); ok('no page errors'); await b.close(); console.log(`ALL PASS (${n})`);
})().catch(e => { console.error(e); process.exit(1); });
