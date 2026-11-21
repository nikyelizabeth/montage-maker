# Task: 1.8.7 slice D - DAW import dialog and report (M87-daw-ui)

Status: queued
Model: haiku
Id: M87-daw-ui
Release: 1.8.7
Lane: A
Size: small
Depends: M87-daw-apply
Owns: src/renderer/src/components/ music panels, src/renderer/src/store/ music bindings, src/shared/music/, test/, docs/help/, docs/journeys/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicInstrumentPreset.test.ts; npm test and npm run build once before the last commit
Output: commit sha(s), report with import round-trip output, screenshot paths

Preservation: SW-5. Binding acceptance: planning/roadmap/drafts/1.8.7/508054-daw-ui.md lines 16-37 and 00-overview.md lines 31-41 and docs/spec/ux-guidelines.md.

## Goal and acceptance
Import dialog and report with the exact supported subset and fidelity warnings, an accessible mapping preview, and source-preserving confirmation. Done when actual .als and stems-plus-MIDI fixtures import, save, reopen and export; every unmapped feature appears in the report; nothing claims full Ableton, FL or Logic fidelity; and help, a tutorial and real screenshots ship.

Journey: J1 (SW-5).

## Numbered checkpoints
1. Audit the existing dialog patterns and the report model. Done when the report fields are listed.
2. Build the dialog and report on shared components with the accessible table. Done when typecheck and music tests pass with output quoted.
3. Harness import, save, reopen, export; help, tutorial, screenshots. Commit `1.8.7 music: M87-daw-ui ... (Claude)`. Update STATE first.

## Manager decisions
- Do not promote. Status stays queued until the runner promotes it.
- Fidelity warnings are shown before confirm; no full-fidelity claims.
- No mocked screenshots.
