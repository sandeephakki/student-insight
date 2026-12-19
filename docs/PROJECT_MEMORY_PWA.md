# StudIn (free PWA) — project memory
Updated 2026-12-07. Purpose: everything decided so far, for a future session. Companion: StudIn Pro `docs/PROJECT_MEMORY_TAURI.md`.

## What it is
Free browser app (GitHub Pages, domain studin.in). Teacher uploads an Excel marks file, sees class/student analysis. Excel is the database. No login, no roles, no cloud, no telemetry. Vanilla ES modules, layers `core/ ui/ bal/ dal/` (bal = no DOM; checked by `npm run check:layers`; import cycles checked).

## Owner rules (still in force)
- ONE RULE (planner.md): free behaviour must not change unless the owner approves. Free-visible changes in the Pro work were approved 2026-12.
- Owner delegates ("go"). Terse replies. Evidence labels PASS / FAIL / BLOCKED / NOT RUN.
- No alert/confirm/prompt. English i18n keys only until the project is fully ready; translate 16 languages at the END. Placeholders `{{n}}`. Add keys with `python3 scripts/add-en-keys.py shell <json>` then `python3 scripts/sync-sr-strings-en.py`.
- After adding or moving frontend files run `python3 scripts/gen-sw-precache.py`; `check:sw` enforces it.
- Micro-unit rule: same feature code once, callable with parameters; index in `ui/units/units.json`.
- Deliverable: always FULL project zip (no node_modules/dist/.git). Never commit, never push a `v*` tag, no `npm audit fix --force`.
- Licensing is deferred (Pro only). Latest working versions of open-source libs always.
- Long jobs: `setsid nohup ... & disown` and poll (shell times out at 120 s).

## Built since the original (v4.7.0)
- Teacher Pack (hidden feature): PWA opens an encrypted `.studinpack` made by Pro, gives analysis for the teacher's classes plus a mobile-friendly Marks & Remarks screen; save writes back the same file (`sealWithKit` keeps both key slots, fresh nonce). Format 2 ("SIPK" v2): two password slots (teacher and admin universal), PBKDF2-SHA256 600000, AES-GCM. Format 1 still opens. Drafts kept in IndexedDB encrypted, resume + ask-to-clear. File names carry a date-time stamp. SPEC: Pro `docs/teacher-pack/SPEC.md`. Sample: `dev-tests/fixtures/sample-asha-class7.studinpack` (teacher `Sample-Teacher-123`, admin `Sample-Admin-456`).
- SheetJS risk-free: patched 0.20.3 (`@e965/xlsx`) is loaded first and saved as `XLSX_SAFE`; ALL reads of user workbooks go through `core/xlsx-reader.js` (25 MB cap, no styles, no VBA, no fallback). The styled `xlsx-js-style` only writes. Test: `npm run test:xlsx-reader`.
- jsPDF 4.2.1 pinned with SRI.
- Explore (Career path, Courses, hidden News), first-visit chooser, owner-only theme system (merged v6 from MERGE_PLAN.md). Explore is lazy-loaded and English-only (`ENGLISH_ONLY` in `scripts/i18n-gap-check.py`).

## Themes
- `themes/themes.json` field `active` picks the look (owner setting). Theme 1 = original `css/` + `index.html`, frozen (`docs/theme/theme-1-frozen.zip`, pixel baseline `docs/theme/baseline-theme1`). Theme 2 lives ONLY in `themes/theme-2/`. Preview: `?theme=theme-1|theme-2|reset`.
- Theme 2 design source: four mockups (Home, Results after Run Analysis, Careers/Explorer, Help menu). Palette: ink #1d1d1f, page #f5f5f7, brand green #0F5C4E, mint #E8F1EE / #7FC4B3, navy #12204A header gradient, font Inter. Layout: top bar (logo + Insight/Careers tabs, language, Help), left rail, centre, right rail, navy footer.
- Same idea is to be repeated in Pro (desktop only, no mobile).

## Checks
`npm run check:all` (cycles, layers, sw, i18n, engine, completeness, explore, theme, xlsx-reader, pack-crypto, ...). Known base failures noted in MERGE_PLAN.md section 7.

## Open
- Theme 2 build and all-screen-size test. Translations at the end. Theme 1 pixel check not re-run after the merge.

## Update 2026-12-08
- Theme 2 is the ACTIVE theme (themes/themes.json). Theme 1 is still previewable with ?theme=theme-1 and its baselines are unchanged (docs/theme/baseline-theme1).
- Theme 2 = mockup layout and wording: minimal Home, Help menu, Recent files empty state (left rail), "Made by Sandeep Hakki, for teachers." footer, Inter font bundled in themes/theme-2/fonts (OFL, no internet). All Theme 2 wording is in i18n/shell/en.json under t2_* keys (English only until the translation pass).
- Hard-coded strings moved to en keys: smart-engine, smart-query-v2, render-core (smart_no_*, dash_no_corr_pairs). Sample/data labels (Class 4, question types) stay data, not UI text.
- Known: app fetches api.qrserver.com (QR image) and img.youtube.com (video thumbnails) from the browser. Check against the "no third party" rule before release.
