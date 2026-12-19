# Theme 1 (original look, frozen)

The base `css/` files plus `index.html` are Theme 1. This folder's `theme.css` is empty on purpose.

Safeguards:
- Screenshots of every key screen: `docs/theme/baseline-theme1/`.
- A frozen copy of `css/` and `index.html` as they were before the theme system: `docs/theme/theme-1-frozen.zip`.
- Git tag to create once: `git tag theme-1-baseline && git push origin theme-1-baseline`.
- Check that Theme 1 still matches the screenshots: `python3 dev-tests/theme-shots.py /tmp/check theme-1` then `python3 dev-tests/theme-compare.py docs/theme/baseline-theme1 /tmp/check`.
