// Teacher Pack app mode: this browser, on this phone, becomes the teacher's own pack app.
// First open of a real pack offers the set up (PIN, optional fingerprint, Home Screen tip) and keeps an encrypted copy here.
// Every later open of Studin in this browser shows a lock screen, then the pack, and no free-app screen is reachable.
// A different browser has no such copy and opens the ordinary free app. Pure lock rules live in bal/teacher-pack/pack-lock.js.
import { APP } from '../../core/app-state.js';
import { srT } from '../../core/render-i18n.js';
import { esc, toast } from '../../core/dom-helpers.js';
import { openPackEx, sealPack } from '../../core/pack-crypto.js';
import { clearDraft } from '../../dal/teacher-pack/draft-store.js';
import { getInstalled, putInstalled, patchInstalled, clearInstalled, isPackBrowser } from '../../dal/teacher-pack/installed-store.js';
import * as L from '../../bal/teacher-pack/pack-lock.js';
import { modal, ask, askPassword, openPackBytes, openPackFile, savePack, exitDemo } from './pack-ui.js';
import { openReport } from './pack-report-ui.js';
import { openBriefing } from './pack-briefing-ui.js';
import { openNotes } from './pack-notes-ui.js';

const $ = id => document.getElementById(id);
const html = document.documentElement;
let importFile = null, idleTimer = null, hiddenAt = 0, wired = false, onUnlock = null;

const CSS = `
.tpa-lock{position:fixed;inset:0;z-index:9000;background:var(--c-bg,#f4f6f5);color:var(--c-text,#1d1d1f);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px;overflow:auto}
.tpa-lock .tpa-hero{width:64px;height:64px;border-radius:16px;background:#12304a;margin-bottom:12px}
.tpa-lock h2{margin:0;font-size:22px}.tpa-lock .tpa-sub{color:var(--c-muted,#5b6b66);margin:4px 0 14px;font-size:14px}
.tpa-dots{display:flex;gap:14px;margin:6px 0 4px}.tpa-dots span{width:16px;height:16px;border-radius:50%;border:2px solid var(--c-primary,#0F5C4E)}.tpa-dots span.f{background:var(--c-primary,#0F5C4E)}
.tpa-msg{min-height:20px;font-size:13px;color:var(--c-danger,#b42318);text-align:center;margin:2px 0 6px}
.tpa-keys{display:grid;grid-template-columns:repeat(3,72px);gap:10px;margin-top:4px}
.tpa-keys button{height:56px;border-radius:14px;border:1px solid var(--c-border,#d7ddda);background:var(--c-surface,#fff);color:inherit;font-size:22px;font-weight:600;cursor:pointer}
.tpa-keys button:active{background:var(--c-primary-soft,#e3f1ec)}.tpa-keys button[disabled]{visibility:hidden}
.tpa-link{background:none;border:0;color:var(--c-primary,#0F5C4E);font-weight:600;font-size:14px;margin-top:12px;min-height:44px;cursor:pointer}
.tpa-lock.tpa-shake .tpa-dots{animation:tpa-sh .3s}@keyframes tpa-sh{25%{transform:translateX(-8px)}75%{transform:translateX(8px)}}
.tpa-field label{display:block;font-size:13px;color:var(--c-muted,#5b6b66);margin-top:8px}.tpa-field input[type=password],.tpa-field input[type=tel]{letter-spacing:6px;text-align:center;font-size:20px}
.tpa-tip{background:var(--c-info-soft,#eef3fb);border:1px solid #cfdcf3;color:#27456f;border-radius:10px;padding:8px 10px;font-size:13px;margin-top:10px}
.tpa-row{display:flex;gap:10px;align-items:center;margin-top:10px}.tpa-row input{width:auto!important;margin:0!important}
html.tp-app:not(.tp-unlocked) body>*:not(#tp-lock):not(.tp-ov):not(#toast-wrap){visibility:hidden}
`;
function injectCss() { if ($('tpa-css')) return; const s = document.createElement('style'); s.id = 'tpa-css'; s.textContent = CSS; document.head.appendChild(s); }

