# Task: 1.8.7 slice C - vocal routing in the Inspector (M87-vocal-ui)

Status: queued
Model: haiku
Id: M87-vocal-ui
Release: 1.8.7
Lane: A
Size: small
Depends: M87-sound-design-sendto
Owns: src/renderer/src/components/ music panels, src/renderer/src/store/ music bindings, src/shared/music/, test/, docs/help/, docs/journeys/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicInstrumentPreset.test.ts; npm test and npm run build once before the last commit
Output: commit sha(s), report with harness output, screenshot paths

Preservation: MS-8. Binding acceptance: planning/roadmap/drafts/1.8.7/508044-vocal-ui.md lines 16-37 and 00-overview.md lines 31-41 and docs/spec/ux-guidelines.md.

## Goal and acceptance
Expose truthful harmonizer and chord source, doubler and vocoder routing in the shared Inspector. Done when keyboard set, bypass, automate, undo, save and reopen work, a real vocal fixture renders, missing dependencies stay hidden or are clearly unavailable, and the help and real screenshots describe the limits.

Journey: J3 (MS-8); preserves every passing journey.

## Numbered checkpoints
1. Audit the Inspector sections and store bindings for the three vocal effects. Record the unavailable-dependency states. Done when recorded.
2. Add the routing controls on shared components with keyboard support. Done when typecheck and music tests pass with output quoted.
3. Real harness check of set, bypass, undo, save, reopen; help and screenshots. Commit `1.8.7 music: M87-vocal-ui ... (Claude)`. Update STATE first.

## Manager decisions
- Do not promote. Status stays queued until the runner promotes it.
- Unavailable dependencies are shown as unavailable, never as working controls.
- No mocked screenshots.
