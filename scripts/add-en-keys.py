#!/usr/bin/env python3
"""Add keys to ONE shard's en.json only (no other locales; translation is a later pass), then regen SR_STRINGS_EN.
usage: add-en-keys.py <shard> <keys.json>"""
import json, subprocess, sys, os
shard, kf = sys.argv[1], sys.argv[2]
new = json.load(open(kf, encoding='utf-8'))
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
f = os.path.join(root, 'i18n', shard, 'en.json')
raw = open(f, encoding='utf-8').read(); d = json.loads(raw)
added = 0
for k, v in new.items():
    if k not in d: d[k] = v; added += 1
    elif d[k] != v: d[k] = v; added += 1
open(f, 'w', encoding='utf-8').write(json.dumps(d, ensure_ascii=False, indent=2) + ("\n" if raw.endswith("\n") else ""))
print('en keys written:', added)
subprocess.run([sys.executable, os.path.join(root, 'scripts', 'sync-sr-strings-en.py')], check=True)