const tpOf = () => APP.teacherPack;
const standalone = () => { try { return !!(navigator.standalone || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches)); } catch { return false; } };
const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const bioAvailable = async () => { try { return !!(window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())); } catch { return false; } };
const rnd = n => crypto.getRandomValues(new Uint8Array(n));
const b64 = u => btoa(String.fromCharCode(...u)), unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function registerBio(name) {
  const cred = await navigator.credentials.create({ publicKey: {
    challenge: rnd(32), rp: { name: 'StudIn' }, user: { id: rnd(16), name: name || 'teacher', displayName: name || 'teacher' },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, timeout: 60000 } });
  return cred ? b64(new Uint8Array(cred.rawId)) : null;
}
async function askBio(credId) {
  try { const a = await navigator.credentials.get({ publicKey: { challenge: rnd(32), allowCredentials: [{ type: 'public-key', id: unb64(credId) }], userVerification: 'required', timeout: 60000 } }); return !!a; } catch { return false; }
}

// ---- the copy this phone keeps ----
const sealCopy = tp => sealPack(tp.password, tp.state.payload, 100000);
/** Called by pack-ui after every change and every save: keeps this phone's copy, and how many changes are unsaved, up to date. */
export async function persist(tp) {
  const rec = await getInstalled(); if (!rec || !tp || tp.demo || rec.packId !== tp.state.payload.pack_id) return;
  await patchInstalled({ bytes: await sealCopy(tp), changes: tp.state.changes || 0, touched: [...tp.touched], savedAt: Date.now() });
}

// ---- set up (first time, or a new pack for the same teacher) ----
async function setupDialog(tp, rec) {
  injectCss();
  const bio = await bioAvailable(), ios = isIos() && !standalone();
  return new Promise(res => {
    const m = modal(`<h3>${esc(srT('tpa_setup_title'))}</h3><p>${esc(srT('tpa_setup_body'))}</p><div class="tpa-field">
      <label for="tpa-p1">${esc(srT('tpa_pin_new'))}</label><input id="tpa-p1" type="password" inputmode="numeric" maxlength="4" autocomplete="off">
      <label for="tpa-p2">${esc(srT('tpa_pin_again'))}</label><input id="tpa-p2" type="password" inputmode="numeric" maxlength="4" autocomplete="off"></div>
      ${bio ? `<label class="tpa-row"><input type="checkbox" id="tpa-bio" checked> <span>${esc(srT('tpa_bio'))}</span></label>` : ''}
      ${ios ? `<div class="tpa-tip">${esc(srT('tpa_a2hs'))}</div>` : ''}<div class="tp-err" id="tpa-err" role="alert"></div>
      <div class="tp-act"><button class="tp-btn" id="tpa-no">${esc(srT('tpa_notnow'))}</button><button class="tp-btn tp-primary" id="tpa-go">${esc(srT('tpa_start'))}</button></div>`);
    const $$ = q => m.ov.querySelector(q), err = t => { $$('#tpa-err').textContent = t; };
    $$('#tpa-p1').focus();
    $$('#tpa-no').onclick = () => { m.close(); res(false); };
    $$('#tpa-go').onclick = async () => {
      const a = $$('#tpa-p1').value, b = $$('#tpa-p2').value;
      if (!L.validPin(a) || a !== b) return err(srT('tpa_pin_mismatch'));
      let credId = rec?.bio || null;
      if (bio && $$('#tpa-bio').checked) { try { credId = await registerBio(tp.state.payload.teacher?.name); } catch { credId = null; err(srT('tpa_bio_fail')); } } else credId = null;
      const devKey = rec?.devKey || await L.newDeviceKey();
      const base = rec || { installedAt: Date.now(), fails: 0, until: 0 }, p = tp.state.payload;
      const ok = await putInstalled({ ...base, packId: p.pack_id, teacherId: p.teacher?.id, teacherName: p.teacher?.name || '', yearLabel: p.year_label || String(p.year || ''), fileName: tp.fileName,
        bytes: await sealCopy(tp), changes: tp.state.changes || 0, touched: [...tp.touched], pinWrap: await L.wrapWithPin(a, tp.password), devKey, devWrap: await L.wrapWithKey(devKey, tp.password), bio: credId, fails: 0, until: 0 });
      m.close();
      if (!ok) { toast(srT('tpa_no_store'), 'warn'); return res(false); }
      try { navigator.storage?.persist?.(); } catch { /* the browser decides */ }
      toast(srT('tpa_done'), 'success'); html.classList.add('tp-app', 'tp-unlocked'); window.__studinPackAct = act; wireSession(); res(true);
    };
  });
}

