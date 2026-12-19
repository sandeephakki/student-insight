# MERGE_PLAN.md

Audience: the engineer or agent who merges the **Explore + Themes** work into another feature branch (or into production).
Read this file first. It lists every file this work added or changed, how to merge each one, which files are generated (never hand-merge), what must still be true after the merge, and how to prove it.

---

## 1. Context in five lines

- **Base:** the production zip `3__student-insight-prod.zip` (`package.json` version 4.7.0, `sw.js` `CACHE_VERSION = 'sia-v12.37'`).
- **This branch adds:** (a) an **Explore** section (Career path explorer, Courses explorer, hidden News), (b) a first-visit chooser (Insight or Explore), (c) an **owner-only theme system** with Theme 1 (original, frozen) and Theme 2 (proposed, currently active), (d) Node scripts and data for Explore content.
- **Size of the change:** 82 files added, 12 files modified, 1 file deleted (`CNAME`). Five macOS `.DS_Store` files that were inside the original zip are also absent (junk; `.gitignore` now excludes them). Nothing else in the original tree was touched. These numbers were measured with `diff -r` against the original zip.
- **Design rule that makes merging cheap:** Explore is an additive, lazy-loaded feature. The only places it touches existing code are listed in section 4. Everything else is new files.
- **Theme rule:** the original `css/` files plus `index.html` ARE Theme 1. Theme 2 lives only in `themes/theme-2/`. Never put Theme 2 rules into `css/`.

## 2. Recommended merge order

1. Merge the **other branch first** into your integration branch, or rebase this work onto it. Do not merge both with a blind "ours/theirs" strategy.
2. Apply **category A** (new files, section 3): they cannot conflict unless the other branch also created the same paths. Check paths `core/explore-tabs.js`, `themes/`, `data/explore/`, `ui/explore/`, `bal/explore/`, `dal/explore/`, `scripts/explore/`.
3. Apply **category B** (hot files, section 4) by hand, hunk by hunk, using the recipes given.
4. **Regenerate** the generated files (section 5). Do not merge them by hand.
5. Run the verification checklist (section 8). Only then bump `CACHE_VERSION` above BOTH branches.

## 3. File inventory

### 3.1 Added files (category A: new, no overlap with the base)

### Explore front-end (lazy, never in the install precache) (11 files)

- `bal/explore/bible-logic.js`
- `bal/explore/courses-logic.js`
- `bal/explore/feed-logic.js`
- `bal/explore/path-logic.js`
- `css/explore.css`
- `dal/explore/explore-data.js`
- `i18n/explore/en.json`
- `ui/explore/career-bible.js`
- `ui/explore/career-path.js`
- `ui/explore/courses-ui.js`
- `ui/explore/explore-ui.js`

### Eager entry for Explore (tiny; imported by core/main.js) (1 files)

- `core/explore-tabs.js`

### Theme system (owner-only) (18 files)

- `docs/theme/README.md`
- `docs/theme/theme-1-frozen.zip`
- `themes/theme-1/README.md`
- `themes/theme-1/theme.css`
- `themes/theme-2/theme.css`
- `themes/theme-2/theme.js`
- `themes/theme-boot.js`
- `themes/themes.json`
- `docs/theme/baseline-theme1/*.png` (10 screenshots of the ORIGINAL UI, used by the Theme 1 pixel check)

### Explore data (owner-edited JSON; some files are written by scripts) (11 files)

- `data/explore/careers.json`
- `data/explore/colleges/README.md`
- `data/explore/courses.json`
- `data/explore/curated.json`
- `data/explore/exams.json`
- `data/explore/explore.settings.json`
- `data/explore/feed/2026-11.json`
- `data/explore/index.json`
- `data/explore/sources.json`
- `data/explore/states.json`
- `data/explore/status.json`

### Explore scripts (Node, run by the owner; never shipped to browsers) (11 files)

- `scripts/explore/blocklist.json`
- `scripts/explore/check-links.mjs`
- `scripts/explore/discover-pib.mjs`
- `scripts/explore/fetch-feeds.mjs`
- `scripts/explore/import-inbox.mjs`
- `scripts/explore/keywords.json`
- `scripts/explore/lib.mjs`
- `scripts/explore/news.mjs`
- `scripts/explore/pib-feed-urls.txt`
- `scripts/explore/update.mjs`
- `scripts/explore/validate.mjs`

### Tests and fixtures (16 files)

