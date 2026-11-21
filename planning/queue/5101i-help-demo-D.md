# Task: 1.8.7 slice D - help, COVERAGE and demo integration audit (M87-help-demo-D)

Status: queued
Model: haiku
Id: M87-help-demo-D
Release: 1.8.7
Lane: A
Size: small
Depends: M87-debt-D
Owns: docs/help/, docs/journeys/, src/shared/ i18n catalogs, demo fixtures, test/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicInstrumentPreset.test.ts; npm test and npm run build once before the last commit
Output: commit sha(s), report with harness output, pseudo-locale and screenshot paths

Preservation: PQ-3, PQ-4, PQ-7, HD-1, HD-2. Binding acceptance: planning/roadmap/drafts/1.8.7/508059-help-demo-D.md lines 16-37 and 00-overview.md lines 31-41 and docs/help/COVERAGE.md.

## Goal and acceptance
Reconcile help, COVERAGE, contextual F1 links and translated strings for slice D, including the import help. The generated or licence-recorded demo opens as a copy. Done when a real harness run follows the new J1 import workflow, saves, closes, reopens and exports without a workaround, screenshots match, pseudo-locale at 1280x800 and 4K is readable, and every newly possible stage has a fixture tutorial. Deferred AE-2 features are documented as deferred, not as shipped.

Journey: J1 (SW-5 import).

## Numbered checkpoints
1. Audit COVERAGE and F1 links for slice D. Done when missing entries are listed.
2. Fill help, i18n and tutorial fixtures; state AE-2 as deferred. Done when typecheck and tests pass with output quoted.
3. Harness run and pseudo-locale check; commit `1.8.7 music: M87-help-demo-D ... (Claude)`. Update STATE first.

## Manager decisions
- Do not promote. Status stays queued until the runner promotes it.
- No mocked screenshots; the demo always opens as a copy.
