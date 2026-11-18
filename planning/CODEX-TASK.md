## STATE (updated 2026-11-18 by claude-opus)
Last commit: (this commit) cp5 M1/L1/L2 + report; before: 5df35ca79 cp3+4, dfebd7966 cp1+2+6
Done: all checkpoints; L3 deferred (no renderer test-hooks flag) -> planning/queue-hold/3802z1ma-noterepeat-test-hook-gate.md
Next action: none (task done; report planning/reports/FIX-REVIEW-1.6.14-ml.md)
Failing: none (full npm test 5931 tests, 0 fail, 10 skipped; build ok)
Files in progress (uncommitted): none

# Task
Status: done
Model: opus
Agents: claude-opus
Id: FIX-REVIEW-1.6.14-ml
Release: 1.6.14
Lane: A
Size: medium
Depends: REVIEW-1.6.14
Overlap-ok: yes (manager 2026-11-18 02:52; release fix; additive-only, never remove lane B lines)
Owns: src/shared/music/noteRepeat.ts, src/renderer/src/store/noteRepeat.ts, src/renderer/src/components/music/LowerPanel.tsx, src/main/audioIpc.ts (audio:noteRepeat:set only), src/main/instrumentLive.ts (expose wire map lookup only), src/shared/music/inactiveTracks.ts, src/main/audioPlaybackIpc.ts (plugin slot sync line only, if L4 option a), src/shared/music/automationFollow.ts, src/shared/music/automationWriteSelection.ts, src/shared/music/samplePreview.ts, docs/help (pages of these features), test/noteRepeat.test.ts, test/inactiveTracks.test.ts, test/automationFollow.test.ts, test/automationWriteSelection.test.ts, test/samplePreview.test.ts, planning/reports/
Must-not-touch: stable checkout/data; runner/release scripts; native/ (no native change needed); project format (no new fields); planning/queue*
Tests: typecheck; the five test files above; full npm test once before the last commit
Patent: none known (fixes to existing Labs features; snap/fit rules unchanged)

# Goal
Fix the medium and low findings of planning/reports/REVIEW-1.6.14.md (all in Labs features, default off). Read that report's
Findings table first: it has the evidence lines and the failure examples.

## Checkpoints
1. **M5 synced preview ratio.** `ratioFromBpms` returns `sourceBpm / projectBpm` (E9 ratio = output length / base length).
   Fix `test/samplePreview.test.ts` expectations (100 â†’ 150 BPM gives about 0.6667). Done when the tests pass and the summary text is right.
2. **M2 inactive instrument tracks.** `withoutInactiveTracks` also drops `midi.clips` of removed tracks (input unchanged).
   Test: an inactive instrument track with a clip, then `buildInstrumentScore` on the filtered section is ok and has one fewer wire track. Done when tested.
3. **M3 automation follow, grouped moves.** For a `batch` of clip moves/duplicates, plan per curve over the union of all moved
   points (or plan each command against the section after the previous ones ran). Test: two adjacent clips with boundary points
   moved together by one clip length keep both points with their own values. Done when tested.
4. **M4 write to selection, guard points.** Write current / snapshot / relative write add guard points (the current curve value)
   just outside the range when needed, so `automationAtSample` outside [start, end) is unchanged. Tests for all three. Done when tested.
5. **M1 + L1-L3 note repeat.** Main resolves the engine track from the live host's own wire map (renderer sends the track id;
   absent â†’ `enginePath:false`). Republish when the host starts or the service restarts. Spread order in `audio:noteRepeat:set`
   (`{ ...body, type, id }`). Remember the emit path per held pitch (no stuck note-off). Install `window.__mmNoteRepeat` only with
   test hooks. Test the payload/lookup with a clip-less first instrument track. Done when tested.
6. **L4 inactive plug-ins.** Either sync plugin slots from the filtered section (slots of inactive tracks close and reopen on
   reactivate), or correct the module comment and help to say hosted plug-ins stay loaded. Pick the safest (comment/help) unless (a)
   is a small change. Done when it is consistent.
7. Report + log + STATE; one commit per checkpoint group. Full npm test once before the last commit.

## Manager decisions
- No native changes, no new project fields, no protocol bump.
- If M1's main-side lookup needs more than the `audioIpc`/`instrumentLive` lines listed in Owns, ship the renderer-side fix
  (number tracks the same way as `buildInstrumentScore`: clips present and not muted) and record the limit.

## Binding rules (every task)
Follow planning/CURRENT-RULES.md and docs/SECURITY.md. Never quarantine security/encryption/recovery/recording-safety tests.