- `dev-tests/fixtures/explore/bad-links.xml`
- `dev-tests/fixtures/explore/blocklisted.xml`
- `dev-tests/fixtures/explore/duplicates.xml`
- `dev-tests/fixtures/explore/empty.xml`
- `dev-tests/fixtures/explore/html-title.xml`
- `dev-tests/fixtures/explore/huge-title.xml`
- `dev-tests/fixtures/explore/malformed.xml`
- `dev-tests/fixtures/explore/valid.xml`
- `dev-tests/test-explore-courses.mjs`
- `dev-tests/test-explore-fetcher.mjs`
- `dev-tests/test-explore-logic.mjs`
- `dev-tests/test-explore-news.mjs`
- `dev-tests/test-explore-ui.mjs`
- `dev-tests/test-theme-boot.mjs`
- `dev-tests/theme-compare.py`
- `dev-tests/theme-shots.py`

### Docs (10 files)

- `HANDOVER.md`
- `RUNBOOK.md`
- `docs/explore/BASELINE.md`
- `docs/explore/DATA_CONTRACT.md`
- `docs/explore/END_TO_END_QA_REPORT.md`
- `docs/explore/FINDINGS.md`
- `docs/explore/PIB_FEED_NOTES.md`
- `docs/explore/QA_CHECKLIST.md`
- `docs/explore/QA_SETUP.md`
- `docs/explore/TEST_REPORT.md`

### Repo hygiene / hosting (4 files)

- `.gitignore`
- `.nojekyll`
- `_config.yml`
- `qa-build.json`

Notes:
- `data/explore/feed/2026-11.json`, `index.json` and `status.json` are **written by scripts** (`npm run news`, `explore:update`). On conflict, take the newest and run `npm run explore:validate`.
- `data/explore/colleges/` contains only a README. No college data is shipped (none could be verified).
- `docs/theme/theme-1-frozen.zip` holds the original `css/*.css` and `index.html` from before the theme system. It is the restore point for Theme 1.

### 3.2 Modified files (category B: shared files, merge by hand)

| File | Lines changed | Conflict risk | What this work changed (exact) |
|---|---|---|---|
| `index.html` | 20 | HIGH (everyone edits it) | 5 insertions, see 4.1 |
| `core/state-nav.js` | 17 | HIGH (central router) | 4 hunks in `goStep`, see 4.2 |
| `css/core.css` | 24 | MEDIUM | one block appended at the END of the file, see 4.3 |
| `core/main.js` | 1 | MEDIUM (import list) | one `import './explore-tabs.js';` appended as the LAST import, see 4.4 |
| `package.json` | 13 | MEDIUM | 9 scripts added, 1 chain extended, see 4.5 |
| `i18n/shell/en.json` | 13 | MEDIUM | 9 keys appended, see 4.6 |
| `scripts/gen-sw-precache.py` | 6 | LOW | 2 additions, see 4.7 |
| `README.md`, `planner.md`, `PIB.md` | 2, 1, 1 | LOW | one added line or table row each, see 4.8 |

### 3.3 Generated files that also changed (category C: regenerate, never hand-merge)

| File | Why it changed | Regenerate with |
|---|---|---|
| `core/render-i18n.js` (11 lines) | `SR_STRINGS_EN` is mirrored from the `i18n/*/en.json` shards. 9 new keys were added. **Also:** running the generator corrected one stale entry that already existed in the base: `r_journey: "Journey"` became `"Since first test"` (the shard already said that; the inline literal had drifted). This is a content change not caused by this feature. Keep it, or revert the shard if you disagree. | `python3 scripts/sync-sr-strings-en.py` |
| `sw.js` (45 lines) | `CACHE_VERSION` bump, precache list (now 102 shell files: +`themes/*`, +`core/explore-tabs.js`), Explore data cache, stale-while-revalidate branch | list: `python3 scripts/gen-sw-precache.py`; the other parts are hand changes, see 4.9 |

### 3.4 Deleted

- `CNAME` (the production domain `studin.in`). It was removed ONLY so the QA site could not claim the production domain. **Do NOT carry this deletion into production.** Restore `CNAME` there.

## 4. Exact hunks and merge recipes for the shared files

### 4.1 `index.html` (5 insertions, all additive)