/** After a real pack was opened from a file: offer set up, or take the new copy when this phone already holds this teacher's pack. */
export async function afterOpen(tp) {
  if (!tp || tp.demo) return;
  const rec = await getInstalled(), p = tp.state.payload;
  if (!rec) { await setupDialog(tp, null); return; }
  if (rec.teacherId === p.teacher?.id) {
    const same = (await L.unwrapWithKey(rec.devKey, rec.devWrap)) === tp.password;
    if (same && rec.pinWrap) { // same teacher, same password: only the copy changes (a refresh, or next year's pack)
      await patchInstalled({ packId: p.pack_id, teacherName: p.teacher?.name || '', yearLabel: p.year_label || String(p.year || ''), fileName: tp.fileName, bytes: await sealCopy(tp), changes: tp.state.changes || 0, touched: [...tp.touched] });
      html.classList.add('tp-app', 'tp-unlocked'); window.__studinPackAct = act; wireSession(); return;
    }
    await setupDialog(tp, rec); return; // password changed: choose the PIN again
  }
  if (await ask(srT('tpa_replace_title'), srT('tpa_replace_body', { old: rec.teacherName, name: p.teacher?.name || '' }), srT('tpa_replace_yes'), srT('tp_cancel'))) await setupDialog(tp, null);
}

// ---- lock screen ----
function lockHtml(rec, bio) {
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(k => `<button type="button" data-k="${k}">${k}</button>`).join('')
    + `<button type="button" data-k="bio"${bio ? '' : ' disabled'} aria-label="${esc(srT('tpa_bio'))}">☝</button><button type="button" data-k="0">0</button><button type="button" data-k="del" aria-label="${esc(srT('tpa_delete'))}">⌫</button>`;
  return `<div class="tpa-hero"></div><h2>${esc(rec.teacherName)}</h2><div class="tpa-sub">${esc(rec.yearLabel)}</div>
    <div class="tpa-dots" aria-hidden="true"><span></span><span></span><span></span><span></span></div><div class="tpa-msg" role="status" aria-live="polite"></div>
    <div class="tpa-keys">${keys}</div><div class="tpa-sub" style="margin-top:12px">${esc(srT(bio ? 'tpa_lock_hint_bio' : 'tpa_lock_hint'))}</div>
    <button type="button" class="tpa-link" data-a="forgot">${esc(srT('tpa_forgot'))}</button><button type="button" class="tpa-link" data-a="reopen">${esc(srT('tpa_reopen'))}</button>`;
}
/** Shows the lock. `onOpen(password)` runs once the PIN or fingerprint releases the pack password. */
function showLock(rec, onOpen) {
  injectCss(); $('tp-lock')?.remove();
  const el = document.createElement('div'); el.id = 'tp-lock'; el.className = 'tpa-lock'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', rec.teacherName);
  const bio = !!(rec.bio && rec.devKey && rec.devWrap); el.innerHTML = lockHtml(rec, bio); document.body.appendChild(el);
  const dots = [...el.querySelectorAll('.tpa-dots span')], msg = el.querySelector('.tpa-msg'); let pin = '', busy = false, cur = rec, tick = null;
  const paint = () => dots.forEach((d, i) => d.classList.toggle('f', i < pin.length));
  const say = t => { msg.textContent = t; };
  const waitNote = () => { const left = L.waitLeft(cur); if (!left) { say(''); clearInterval(tick); return false; } say(srT('tpa_wait', { s: Math.ceil(left / 1000) })); return true; };
  const done = async pw => { document.removeEventListener('keydown', onKey, true); clearInterval(tick); el.remove(); html.classList.add('tp-unlocked'); await onOpen(pw); };
  async function enter() {
    if (waitNote()) { pin = ''; paint(); return; }
    busy = true; const pw = await L.unwrapWithPin(pin, cur.pinWrap); busy = false;
    if (pw !== null) { await patchInstalled({ fails: 0, until: 0 }); return done(pw); }
    const t = L.afterTry(cur, false); cur = { ...cur, ...t }; await patchInstalled(t);
    pin = ''; paint(); el.classList.add('tpa-shake'); setTimeout(() => el.classList.remove('tpa-shake'), 350);
    if (waitNote()) { clearInterval(tick); tick = setInterval(waitNote, 1000); } else say(srT('tpa_wrong_pin'));
  }
  const press = k => {
    if (busy) return;
    if (k === 'del') pin = pin.slice(0, -1);
    else if (k === 'bio') { askBio(rec.bio).then(async ok => { if (!ok) return say(srT('tpa_bio_fail')); const pw = await L.unwrapWithKey(rec.devKey, rec.devWrap); if (pw !== null) done(pw); else say(srT('tpa_bio_fail')); }); return; }
    else if (/^\d$/.test(k) && pin.length < 4) pin += k;
    paint(); if (pin.length === 4) enter();
  };
  el.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.k) return press(b.dataset.k);
    if (b.dataset.a === 'forgot') return forgotPin(rec, onOpen, done);
    if (b.dataset.a === 'reopen') return reopenFile(done);
  });
  const onKey = e => { if (!el.isConnected) return; if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del'); };
  document.addEventListener('keydown', onKey, true);
  waitNote() && (tick = setInterval(waitNote, 1000));
}

