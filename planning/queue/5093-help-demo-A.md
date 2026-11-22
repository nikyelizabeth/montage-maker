# Task: 1.8.7 slice A - help, demo and i18n integration (M87-help-demo-A)

Status: queued
Model: haiku
Id: M87-help-demo-A
Release: 1.8.7
Lane: A
Size: small
Depends: M87-debt-A
Owns: docs/help/, docs/journeys/, src/shared/ i18n catalogs, demo fixtures, test/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts; help coverage check (docs/help/COVERAGE.md); npm run journeys for J1
Output: commit sha, report with screenshot paths and journey status

Preservation: HD-1 HD-2 (help and tutorials per newly possible stage).
Binding acceptance: planning/roadmap/drafts/1.8.7/508003-delay-reverb.md lines 26-38.

## Goal and acceptance
Reconcile feature help, docs/help/COVERAGE.md, contextual F1 links and translated strings for this slice; the demo opens as a copy. Done when the real harness follows the new J1 workflow, saves/closes/reopens/exports without a workaround, screenshots match, pseudo-locale at 1280x800 and 4K is readable, and every newly possible stage has a fixture tutorial.

Journey: J1 (new stages: effects, racks, MIDI FX).

## Numbered checkpoints
1. Audit docs/help/COVERAGE.md for the new features; list gaps. Done when the gap list is in the report.
2. Fill the gaps: help pages, F1 links, i18n keys, one fixture tutorial per new stage. Done when the coverage check passes.
3. Run the J1 harness walk (`npm run journeys`, or `planning/hw.ps1 check <check>`), record the output; commit `1.8.7 music: M87-help-demo-A ... (Claude)`. Update STATE first.

## Manager decisions
- Demo projects are opened as copies; never write to the shared fixtures (planning/spikes/tm/*.montage.json are read-only; copy to TEMP first).
- Use the term "Private Browsing", never "incognito".
- Tests never read planning/.
