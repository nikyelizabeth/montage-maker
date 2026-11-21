# Task: 1.8.7 slice B - instrument browser for new synths (M87-instrument-browser)

Status: queued
Model: haiku
Id: M87-instrument-browser
Release: 1.8.7
Lane: A
Size: small
Depends: M87-ep-organ-strings
Owns: src/renderer/src/components/ music panels, src/renderer/src/store/ music bindings, src/shared/music/, test/, docs/help/, docs/journeys/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicInstrumentPreset.test.ts; npm test and npm run build once before the last commit
Output: commit sha(s), report with harness output, screenshot paths

Preservation: MS-3. Binding acceptance: planning/roadmap/drafts/1.8.7/508023-instrument-browser.md lines 16-37 and 00-overview.md lines 31-41 and docs/spec/ux-guidelines.md.

## Goal and acceptance
Extend the current preset browser and Inspector for wavetable, FM, granular, and EP/organ/strings. Done when load, edit, save, reopen, automation and missing or unknown preset behaviour pass through the real app; help, screenshots and licence labels are accurate.

Journey: J1 (MS-3); MS-8 and MS-9 also J3 and J4; infrastructure preserves every passing journey.

## Numbered checkpoints
1. Audit the current preset browser and Inspector components and the bindings in the store. Record touched components and the unknown-preset path. Done when recorded in the report.
2. Add the browser entries and Inspector controls reusing shared components and tokens. Done when typecheck and the two music test files pass with output quoted.
3. Real harness check (1-2 checks only): load, edit, save, reopen. Help page and screenshots; licence labels checked against docs/DEPENDENCIES.md. Commit `1.8.7 music: M87-instrument-browser ... (Claude)`. Update STATE first.

## Manager decisions
- Do not promote. Status stays queued until the runner promotes it.
- Use shared components and design tokens; keyboard path required; new strings through i18n.
- No mocked screenshots.