/** Forgot the PIN: the pack password proves it is her, then she chooses a new PIN. Nothing is lost. */
async function forgotPin(rec, onOpen, done) {
  for (;;) {
    const pw = await askPassword(false); if (!pw) return;
    try { await openPackEx(pw, rec.bytes); } catch { toast(srT('tpa_pw_wrong'), 'warn'); continue; }
    const pin = await newPinDialog(); if (!pin) return;
    await patchInstalled({ pinWrap: await L.wrapWithPin(pin, pw), devWrap: await L.wrapWithKey(rec.devKey || await L.newDeviceKey(), pw), fails: 0, until: 0 });
    return done(pw);
  }
}
function newPinDialog(title = 'tpa_forgot_title', body = 'tpa_forgot_body') {
  injectCss();
  return new Promise(res => {
    const m = modal(`<h3>${esc(srT(title))}</h3><p>${esc(srT(body))}</p><div class="tpa-field"><label for="tpa-n1">${esc(srT('tpa_pin_new'))}</label><input id="tpa-n1" type="password" inputmode="numeric" maxlength="4" autocomplete="off">
      <label for="tpa-n2">${esc(srT('tpa_pin_again'))}</label><input id="tpa-n2" type="password" inputmode="numeric" maxlength="4" autocomplete="off"></div><div class="tp-err" id="tpa-nerr" role="alert"></div>
      <div class="tp-act"><button class="tp-btn" id="tpa-nn">${esc(srT('tp_cancel'))}</button><button class="tp-btn tp-primary" id="tpa-ny">${esc(srT('tpa_save'))}</button></div>`);
    const q = s => m.ov.querySelector(s); q('#tpa-n1').focus();
    q('#tpa-nn').onclick = () => { m.close(); res(null); };
    q('#tpa-ny').onclick = () => { const a = q('#tpa-n1').value; if (!L.validPin(a) || a !== q('#tpa-n2').value) { q('#tpa-nerr').textContent = srT('tpa_pin_mismatch'); return; } m.close(); res(a); };
  });
}
/** Pack problem on this phone (copy damaged or lost): choose the pack file again. */
function reopenFile(done) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.studinpack,application/octet-stream';
  inp.onchange = async () => {
    const f = inp.files && inp.files[0]; if (!f) return; $('tp-lock')?.remove(); html.classList.add('tp-unlocked'); await openPackFile(f, { importFile });
    if (!APP.teacherPack) { html.classList.remove('tp-unlocked'); const rec = await getInstalled(); if (rec && onUnlock) showLock(rec, onUnlock); } // cancelled or wrong file: back to the lock, never the free app
  };
  inp.click();
}

// ---- session: idle lock ----
function lockNow() {
  const tp = tpOf(); if (!tp || tp.demo || $('tp-lock')) return;
  getInstalled().then(rec => { if (!rec) return; html.classList.remove('tp-unlocked'); showLock(rec, async pw => { if (pw !== tp.password) toast(srT('tpa_pw_wrong'), 'warn'); startIdle(); }); });
}
function startIdle() { clearTimeout(idleTimer); idleTimer = setTimeout(lockNow, L.IDLE_MS); }
function wireSession() {
  if (wired) return; wired = true;
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => document.addEventListener(ev, () => { if (!$('tp-lock')) startIdle(); }, { passive: true, capture: true }));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') hiddenAt = Date.now(); else if (L.shouldLock(hiddenAt)) lockNow(); hiddenAt = 0; });
  startIdle();
}

// ---- boot ----
/** Called once at page start when this browser was set up as a pack phone. */
export async function boot(ctx) {
  importFile = ctx.importFile; window.__studinPackAct = act;
  const rec = await getInstalled();
  if (!rec) { await clearInstalled(); html.classList.remove('tp-app'); return; } // flag without a copy: an ordinary browser again
  html.classList.add('tp-app');
  onUnlock = async pw => {
    const cur = (await getInstalled()) || rec;
    try { await openPackBytes(cur.bytes, pw, { importFile, fileName: cur.fileName || 'pack.studinpack', restore: { changes: cur.changes, touched: cur.touched } }); wireSession(); }
    catch (e) { console.error(e); html.classList.remove('tp-unlocked'); toast(srT('tpa_corrupt'), 'warn'); showLock(cur, async () => {}); }
  };
  showLock(rec, onUnlock);
}

