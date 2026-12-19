#!/usr/bin/env python3
"""Compare two folders of screenshots pixel by pixel.  python3 dev-tests/theme-compare.py <baseline> <new>
Exit 0 only if every screenshot is identical."""
import sys, os
from PIL import Image, ImageChops
a, b = sys.argv[1], sys.argv[2]; bad = 0
for f in sorted(os.listdir(a)):
    if not f.endswith('.png'): continue
    if not os.path.exists(os.path.join(b, f)): print('MISSING', f); bad += 1; continue
    x = Image.open(os.path.join(a, f)).convert('RGB'); y = Image.open(os.path.join(b, f)).convert('RGB')
    if x.size != y.size: print('SIZE', f, x.size, y.size); bad += 1; continue
    bbox = ImageChops.difference(x, y).getbbox()
    n = 0 if not bbox else sum(1 for p in ImageChops.difference(x, y).convert('L').getdata() if p > 8)
    print(('SAME ' if n == 0 else 'DIFF ') + f + ('' if n == 0 else f'  ({n} pixels differ)')); bad += (n > 0)
print('ALL IDENTICAL' if not bad else f'{bad} screen(s) differ'); sys.exit(1 if bad else 0)
