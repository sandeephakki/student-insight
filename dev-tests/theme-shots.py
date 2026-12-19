#!/usr/bin/env python3
"""Screenshot the key screens of the app, for theme safety checks.
  python3 dev-tests/theme-shots.py <outdir> [theme-name]   (server must run on http://127.0.0.1:8000)
Needs: pip install playwright && playwright install chromium. The CDN libraries are served from node_modules
(npm ci) plus one `npm install gsap@3.12.4 --prefix /tmp/gs` so the analysis can run without internet."""
import sys, os
from playwright.sync_api import sync_playwright
out = sys.argv[1]; theme = sys.argv[2] if len(sys.argv) > 2 else ''
os.makedirs(out, exist_ok=True)
R = os.path.join(os.getcwd(), 'node_modules') + '/'
MAP = {'gsap.min.js': os.environ.get('GSAP', '/tmp/gs/node_modules/gsap/dist/gsap.min.js'), 'xlsx.bundle.js': R + 'xlsx-js-style/dist/xlsx.bundle.js',
       'jspdf.umd.min.js': R + 'jspdf/dist/jspdf.umd.min.js', 'jszip.min.js': R + 'jszip/dist/jszip.min.js', 'chart.umd.min.js': R + 'chart.js/dist/chart.umd.js'}
def route(r):
    for k, v in MAP.items():
        if r.request.url.endswith(k): return r.fulfill(path=v, content_type='application/javascript')
    r.continue_()
FREEZE = '*{animation:none!important;transition:none!important;caret-color:transparent!important} #si-videos,#si-onboard,#studin-welcome{display:none!important} #studinpro-ticker-text,.shell-panel-toggle-hint{visibility:hidden!important}'
URL = 'http://127.0.0.1:8000/' + (('?theme=' + theme) if theme else '')
def run(b, name, w, h, mode, steps):
    ctx = b.new_context(viewport={'width': w, 'height': h}, service_workers='block')
    ctx.route('https://cdnjs.cloudflare.com/**', route); ctx.route('https://cdn.jsdelivr.net/**', route)
    ctx.add_init_script("try{localStorage.setItem('si-theme-choice','%s');localStorage.setItem('si-shell-hint-seen','1')}catch(e){}" % mode)
    pg = ctx.new_page(); pg.goto(URL, wait_until='domcontentloaded'); pg.wait_for_timeout(3500)
    pg.add_style_tag(content=FREEZE); pg.wait_for_timeout(500)
    for label, fn in steps:
        fn(pg); pg.wait_for_timeout(800); pg.screenshot(path=f'{out}/{name}-{label}.png')
    ctx.close()
def home(pg): pass
def sample(pg): pg.get_by_text('Try Sample Data').first.click(timeout=4000)
def dash(pg):
    pg.get_by_text('Try Sample Data').first.click(timeout=4000); pg.wait_for_timeout(1200)
    pg.get_by_role('button', name='Try Now').nth(3).click(timeout=4000); pg.wait_for_timeout(2500)
    pg.get_by_role('button', name='Run Analysis').first.click(timeout=5000); pg.wait_for_timeout(16000)
nav = lambda s: (lambda pg: pg.evaluate("s=>document.querySelector('[data-step=\"'+s+'\"]').click()", s))
with sync_playwright() as p:
    b = p.chromium.launch()
    only = os.environ.get('ONLY', '')
    if only != 'phone':
        run(b, 'desktop-light', 1440, 900, 'light', [('home', home), ('sample-files', sample)])
        run(b, 'desktop-light', 1440, 900, 'light', [('dashboard', dash)])
        run(b, 'desktop-light', 1440, 900, 'light', [('about', nav('about')), ('faq', nav('faq')), ('setup', nav('setup'))])
        run(b, 'desktop-dark', 1440, 900, 'dark', [('home', home)])
        run(b, 'desktop-dark', 1440, 900, 'dark', [('dashboard', dash)])
    run(b, 'phone-light', 390, 844, 'light', [('home', home)])
    run(b, 'phone-light', 390, 844, 'light', [('dashboard', dash)])
    b.close()
print('done', out)
