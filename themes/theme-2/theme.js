// Theme 2 arrangement (no behaviour of its own): (1) moves the Insight | Careers switch into the top bar, next to the logo;
// (2) builds the Help menu from the real step buttons (Setup, Sample files, About, FAQ, intro video), which stay in the hidden
// step row, so every item runs the app's own handler. Theme 1 loads no script: nothing moves there.
(function () {
  // Theme wording comes from the app's own English keys (i18n/shell) so it can be translated later; the literal is the fallback.
  function T(k, fb, n) { var v = fb; try { if (typeof window.srT === 'function') { var x = window.srT(k, n == null ? undefined : { n: n }); if (x && x !== k) v = x; } } catch (e) {} return n == null ? v : String(v).replace('{{n}}', n); }
  var doc = document;
  function byStep(s) { return doc.querySelector('.step-item[data-step="' + s + '"]'); }
  function press(el) { if (el) el.click(); }
  function label(el, fallback) {
    if (!el) return fallback;
    var s = el.querySelector('span[data-i18n]') || el.querySelector('span:last-child');
    var t = (s && s.textContent || el.textContent || '').trim();
    return t || fallback;
  }
  function init() {
    var top = doc.getElementById('topbar');
    var tabs = doc.querySelector('.studin-tabs');
    if (!top) return;
    if (tabs && tabs.parentNode !== top) {
      var logo = top.querySelector('.logo');
      top.insertBefore(tabs, logo ? logo.nextSibling : top.firstChild);
      var ex = doc.getElementById('tab-explore');
      if (ex && ex.textContent.trim() === 'Explore') ex.textContent = T('t2_tab_careers', 'Careers');   // the mockup's word; other languages keep their own
    }
    doc.documentElement.classList.add('t2-tabs-top');
    if (doc.getElementById('t2-help')) return;
    var wrap = doc.createElement('div'); wrap.className = 't2-help'; wrap.id = 't2-help';
    var btn = doc.createElement('button'); btn.type = 'button'; btn.className = 't2-help-btn';
    btn.setAttribute('aria-haspopup', 'true'); btn.setAttribute('aria-expanded', 'false');
    var menu = doc.createElement('div'); menu.className = 't2-help-menu'; menu.hidden = true; menu.setAttribute('role', 'menu');
    // Pack app mode (html.tp-app): the More menu holds pack tools only; nothing that leaves the pack.
    function packItems() {
      var act = function (k) { return function () { if (window.__studinPackAct) window.__studinPackAct(k); }; };
      if (doc.body.classList.contains('tp-demo')) return [
        { t: T('tpn_exit_demo', 'Exit demo'), run: act('exit') },
        { sep: true },
        { t: T('tpa_menu_briefing', 'Meeting briefing'), run: act('briefing') },
        { t: T('tpa_menu_report', 'Parent report'), run: act('report') }
      ];
      return [
        { t: T('tpa_menu_briefing', 'Meeting briefing'), run: act('briefing') },
        { t: T('tpa_menu_notes', 'Meeting notes'), run: act('notes') },
        { t: T('tpa_menu_report', 'Parent report'), run: act('report') },
        { t: T('tpa_menu_save', 'Save pack'), run: act('save') },
        { t: T('tpa_menu_send', 'Send pack to admin'), run: act('send') },
        { t: T('tpa_menu_wifi', 'Send over Wi-Fi'), run: act('wifi') },
        { t: T('tpa_menu_open', 'Open a new pack file'), run: act('open') },
        { sep: true },
        { t: T('tpa_menu_lock', 'PIN and fingerprint'), run: act('lock') },
        { t: T('tpa_menu_remove', 'Remove pack from this phone'), run: act('remove') }
      ];
    }
    function items() {
      if (doc.documentElement.classList.contains('tp-app') || doc.body.classList.contains('tp-open')) return packItems();   // a pack is a sealed app: nothing from the free app inside it
      return [
        { t: T('t2_help_watch', 'Watch how it works'), run: function () { var v = doc.querySelector('.video-tile-play'); if (v) { press(v); return; } press(byStep('home')); setTimeout(function () { press(doc.querySelector('.video-tile-play')); }, 500); } },
        { t: label(byStep('samplefiles'), T('t2_help_sample', 'Try a sample class')), run: function () { press(byStep('samplefiles')); } },
        { t: label(byStep('setup'), T('t2_help_template', 'Build your own template')), run: function () { press(byStep('setup')); } },
        { t: label(byStep('faq'), T('t2_help_faq', 'Common questions')), run: function () { press(byStep('faq')); } },
        { sep: true },
        { t: label(byStep('about'), T('t2_help_about', 'About Student Insight')), run: function () { press(byStep('about')); } }
      ];
    }
    function build() {
      menu.textContent = '';
      items().forEach(function (it) {
        if (it.sep) { var s = doc.createElement('div'); s.className = 't2-help-sep'; menu.appendChild(s); return; }
        var b = doc.createElement('button'); b.type = 'button'; b.className = 't2-help-item'; b.setAttribute('role', 'menuitem'); b.textContent = it.t;
        b.addEventListener('click', function () { close(); it.run(); });
        menu.appendChild(b);
      });
    }
    function open() { build(); menu.hidden = false; btn.setAttribute('aria-expanded', 'true'); var f = menu.querySelector('.t2-help-item'); if (f) f.focus(); }
    function close() { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
    function packLabel() { btn.textContent = (doc.documentElement.classList.contains('tp-app') || doc.body.classList.contains('tp-open') ? T('tp_tab_more', 'More') : T('t2_help_btn', 'Help')) + ' ▾'; }
    packLabel(); if (window.MutationObserver) new MutationObserver(packLabel).observe(doc.body, { attributes: true, attributeFilter: ['class'] });
    btn.addEventListener('click', function () { if (menu.hidden) open(); else close(); });
    doc.addEventListener('click', function (e) { if (!wrap.contains(e.target)) close(); });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { close(); btn.focus(); } });
    wrap.appendChild(btn); wrap.appendChild(menu);
    // goes after the theme toggle / session badge, last in the row
    top.appendChild(wrap);
    window.__t2HelpToggle = function () { btn.click(); };
    window.__t2HelpClose = close;
    window.__t2HelpIsOpen = function () { return !menu.hidden; };
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();

  // ---- Pack teachers only: bottom tab bar (Today, Tests, Portion, Analysis, More). CSS shows it at <=768px while a pack is open. ----
  var IC = {
    today: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18"/>', tests: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h7"/>',
    portion: '<path d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2z"/><path d="M8 7h6"/>', analysis: '<path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 5-7"/>',
    home: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>'
  };
  function initBar() {
    if (doc.getElementById('t2-bar') || !doc.getElementById('app-shell-body')) return;
    var bar = doc.createElement('nav'); bar.id = 't2-bar'; bar.setAttribute('aria-label', 'Main');
    var back = doc.createElement('div'); back.id = 't2-backdrop'; var packOn = 'home';
    [['home', T('tp_tab_home', 'Home')], ['analysis', T('tp_tab_analysis', 'Analysis')], ['more', T('tp_tab_more', 'More')]].forEach(function (d) {
      var b = doc.createElement('button'); b.type = 'button'; b.dataset.k = d[0]; b.setAttribute('aria-label', d[1]); b.title = d[1];
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + IC[d[0]] + '</svg><span>' + d[1] + '</span>'; bar.appendChild(b);
    });
    function moreOpen() { return !!(window.__t2HelpIsOpen && window.__t2HelpIsOpen()); }
    function closeMore() { if (window.__t2HelpClose) window.__t2HelpClose(); sync(); }
    function sync() {
      if (doc.querySelector('#panel-dashboard.active')) packOn = 'analysis'; else if (doc.querySelector('#panel-marks.active')) { if (packOn === 'analysis') packOn = 'home'; }
      var mo = moreOpen(); doc.documentElement.classList.toggle('t2-sheet-open', mo);
      Array.prototype.forEach.call(bar.children, function (b) { var on = b.dataset.k === (mo ? 'more' : packOn); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    }
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return; e.stopPropagation();
      var k = b.dataset.k;
      var root = doc.documentElement, onDash = !!doc.querySelector('#panel-dashboard.active');
      if (k === 'more') { root.classList.remove('t2-explore'); if (moreOpen()) window.__t2HelpClose(); else if (window.__t2HelpToggle) window.__t2HelpToggle(); }
      else if (k === 'analysis' && onDash && packOn === 'analysis') { root.classList.toggle('t2-explore'); } // second tap on Analysis: the class's question list (the desktop left rail) as a sheet
      else { root.classList.remove('t2-explore'); if (moreOpen()) window.__t2HelpClose(); packOn = k; if (window.__studinPackTab) window.__studinPackTab(k); }
      setTimeout(sync, 0);
    });
    back.addEventListener('click', function () { doc.documentElement.classList.remove('t2-explore'); closeMore(); });
    doc.addEventListener('click', function (e) { if (e.target.closest('#shell-panel-start .bucket-row')) setTimeout(function () { doc.documentElement.classList.remove('t2-explore'); }, 0); }, true);
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMore(); });
    doc.body.appendChild(back); doc.body.appendChild(bar);
    if (window.MutationObserver) { var pm = doc.getElementById('app-shell-body'); if (pm) new MutationObserver(function () { sync(); }).observe(pm, { attributes: true, attributeFilter: ['class'], subtree: true }); var hm = doc.querySelector('.t2-help-menu'); if (hm) new MutationObserver(sync).observe(hm, { attributes: true, attributeFilter: ['hidden'] }); }
    sync();
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', initBar); else initBar();

  // ---- Theme 2 wording (from the mockups). Text only; English only, other languages keep their own text. ----
  var GRID = '<svg class="t2-grid" viewBox="0 0 120 82" aria-hidden="true" focusable="false"><rect x="1" y="1" width="118" height="80" rx="9" fill="#fff" stroke="#D5DAE0" stroke-width="2"/><path d="M40 1v80M80 1v80M1 27v28M1 55h118M1 27h118M1 28v-1" stroke="#D5DAE0" stroke-width="2" fill="none"/><rect x="2" y="40" width="116" height="16" fill="#E3F1EC"/><rect x="10" y="46" width="22" height="5" rx="2.5" fill="#0F5C4C"/><rect x="48" y="46" width="22" height="5" rx="2.5" fill="#7FC4B3"/><rect x="88" y="46" width="22" height="5" rx="2.5" fill="#7FC4B3"/></svg>';
  var busy = false;
  function english() { return /^en/i.test(doc.documentElement.lang || 'en'); }
  function set(el, html) { if (el && el.innerHTML !== html) el.innerHTML = html; }   // re-applies if the app's own translation rewrote the text
  function copy() {
    if (busy || !english()) return; busy = true;
    try {
      set(doc.querySelector('#panel-home h1[data-i18n="home_hero_title"]'), T('t2_home_h1a', 'Upload your marks.') + '<br><span class="t2-dim">' + T('t2_home_h1b', 'Every student gets noticed.') + '</span>', 'h1');
      var dz = doc.getElementById('home-drop-zone');
      if (dz) {
        var ic = dz.querySelector('.drop-zone-icon');
        if (ic && !ic.querySelector('.t2-grid')) ic.insertAdjacentHTML('afterbegin', GRID);
        set(dz.querySelector('.drop-zone-title'), T('t2_home_choose', 'Choose Excel file'), 'dt');
        set(dz.querySelector('.drop-zone-sub'), T('t2_home_drop', 'or drop it here. It stays on your device.'), 'ds');
      }
      set(doc.querySelector('#panel-home [data-i18n="home_btn_try_sample"]'), 'Try a sample class ›', 'ts');
      // Left rail on Home: the mockup's "Recent files" heading and empty-state sentence. The app's own Recent Files list (real entries,
      // click to reopen, remove) replaces this as soon as there is one: renderShellLeftRail() rewrites the rail itself.
      var rail = doc.getElementById('shell-rail-start'), rt = doc.querySelector('[data-i18n="shell_rail_features_title"]');
      var onHome = !!doc.querySelector('#panel-home.active');
      if (rt && !rt.hasAttribute('data-t2-orig')) rt.setAttribute('data-t2-orig', rt.innerHTML);
      if (rail && onHome && (!rail.firstElementChild || rail.firstElementChild.className === 't2-empty')) {
        set(rail, '<div class="t2-empty">Nothing yet. Your files will appear here.</div>');
        if (rt) set(rt, T('t2_recent_title', 'Recent files'));
      } else if (rt && rt.getAttribute('data-t2-orig') && (!onHome || (rail && rail.firstElementChild && rail.firstElementChild.className !== 't2-empty'))) {
        if (rt.innerHTML === T('t2_recent_title', 'Recent files')) rt.innerHTML = rt.getAttribute('data-t2-orig');
        if (rail && rail.firstElementChild && rail.firstElementChild.className === 't2-empty') rail.innerHTML = '';
      }
      // Footer line from the mockup, beside the StudInPro ticker.
      var ft = doc.getElementById('footer');
      if (ft && !doc.getElementById('t2-credit')) { var c = doc.createElement('span'); c.id = 't2-credit'; c.textContent = T('t2_footer_credit', 'Made by Sandeep Hakki, for teachers.'); ft.appendChild(c); }
      set(doc.querySelector('.shell-panel-title[data-i18n="shell_rail_properties_title"]'), doc.body.classList.contains('tp-open') ? T('tpn_home_title', 'Today') : T('t2_rail_how', 'How it works'), 'rt');
      set(doc.querySelector('#shell-rail-end .video-tile-title'), T('t2_rail_watch', 'Watch in 2 minutes.'), 'vt');
    } finally { busy = false; }
  }
  function watchCopy() {
    copy();
    if (window.MutationObserver) new MutationObserver(function () { copy(); }).observe(doc.body, { childList: true, subtree: true, characterData: true });
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', watchCopy); else watchCopy();
})();
