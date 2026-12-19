// themes/theme-boot.js: picks the active theme from themes.json, supports ?theme= preview, never leaves the page hidden.
import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const code = readFileSync(path.join(ROOT, 'themes/theme-boot.js'), 'utf8');
const cfgReal = JSON.parse(readFileSync(path.join(ROOT, 'themes/themes.json'), 'utf8'));
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.error('FAIL', m); } };
async function boot(search, cfg, failFetch = false) {
  const dom = new JSDOM('<!doctype html><html data-theme-pending><head></head><body></body></html>', { url: 'https://x.test/app/' + search, runScripts: 'outside-only' });
  const w = dom.window;
  w.fetch = async () => { if (failFetch) throw new Error('offline'); return { json: async () => cfg }; };
  w.eval(code);
  await new Promise((r) => setTimeout(r, 30));
  const link = w.document.getElementById('theme-css');
  if (link && link.onload) link.onload();
  const sc = w.document.getElementById('theme-js'); if (sc && sc.onload) sc.onload();
  await new Promise((r) => setTimeout(r, 10));
  return { w, link, pending: w.document.documentElement.hasAttribute('data-theme-pending'), name: w.document.documentElement.getAttribute('data-theme-name') };
}
let r = await boot('', cfgReal);
ok(r.name === cfgReal.active && r.link && r.link.getAttribute('href') === cfgReal.themes[cfgReal.active].css, 'loads the active theme stylesheet from themes.json');
ok(!r.pending, 'page is revealed once the theme is applied');
r = await boot('?theme=theme-1', cfgReal);
ok(r.name === 'theme-1' && r.link && r.link.getAttribute('href') === 'themes/theme-1/theme.css', '?theme=theme-1 previews Theme 1');
r = await boot('?theme=theme-9', cfgReal);
ok(r.name === cfgReal.active, 'unknown preview name falls back to the active theme');
r = await boot('?theme=../../evil', cfgReal);
ok(r.name === cfgReal.active && (!r.link || /^themes\/theme-[a-z0-9-]+\/theme\.css$/.test(r.link.getAttribute('href'))), 'path-like preview is ignored');
r = await boot('', { schemaVersion: 1, active: 'theme-2', themes: { 'theme-2': { css: 'https://evil.test/x.css' } } });
ok(!r.link && !r.pending, 'a stylesheet outside themes/ is refused');
r = await boot('', cfgReal, true);
ok(!r.pending, 'if themes.json cannot be read the page still appears (base look = Theme 1)');
ok(Object.keys(cfgReal.themes).every((k) => cfgReal.themes[k].css === `themes/${k}/theme.css` && (!cfgReal.themes[k].js || cfgReal.themes[k].js === `themes/${k}/theme.js`)), 'every theme has its folder, css path and optional js path');
{
  const cfg = { schemaVersion: 1, active: 'theme-2', themes: { 'theme-2': { css: 'themes/theme-2/theme.css', js: 'themes/theme-2/theme.js' } } };
  const dom = new JSDOM('<!doctype html><html data-theme-pending><head></head><body></body></html>', { url: 'https://x.test/', runScripts: 'outside-only' });
  dom.window.fetch = async () => ({ json: async () => cfg }); dom.window.eval(code);
  await new Promise((r) => setTimeout(r, 30));
  const l = dom.window.document.getElementById('theme-css'); l.onload();
  const sc = dom.window.document.getElementById('theme-js');
  ok(sc && sc.getAttribute('src') === 'themes/theme-2/theme.js', 'theme script is loaded after the stylesheet');
  ok(dom.window.document.documentElement.hasAttribute('data-theme-pending'), 'page stays hidden until the theme script has run');
  sc.onload();
  ok(!dom.window.document.documentElement.hasAttribute('data-theme-pending'), 'page is revealed after the theme script ran');
  const bad = new JSDOM('<!doctype html><html data-theme-pending><head></head><body></body></html>', { url: 'https://x.test/', runScripts: 'outside-only' });
  bad.window.fetch = async () => ({ json: async () => ({ active: 'theme-2', themes: { 'theme-2': { css: 'themes/theme-2/theme.css', js: 'https://evil.test/x.js' } } }) }); bad.window.eval(code);
  await new Promise((r) => setTimeout(r, 30)); bad.window.document.getElementById('theme-css').onload();
  ok(!bad.window.document.getElementById('theme-js'), 'a script outside themes/ is refused');
}
console.log(`theme boot tests: ${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
