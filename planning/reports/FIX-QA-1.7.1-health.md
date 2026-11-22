# FIX-QA-1.7.1-health

Agent: Claude
Result: done

## What / why
`npm run health:check` reported 3 new serious regressions in QA-1.7.1. The metric counts cyclomatic complexity per function with nested functions counted separately, so the fix moves JSX branches (not just closures) into separate functions/components. No behaviour change, no baseline refresh.

- `MediaPlayer.tsx`: "Edit in Image Studio" menu item moved to `EditInImageStudioItem` (gating `flag && !detached && kind === 'image'` now lives inside it). MediaPlayer#1 63 -> below 59 (no longer listed).
- `App.tsx`: new `mediaToolPages()` and `appShellPagesRest()` slices of the page switch; duplicated "from Library" picker extracted as `pickSplitSource(title)`. appShellPages#1 no longer listed.
- `LiveWorkspace.tsx`: face-model status/download moved to `live/useFaceModel.ts`; `CountdownSlider` and `TemplateNote` components. LiveWorkspace#1 no longer listed.
- `test/image-studio.test.ts`: the source-text assertion for the player entry now matches the extracted component (same gating asserted).
- `docs/MAP.md` regenerated.

## Evidence
- `npm run typecheck`: clean.
- `npm run health:check`: "52 high-complexity functions (baseline 56) ... Health check OK: no new serious regression".
- `npm test`: tests 6861, pass 6849, fail 0, cancelled 0 (rest skipped).
- `npm run docs:map:check`: "docs/MAP.md is current."
- Not run: in-app harness (no visual change; structural extraction only).

## Notes
- A first full run failed one source-text test (image-studio) and, once the helper sat between MediaPlayer's doc comment and the function, the same test pinned the old text; fixed as above.
- Working tree had many unrelated dirty planning/ files on entry (screenshots, checks, CODEX-TASK header); not committed.
