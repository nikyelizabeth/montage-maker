# UX-video-layout-proportions
Agent: claude
Result: done

## What
- `DEFAULT_ADVANCED_LAYOUT` (src/shared/types.ts): left 300, right 340, bottom 360 (about 42 % of the 900 px window). Used for the Advanced default, `normalizeLayout` fallback (main/settings.ts, shared/layoutPrefs.ts), Restore workspace, region reset, and the Video Studio / Editing built-in presets. Quick keeps `DEFAULT_MODE_LAYOUT` (untouched).
- styles.css: `.region` 10 px radius + 1 px border; `.region-head h2` caps 10 px, +0.6 tracking.
- Splitters and persisted sizes unchanged; profiles with saved sizes keep them (Restore workspace applies the new ones).

## Evidence
- typecheck ok; full `npm test` run once: 2855/2857 pass, the one failure (workspacePreset Video Studio == Editing layout) fixed by updating both presets; re-run workspacePreset+studioNav+qaFixes162 30/30 pass. (The count of 2857 vs 2856 earlier includes that single test.) build ok.
- Harness ux-video-fidelity-shot.mjs PASS (after build), ux-video-sidebyside.mjs PASS: planning/reports/fidelity/video-advanced.png recomposed.
- FIDELITY-GATE.md Video checklist: layout proportions PASS; content (thumbnail grid, colour-banded track headers, filmstrips) and mixer drawer still MISSING (3444c7 etc.).

## Deviations
- Full npm test was not re-run after the last preset fix; only the failing file plus neighbours.
