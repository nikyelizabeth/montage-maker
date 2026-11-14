# SEC-import-remove-original-ui-check
Agent: Claude
Result: done

## What
Real-app harness check of the **Originals** box in Library > Import, in all seven themes, plus real screenshots in the help page.

## Check
`planning/app/checks/sec-import-remove-original-ui.mjs` (`npm run build` first). One fresh app per theme with isolated data under %TEMP% (settings seeded: Mirage, Studio, Hardware, Light, Gray, Pink, Mirage + high contrast). It creates a Library, drops a synthetic in-memory file on the Library to open the Import dialog (nothing is imported; no real file is touched), ticks the option and measures: theme actually applied (`data-skin` / `data-contrast`), warning visible, no control outside the dialog, contrast of the warning text, two radios present.

Output (verbatim):
```
PASS mirage: ... {"skin":"mirage","warnShown":true,"clipped":0,"contrast":14.21,"radios":2}
PASS studio: ... {"skin":"studio","clipped":0,"contrast":14.5}
PASS hardware: ... {"skin":"hardware","clipped":0,"contrast":15.59}
PASS light: ... {"theme":"light","skin":"light","clipped":0,"contrast":16.66}
PASS gray: ... {"skin":"gray","clipped":0,"contrast":10.24}
PASS pink: ... {"skin":"pink","clipped":0,"contrast":14.68}
PASS high-contrast: ... {"contrastAttr":"high","clipped":0,"contrast":19.75}
{"failed":[]}
```
`npm run typecheck`: clean.

I read the Light and High-contrast screenshots: warning readable, checkbox/radios and Cancel visible, nothing clipped. Shots: `planning/app/shots/sec-import-remove-original-<theme>.png` (7 files).

## Help
Three shots (Mirage, Light, high contrast) copied with `npm run help:shot` to `docs/help/library/images/import-remove-original-*.png` and referenced in `docs/help/library/import-and-remove-original.md`; the "not yet captured" line is gone.

## Not done
- Checkpoint 3 (optional in-app proof with a temp file): the removal logic is covered by the parent's unit test (remove-original 5/5); not repeated in the app.
- Note: the first attempt tried `window.api.appearance.apply` to switch themes; it does not restyle the editor window (settings drive it), hence relaunching per theme.
- Full `npm test` not run (no source change; CSS/TSX untouched).

## Manager: delete
- `planning/app/checks/sec-import-remove-original-ui-probe.mjs` (scratch probe, untracked; I could not remove it).

## Deviations
None. Result: done
