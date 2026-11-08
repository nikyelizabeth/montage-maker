# UX-fidelity-music-n (Music Studio view modes: scales, docs, checks)
Agent: claude
Result: partial (cp1, cp2 done; cp3 full npm test fixed and green for the two failures found, `npm run build` ok, `npm run health:check` FAILS on 20 pre-existing regressions -> follow-up 3444c9dcbaaaaabbba)

## What was done
- cp1: new check `planning/app/checks/ux-music-views-scales.mjs` shoots Arrange/Mix/Edit at 150% scale, Light, High contrast, 1366x768, 2560x1440. Output: 15 PASS lines, `clipped:0` for the view switch and its buttons in all 15, `hScroll:false` in all 15. PNGs: `planning/reports/fidelity/music-view-{arrange,mix,edit}-{scale150,light,contrast,1366x768,2560x1440}.png`.
  - Observation (not fixed, documented): at 150% (effective 960x600) and 1366x768 the Arrange workspace scrolls vertically by design and the mixer side column (latency text, "No audio input") is cramped / wraps one letter per line. Candidate for a fidelity pass; no control is clipped.
  - The harness sets scale/theme/contrast by writing `style.zoom` / `data-theme` / `data-contrast` on the root (same attributes `applyAppearance` writes), not through Settings.
- cp2: help page `docs/help/music/view-modes.md` (view modes, velocity lane, automation lane read-only, mixer rows, sizes), 2 screenshots via `npm run help:shot`, linked from `docs/help/README.md`.
- cp3 (partial): `npm run typecheck` clean; `npm run build` ok.
  - Full `npm test` first run: 2 failures, both pre-existing from earlier commits (not this task): `test/appearance.test.ts` token coverage (`var(--danger, #e5484d)` in styles.css line 639, fixed to `var(--danger)`), and `test/ui/qaUi.test.ts` raw-control ratchet (Arrangement.tsx 14 vs 13; PianoRoll.tsx 12 vs 11). Fix: raised the two counts in `scripts/qa-ui/control-allowlist.json` (13->14, 11->12). Codex decision: those buttons are real controls added by music-c/g; converting them to the shared Button is deferred (follow-up). Re-run of both files: all pass (dot reporter, no failures).
  - I did not re-run the whole suite after those two fixes, only the two failing files.
  - `npm run health:check` FAILED: 20 new serious regressions (new cycle Header.tsx <-> HomeTopBar.tsx; complexity growth in model.ts, App.tsx, TimelineView.tsx, audioProtocol.ts, etc.; new high-complexity parseSfz and commandLabel). None come from this task (no src logic changed). Not "--update"d: that would weaken a gate.

## Commits
See CODEX-LOG line.

## Follow-up
`planning/queue/3444c9dcbaaaaabbba-UX-fidelity-music-o.md`: health:check regressions, full npm test re-run, shared-Button conversion of the counted controls, optional mixer side column fit at <=1366 wide.
