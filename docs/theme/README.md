# Themes (owner only)

Switch the whole app: edit `themes/themes.json` and change `"active"` (`theme-1` or `theme-2`), commit, push.
Preview without changing it: open the site with `?theme=theme-1` or `?theme=theme-2` (`?theme=reset` clears it). Per browser tab.

- **Theme 1** = original look. The base `css/` files and `index.html` ARE Theme 1; `themes/theme-1/theme.css` is empty on purpose.
- **Theme 2** = proposed look, `themes/theme-2/theme.css`, loaded on top of the base. Colours, type, spacing, arrangement. Never features.
- Safety: `docs/theme/baseline-theme1/` (10 screenshots of the original), `docs/theme/theme-1-frozen.zip` (original css + index.html).
- Check Theme 1 is untouched after any change:
  `python3 dev-tests/theme-shots.py /tmp/check theme-1 && python3 dev-tests/theme-compare.py docs/theme/baseline-theme1 /tmp/check` must print ALL IDENTICAL.
- Never put Theme 2 rules in `css/`. A new look = a new `themes/theme-N/` folder plus a line in `themes.json`.
- Give Git a safety tag once: `git tag theme-1-baseline && git push origin theme-1-baseline`.

## Theme 2 contents (pass 2)
- `themes/theme-2/theme.css`: surfaces, rails, step pills, cards, dashboard left list as plain boxes (no descriptions or icons).
- `themes/theme-2/theme.js`: moves the Insight | Explore switch into the top bar, so one row holds logo, name, switch, country, language, theme. In Explore the top bar stays and the second row is hidden.
- Explore page itself is theme-neutral (css/explore.css), so both themes get the Career path explorer.
