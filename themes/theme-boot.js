// Owner-only theme switch. Reads themes/themes.json, loads the chosen theme's stylesheet on top of the base CSS,
// and keeps the page hidden (max 1.2 s) until it is applied, so there is no flash of the other theme.
// Theme 1 = the base css/ files with an empty theme.css. A theme changes colours, type, spacing, arrangement:
// never features, buttons or behaviour. ?theme=theme-N previews a theme for this tab only (sessionStorage).
(function () {
  var de = document.documentElement;
  var finished = false;
  function done() { if (finished) return; finished = true; de.removeAttribute('data-theme-pending'); }
  var guard = setTimeout(done, 1200);
  var preview = null;
  try {
    var m = /[?&]theme=([a-z0-9-]+)/.exec(window.location.search);
    if (m && m[1] === 'reset') sessionStorage.removeItem('si-theme-preview');
    else if (m && /^theme-[a-z0-9-]+$/.test(m[1])) sessionStorage.setItem('si-theme-preview', m[1]);
    preview = sessionStorage.getItem('si-theme-preview');
  } catch (e) { preview = null; }
  fetch('themes/themes.json', { cache: 'no-cache' })
    .then(function (r) { return r.json(); })
    .then(function (cfg) {
      var name = (preview && cfg.themes && cfg.themes[preview]) ? preview : cfg.active;
      var t = cfg.themes && cfg.themes[name];
      de.setAttribute('data-theme-name', name || 'theme-1');
      if (!t || !t.css || !/^themes\/theme-[a-z0-9-]+\/theme\.css$/.test(t.css)) { clearTimeout(guard); done(); return; }
      var link = document.createElement('link');
      link.rel = 'stylesheet'; link.id = 'theme-css'; link.href = t.css;
      function loadJs() {   // optional per-theme script for rearranging the page (never for behaviour)
        if (t.js && /^themes\/theme-[a-z0-9-]+\/theme\.js$/.test(t.js)) {
          var sc = document.createElement('script'); sc.src = t.js; sc.id = 'theme-js';
          sc.onload = sc.onerror = function () { clearTimeout(guard); done(); };
          document.head.appendChild(sc);
        } else { clearTimeout(guard); done(); }
      }
      link.onload = link.onerror = loadJs;
      document.head.appendChild(link);
    })
    .catch(function () { clearTimeout(guard); done(); });
})();
