# StudIn free PWA — rules for any AI working here

This app is FROZEN. Bug fixes only; no new features, no behaviour change for free Excel users unless the owner approves in the message. New work goes to StudIn Pro and the Teacher Pack. Overview for the owner: StudIn_Product_Bible.docx (kept with the Pro repo).

- No cloud, no login, no telemetry. The QR (api.qrserver.com) and YouTube thumbnail fetches stay as they are by the owner's decision.
- Pack-only code (`bal/teacher-pack`, `ui/teacher-pack`, strengths, attendance card, pack bottom bar) shows only while a pack is open (`body.tp-open`). Free users must never see it.
- Strings: English keys only (`python3 scripts/add-en-keys.py common <json>`, then `python3 scripts/sync-sr-strings-en.py`). Translate last.
- Many files are shared with StudIn Pro. `diff` before copying either way; they differ on purpose.
- After frontend changes: `python3 scripts/gen-sw-precache.py`, then `npm run check:all`. Say what passed, failed and was not run.
- Short answers to the owner: one line, then a decision with options.

## Printed reports must survive a black-and-white printer
Many schools have no colour printer. Every PDF or printable page keeps text as the hero: dark text on white or a very light tint, thin coloured rules for accent, never a dark filled header or block. Colour may add meaning but nothing may depend on it. A4 always (timetables landscape).