1. `<html lang="en">` becomes `<html lang="en" data-theme-pending>`.
2. Directly before `<link rel="stylesheet" href="css/core.css">`: `<style>html[data-theme-pending] body{visibility:hidden}</style>` (hides the page for at most 1.2 s so the theme can load without a flash).
3. Directly AFTER the last `<link rel="stylesheet" href="css/...">`: `<script src="themes/theme-boot.js"></script>`.
4. As the FIRST child of `<nav id="stepper">`: the `<div class="studin-tabs" role="tablist">` with two buttons (`#tab-insight`, `#tab-explore`).
5. Before `<footer id="footer">`: the first-visit chooser `<div id="studin-welcome">...</div>`; and the empty `<div id="panel-explore" class="panel">`.

Recipe: take the other branch's `index.html` and re-insert these five blocks at the same anchors. If the other branch moved those anchors, keep the order: stylesheet links, then `theme-boot.js`.
Do not reorder: `theme-boot.js` must come AFTER all stylesheet links or the theme will not override them.

### 4.2 `core/state-nav.js` (`goStep`)

1. `import { onStepChanged } from './explore-tabs.js';` added next to the other imports.
2. Guard: `if(isRunComputing()&&step==="scholarship")` becomes `...&&(step==="scholarship"||step==="explore")`.
3. After `APP.currentStep=step;` add `onStepChanged(step);`.
4. `railsCollapseOnThisStep` gets `||step==="explore"`.
5. After the scholarship lazy-load block, a new `if(step==="explore"){ ... await import('../ui/explore/explore-ui.js'); await renderExplore(); ... }` block with a try/catch that writes `srT("explore_load_failed")` into `#panel-explore`.

Recipe: re-apply the five edits to the other branch's `goStep`. If the other branch added its own step (say `"planner"`), add it to the same guard and rails list only if it needs the same behaviour. Do not make `state-nav.js` import any `ui/explore/*` file statically (the import cycle check would fail; the dynamic `import()` is intentional).

### 4.3 `css/core.css` (append only)

One block appended at the very end: `.studin-tabs`, `.studin-tab`, `body.explore-active ...` rules, `#panel-explore`, `.studin-qa-ribbon`, and the `.studin-welcome*` rules (first-visit chooser, black 70 % blurred backdrop).
Recipe: take the other branch's file and paste the block again at the end. No existing line was edited.

### 4.4 `core/main.js`

One line appended last: `import './explore-tabs.js';`
Recipe: keep it LAST, after every other import, because its restore logic waits for the app's own boot `goStep('home')`.

### 4.5 `package.json`

Added scripts: `explore:fetch`, `explore:validate`, `test:explore`, `explore:check-links`, `explore:update`, `explore:discover`, `explore:import`, `news`, `test:theme`. The `check:all` chain was extended with `&& npm run explore:validate && npm run test:explore && npm run test:theme`.
Recipe: union the scripts; rebuild `check:all` as the other branch's chain plus these three. `package-lock.json` is unchanged (no new dependency).

### 4.6 `i18n/shell/en.json`

Nine keys appended at the end: `explore_tab_insight`, `explore_tab_explore`, `explore_tabs_aria`, `explore_load_failed`, `explore_welcome_title`, `explore_welcome_insight`, `explore_welcome_insight_sub`, `explore_welcome_explore`, `explore_welcome_explore_sub`.
Recipe: keep both sets of keys; watch the trailing comma on the last line. Then regenerate `core/render-i18n.js` (3.3). **Other language shards were NOT touched**; the Explore strings are English only by decision. Everything else for Explore is in `i18n/explore/en.json`, loaded lazily and merged into the English fallback table at runtime (it is deliberately outside the `I18N_FEATURES` list and the gap-check groups).

### 4.7 `scripts/gen-sw-precache.py`

(a) after the `css/*.css` glob: add `themes/themes.json`, `themes/theme-boot.js`, `themes/*/theme.css`, `themes/*/theme.js`; (b) a `LAZY_PREFIXES` filter that keeps `ui|bal|dal/explore/`, `i18n/explore/` and `css/explore.css` OUT of the install precache.
Recipe: re-apply both after the file list is built. If the other branch adds its own lazy features, add their prefixes to `LAZY_PREFIXES`.

### 4.8 Docs rows

`README.md` (2 script lines), `planner.md` (1 index-table row dated 2026-11-22), `PIB.md` (1 changelog line `v4.46`). Keep all rows from both branches; order by date. The repo's planner convention requires a row for any change in `core/`, `bal/`, `dal/`: add your own for the merge.

### 4.9 `sw.js` (hand part)

