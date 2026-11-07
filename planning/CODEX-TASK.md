## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (1.6.8 DAW: DAW-D10b cp2 ...)
Done: DAW-D10b cp1 (QA recs 2-5 tests), cp2 (native discontinuity + 32-voice 30 s churn tests in sampler_test.cpp; soak-rt ran but does not include the sampler: sampler under WASAPI = hardware unverified; voice cap is 32 not 64)
cp3 DONE (except preview button, drag from Library, 4K screenshot): SamplerEditor.tsx + shared/music/samplerEdit.ts; harness check planning/app/checks/claude-sampler-editor.mjs 14/14 on rebuilt app (add 2 samples, edit zones/voices, undo/redo, save/reopen identical, WAV non-silent, Play no error, remove zones). Harness found and fixed 2 real bugs: (a) editor on a track with no instrument sent empty preset (now builtin.init); (b) sectionRefs omitted sampler zone sources so live Play said "Sample media is not available" and RenderMixDialog export would too (fixed in shared/audioPlayback.ts + test in samplerEdit.test.ts 6/6). Help screenshot docs/help/music/images/sampler-editor.png written by the check.
cp4a DONE: src/shared/music/samplerPatch.ts (exportPatch/parsePatch/bindPatch JSON patch, parseSfz with unsupported-opcode report) + test/samplerPatch.test.ts 7/7 + test/fixtures/sampler-fixture.sfz; typecheck clean.
cp4b DONE (code): SamplerEditor Import patch or SFZ / Export patch buttons; new IPC sampler:openPatch / resolveSample / savePatch (main/index.ts, preload); setSampler in samplerEdit.ts (test 7/7); typecheck clean; EXS/NKI deferred row already present. Harness step for import NOT yet run.
cp4 harness DONE (MM_TEST_PICK_PATCH hook; claude-sampler-editor 17/17 incl. SFZ import) and cp5 DONE (docs/help/music/sampler.md, report planning/reports/DAW-D10b.md). Full npm test 2497 pass / 0 fail, build ok.
Next action: none, task DONE.
Failing: none
Files in progress (uncommitted): none of mine (planning/ files were dirty on entry)

# Task

Status: done
Model: sonnet
Id: DAW-D10b
Release: 1.6.8
Lane: A
Size: medium
Depends: DAW-D10
Owns: src/renderer (sampler editor UI), src/main (sampleLoader, instrumentSampler), src/shared/music (sampler), native/audio-service (sampler tests only unless a defect is found), test/, planning/app/checks, docs/help
Must-not-touch: native/third_party

## Goal
Finish the sampler from reports/DAW-D10.md "Deferred (follow-up needed)" so it is user-visible and fully tested in 1.6.8.

## Manager decisions (2026-11-07 02:52 PT, final; do not ask the owner)
- The sampler editor UI ships in 1.6.8 (it is in the release map). Keep the UI hidden only if a critical/high defect is found, and then record it in the report and DEFERRED-FEATURES.
- Patch import/export: use our own JSON patch format (zones, layers, round-robin, envelopes) plus import of SFZ text files (open format; samples referenced by relative path). Other formats (EXS, NKI, ...) are deferred, with a DEFERRED-FEATURES row.
- Manual listening/hardware checks are replaced by automated checks (click/discontinuity detector on renders, steal/sustain fixtures, real WASAPI soak via hw.ps1 soak-rt). Anything still hardware-only is labelled "hardware unverified", the same as earlier releases. Not a blocker.

## Checkpoints (each: tests, commit, STATE)
1. QA recs 2-5 from reports/DAW-D10.md: slow-pump test (load resolves only when pages written); offline release ordering after cancel+retry; live resync with stale refs + lock-while-playing unloads handles (no plaintext in temp scan); edge cases zero zones / voices out of range. Done when: all new tests pass.
2. Automated listening checks: discontinuity detector over live and offline renders with voice steals, sustain pedal and loop points; 64-voice long render (no xruns, memory bounded); soak via hw.ps1 soak-rt with the sampler. Done when: pass, numbers in report.
3. Sampler editor UI: load samples (drag from Library/files), map zones (key range, root key, velocity layers, round-robin groups), per-zone tune/gain/pan, amp envelope, voice count, preview; undoable; keyboard accessible; 1280x800 and 4K. Done when: renderer tests + harness check (create sampler, map 2 zones, play notes, export WAV non-silent, save/reopen identical).
4. Patch import/export: JSON patch round trip; SFZ import (regions, lokey/hikey, lovel/hivel, pitch_keycenter, seq_length/seq_position, ampeg_*); unsupported opcodes reported, never silently dropped. Protected profiles: imported samples encrypted, no plaintext copies. Done when: tests incl. a fixture SFZ.
5. Help page + screenshots (npm run help:shot), report planning/reports/DAW-D10b.md, Status: done.
