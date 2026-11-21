# Task: 1.8.7 slice B - help, COVERAGE and demo integration audit (M87-help-demo-B)

Status: queued
Model: haiku
Id: M87-help-demo-B
Release: 1.8.7
Lane: A
Size: small
Depends: M87-debt-B
Owns: docs/help/, docs/journeys/, src/shared/ i18n catalogs, demo fixtures, test/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicInstrumentPreset.test.ts; npm test and npm run build once before the last commit
Output: commit sha(s), report with harness output, pseudo-locale and screenshot paths

Preservation: PQ-3, PQ-4, PQ-7, HD-1, HD-2. Binding acceptance: planning/roadmap/drafts/1.8.7/508030-help-demo-B.md lines 16-37 and 00-overview.md lines 31-41 and docs/help/COVERAGE.md.

## Goal and acceptance
Reconcile feature help, COVERAGE, contextual F1 links and translated strings for slice B. Generated or licence-recorded demo opens as a copy. Done when a real harness run follows the new J1 workflow, saves, closes, reopens and exports without a workaround, screenshots match, pseudo-locale at 1280x800 and 4K is readable, and every newly possible stage has a fixture tutorial.

Journey: J1 (integration audit).

## Numbered checkpoints
1. Audit docs/help/COVERAGE.md and the F1 links for the slice B features. Done when the missing entries are listed in the report.
2. Fill the missing help, i18n strings and tutorial fixture entries. Done when typecheck and tests pass with output quoted.
3. Harness J1 run and pseudo-locale check at 1280x800 and 4K; commit `1.8.7 music: M87-help-demo-B ... (Claude)`. Update STATE first.

## Manager decisions
- Do not promote. Status stays queued until the runner promotes it.
- Demo content is generated or licence-recorded; the demo always opens as a copy.
- No mocked screenshots.