- `CACHE_VERSION`: set higher than both branches (this branch ends at `sia-v12.57`).
- New constants `EXPLORE_DATA_CACHE = 'studin-explore-data-v1'` and `EXPLORE_MONTHS_KEPT = 3`.
- `activate` cleanup filter: `.filter(k => k !== CACHE_NAME && k !== EXPLORE_DATA_CACHE)`.
- New functions `trimExploreMonths` and `exploreStaleWhileRevalidate`, and, at the top of the `fetch` listener, a branch for `SCOPE + 'data/explore/'` `.json` GET requests.
Recipe: start from the other branch's `sw.js`, re-add these four pieces, then run `python3 scripts/gen-sw-precache.py` for the file list and `--check` to confirm.

## 5. Contracts the merged code must keep (merge breakers)

**Behaviour**
- Explore code is lazy. Only `core/explore-tabs.js` is eager. A merge must not add static imports of `ui/explore/*`, `bal/explore/*`, `dal/explore/*` to any eager file.
- `core/explore-tabs.js` talks to `goStep` only through `core/ports.js` (`port('goStep')`) and is called from `goStep` via `onStepChanged`. The Insight screens must keep working with Explore never opened.
- Hash routing: only `#insight` and `#explore`.
- Layer rules (`npm run check:layers`): no DOM, jQuery, toast, navigation, `localStorage` in `bal/`. `dal/explore` is the only place that touches `localStorage` for Explore.
- Explore UI builds nodes with `createElement` and `textContent` only. A test fails on `innerHTML`, `insertAdjacentHTML`, `outerHTML`, `document.write`, `eval`, iframes in `ui|bal|dal/explore`.
- Links out only `https`, from allow-listed hosts (`data/explore/exams.json` `hosts`, `sources.json` `domains`), with `target="_blank" rel="noopener noreferrer"`.

**Storage keys added (UI preferences only, never student data):** `studin.explore.tab.v1`, `studin.explore.welcome.v1`, `studin.explore.prefs.v1`, `si-theme-preview` (sessionStorage). Record them in the localStorage exceptions list of `PIB.md` if the other branch keeps such a list.

**DOM hooks other code depends on**
- `#stepper > .studin-tabs`, `.studin-tab` (`data-tab`), `#panel-explore`, `#studin-welcome`, `body.explore-active`.
- Theme 2 depends on these existing hooks in the base UI: `#topbar`, `#topbar .logo`, `#stepper`, `.step-item.active`, `#shell-panel-start`, `#shell-panel-end`, `.shell-panel-title`, `.bucket-row`, `.bucket-label`, `.bucket-desc`, `.bucket-icon`, `.card`, `.kpi-card`, `.student-card`, `.btn`. **If the other branch renames or restructures any of these, Theme 2 will silently break while Theme 1 stays fine.** Either keep the hooks or update `themes/theme-2/theme.css` and `theme.js`.

**CSP:** the app's `connect-src 'self'` is relied on for same-origin `data/explore/*.json`. No CSP change was made. Do not add inline scripts (the theme loader is an external file for that reason).

## 6. Themes: how to merge safely

- `themes/themes.json` field `"active"` selects the look. It is `theme-2` on this branch. **For production, set it to `theme-1` until the owner approves Theme 2.**
- A new look is a new folder `themes/theme-N/` plus one entry in `themes.json`. Never edit `css/` to restyle.
- If the other branch changes the look of ANY of these screens, the Theme 1 baseline images are no longer valid for that screen: Home, dashboard (light, dark, phone), Setup, Sample Files, About, FAQ. Re-baseline deliberately: run `python3 dev-tests/theme-shots.py docs/theme/baseline-theme1` against the **pre-merge integration branch with Theme 1 active**, commit the new images, and say so in the merge commit. Do not re-baseline to hide a regression.

## 7. Known items to decide after the merge (not bugs introduced by the merge)