// ---- More menu actions (theme-2 builds the menu; it calls window.__studinPackAct) ----
async function removePack() {
  const tp = tpOf(), rec = await getInstalled(); if (!rec) return;
  if (tp && tp.state.changes > 0) {
    const m = modal(`<h3>${esc(srT('tpa_remove_title'))}</h3><p>${esc(srT('tpa_remove_unsaved', { n: tp.state.changes }))}</p><div class="tp-act"><button class="tp-btn" id="tpa-rc">${esc(srT('tp_cancel'))}</button><button class="tp-btn" id="tpa-ra">${esc(srT('tpa_remove_anyway'))}</button><button class="tp-btn tp-primary" id="tpa-rs">${esc(srT('tpa_remove_save'))}</button></div>`);
    const c = await new Promise(res => { m.ov.querySelector('#tpa-rc').onclick = () => res('c'); m.ov.querySelector('#tpa-ra').onclick = () => res('a'); m.ov.querySelector('#tpa-rs').onclick = () => res('s'); });
    m.close(); if (c === 'c') return; if (c === 's') { await savePack(false); return; }
  } else if (!(await ask(srT('tpa_remove_title'), srT('tpa_remove_body'), srT('tpa_remove_yes'), srT('tp_cancel')))) return;
  for (;;) { // her password proves it is her
    const pw = await askPassword(false); if (!pw) return;
    try { await openPackEx(pw, rec.bytes); break; } catch { toast(srT('tpa_pw_wrong'), 'warn'); }
  }
  try { await clearDraft(rec.packId); } catch { /* none */ }
  await clearInstalled(); toast(srT('tpa_removed'), 'success'); setTimeout(() => location.reload(), 600);
}
async function lockSettings() {
  const rec = await getInstalled(); if (!rec) return;
  const cur = await new Promise(res => { const m = modal(`<h3>${esc(srT('tpa_menu_lock'))}</h3><p>${esc(srT('tpa_pin_current'))}</p><input id="tpa-c" type="password" inputmode="numeric" maxlength="4" autocomplete="off"><div class="tp-err" id="tpa-ce" role="alert"></div><div class="tp-act"><button class="tp-btn" id="tpa-cn">${esc(srT('tp_cancel'))}</button><button class="tp-btn tp-primary" id="tpa-cy">${esc(srT('tpa_next'))}</button></div>`);
    const q = s => m.ov.querySelector(s); q('#tpa-c').focus(); q('#tpa-cn').onclick = () => { m.close(); res(null); };
    q('#tpa-cy').onclick = async () => { const pw = await L.unwrapWithPin(q('#tpa-c').value, rec.pinWrap); if (pw === null) { q('#tpa-ce').textContent = srT('tpa_wrong_pin'); return; } m.close(); res(pw); }; });
  if (cur === null) return;
  const pin = await newPinDialog('tpa_menu_lock', 'tpa_pin_new_body'); if (!pin) return;
  await patchInstalled({ pinWrap: await L.wrapWithPin(pin, cur), fails: 0, until: 0 }); toast(srT('tpa_pin_changed'), 'success');
}
function openOther() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.studinpack,application/octet-stream';
  inp.onchange = () => { const f = inp.files && inp.files[0]; if (f) openPackFile(f, { importFile }); }; inp.click();
}
function wifiHelp() { const m = modal(`<h3>${esc(srT('tpa_menu_wifi'))}</h3><p>${esc(srT('tp_wifi_hint'))}</p><div class="tp-act"><button class="tp-btn tp-primary" id="tpa-wok">${esc(srT('tpa_ok'))}</button></div>`); m.ov.querySelector('#tpa-wok').onclick = () => m.close(); }
export function act(k) {
  if (k === 'exit') return exitDemo();
  if (k === 'save') return savePack(false);
  if (k === 'send') return savePack(true);
  if (k === 'wifi') return wifiHelp();
  if (k === 'report') return openReport(APP.teacherPack);
  if (k === 'briefing') return openBriefing(APP.teacherPack);
  if (k === 'notes') return openNotes(APP.teacherPack);
  if (k === 'open') return openOther();
  if (k === 'lock') return lockSettings();
  if (k === 'remove') return removePack();
}
/** Any open pack (not only an installed pack phone) uses the same More menu actions. */
export function bindAct(f) { importFile = importFile || f; window.__studinPackAct = act; }
export { isPackBrowser };
