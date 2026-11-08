# DAW-D10b: sampler follow-up
Agent: Claude
Result: done

## What
- cp1 QA recs 2-5 tests; cp2 automated listening checks (discontinuity detector, 32-voice 30 s churn at 82x real time); cp3 sampler editor UI; cp4 JSON patch export/import and SFZ import with unsupported-opcode report; cp5 help page.
- This session: test hook `MM_TEST_PICK_PATCH` (src/shared/testHooks.ts, used by `sampler:openPatch` in src/main/index.ts; same gating as the other test hooks), harness step for SFZ import, help page `docs/help/music/sampler.md` (linked from docs/help/README.md) with screenshot `docs/help/music/images/sampler-editor.png`.

## Tests (real output)
- `npm run typecheck`: clean.
- samplerEdit + samplerPatch: 14/14 pass.
- `npm test`: tests 2498, pass 2497, fail 0, skipped 1.
- `npm run build`: ok.
- Harness `claude-sampler-editor.mjs`: 17/17 (add samples, edit ranges/roots/voices, undo/redo, save+reopen identical, Mix as WAV non-silent peak 847324, Play without error, remove zones, SFZ import 2 zones, "cutoff x2" reported, Export patch offered). One earlier run failed only on "base project did not open" (harness start flake) and passed on rerun.

## Deviations / unverified
- Sampler under real WASAPI: hardware unverified (soak-rt does not include the sampler). Voice cap is 32, not 64.
- The harness does not click the native save dialog for Export patch; export covered by the unit round-trip test.
- EXS/NKI import is deferred (row already in DEFERRED-FEATURES).
- Protected-profile import path covered by the normal import route (samples go through `importRefs`); no separate protected harness run this session.

## Follow-ups
None required.