1. **Three different counts** for one idea on the dashboard: "Needs support 0", "Who Needs Help 24 found", "Alerts 30". Needs one definition. Unchanged by this work.
2. **Baseline failures in the original** (still failing, not touched): `npm run check:cycles` (a 10-file import cycle through `core/state-nav.js`, `core/vs-shell.js`, `ui/common/render-*.js` and others) and `npm run test:smart-plan` (`window is not defined` when `core/render-i18n.js` is imported under plain Node). The merge must not make either worse. Compare the cycle list with the original: it must be identical.
3. **News is hidden** (`data/explore/explore.settings.json` `showNews:false`). Its code is intact. PIB blocks scripted access (HTTP 403), so the news pipeline is manual (`npm run news`).
4. **Colleges panel has no data.** College lists are added per state under `data/explore/colleges/` (schema in its README). Until then the panel links to AISHE, NIRF, NMC, AICTE and UGC.
5. `ui/explore/career-bible.js` and `bal/explore/bible-logic.js` are no longer used by the UI (the Career path explorer replaced the tree). They are kept, with tests, for rollback. Delete in a later cleanup.
6. `data/explore/exams.json` URLs were written without internet access and have never been verified live. The daily link check (`npm run explore:check-links`, run from the owner's machine) flags wrong ones.
7. Explore text is English only. Other languages need translation after the English text is frozen.

## 8. Verification checklist (run after the merge, in this order)

```bash
npm ci
python3 scripts/sync-sr-strings-en.py          # regenerate SR_STRINGS_EN
python3 scripts/gen-sw-precache.py             # regenerate the precache list
python3 scripts/gen-sw-precache.py --check     # must say "up to date"
npm run check:layers                           # must pass
npm run lint:i18n                              # must pass
npm run explore:validate                       # must print PASS
npm run test:explore                           # 5 suites, every line "0 failed"
npm run test:theme                             # 12 passed, 0 failed
npm run test:engine && npm run test:completeness && npm run test:report-views   # original tests, must still pass
python3 scripts/check-import-cycles.py         # fails in the base too: the printed cycle list must be IDENTICAL to the base's
```
Expected counts at handover (they grow if tests are added): fetcher 49, logic 67, courses/links 66, news 8, UI 22, theme 12.

**Theme 1 pixel check** (needs `pip install playwright pillow`, `npx playwright install chromium`, `npm ci`, and `npm install gsap@3.12.4 --prefix /tmp/gs` so analysis runs offline):
```bash
python3 -m http.server 8000 &
python3 dev-tests/theme-shots.py /tmp/check theme-1
python3 dev-tests/theme-compare.py docs/theme/baseline-theme1 /tmp/check   # must print ALL IDENTICAL
```

**Manual smoke test (5 minutes)**
1. Fresh private window: the intro slider and video may show first; then the "Where do you want to start?" chooser. Choose each option.
2. Insight: upload a sample (Sample Files, Try Now, Run Analysis). The dashboard works exactly as before.
3. Explore: Career path: After 10th, Go, Science PCB, MBBS; the ladder shows MD/MS then DM/MCh; choose a state in the Colleges panel (links to official lists appear). Search "pilot" and open a result.
4. Courses tab: stream radio buttons change the count.
5. Switch language in the header: Explore follows it.
6. Back button and reload keep the right tab. `?theme=theme-1` and `?theme=theme-2` both load; `?theme=reset` clears.
7. Offline after one visit: Insight loads; Explore loads only after it has been opened once online.

## 9. Deployment notes

- QA site is GitHub Pages deployed from the `main` branch root (branch deploy). No GitHub Actions are needed or present in this tree (they were removed on purpose).
- `.nojekyll` and `_config.yml` stop Jekyll from choking on `{` in the Markdown files. Keep both.
- `qa-build.json` makes the QA ribbon and placeholder items appear on a QA host only. Production ignores it (the app checks `window.APP_CONFIG.env`).
- **Production checklist:** keep `CNAME`; set `themes/themes.json` to `theme-1` (or leave `theme-2` if approved); decide whether to ship `qa-build.json`; run `npm run news -- --clear-placeholders` so sample items are gone.

## 10. Rollback

- Whole feature off, no code change: in `data/explore/explore.settings.json` set `showCareerPath`, `showCourses` and `showNews` to `false` (the Explore tab would be empty; to remove the tab, delete the `.studin-tabs` block in `index.html`).
- Theme off: set `"active": "theme-1"` in `themes/themes.json`.
- Full revert: restore the base files listed in 3.2 from `git`, delete the added files in 3.1, restore `CNAME` if needed. `docs/theme/theme-1-frozen.zip` restores the original `css/` and `index.html`.

## 11. Ownership map (who edits what)

| Area | Edited by | Not for |
|---|---|---|
| `data/explore/*.json` content | owner (hand or `npm run news`) | merge agents (never reformat) |
| `themes/theme-N/` | owner / designer | feature code |
| `ui|bal|dal/explore/`, `core/explore-tabs.js` | developers | theme folders |
| `css/` base files | feature developers, only for new features; never for a new look | themes |
