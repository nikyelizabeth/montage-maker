# QA-1.6.19b (re-run after FIX-QA-1.6.19)

Agent: claude
Result: partial (one high gate item open: `npm run test:native` red on a flaky plugin-host test; everything else passed; follow-ups queued)

## Checkpoint 1: automated suites (develop @ 98a72524b)

| Command | Result |
|---|---|
| `npm run typecheck` | clean |
| `npm test` | tests 6410, pass 6400, fail 0, cancelled 0, skipped 10 |
| `npm run build` | OK (only the 2 known INEFFECTIVE_DYNAMIC_IMPORT warnings) |
| `npm run health:check` | OK: 11 cycles (baseline 11), 2 boundary violations (2), 53 high-complexity (baseline 56), duplication 0.89% (0.77%); "no new serious regression" (F1 of QA-1.6.19 is fixed) |
| `npm run test:native` | FAIL: `native plugin host: real child process hosts the stub VST3` at `plugin_host_test.cpp:555` "instrument crash detected, host restarted". Same file alone: 1/1 pass (15.7 s). |
| `npm run audit:release` | OK: 0 production advisories, no npm ffmpeg in packaged tree |
| `npm run bench:budgets` | 25 metrics, 5 unmeasured, 0 warning, 0 failing (the missing/unmeasured ones are pre-existing, no fresh soak/export run) |
| `npm run journeys` run 1 | stage 4 FAIL 21/22 "song has a recorded MIDI clip of 3 notes" (harness ~3x slower: songReady 53.9 s vs 18.1 s) |
| `npm run journeys` run 2 | 45/45, 22/22, 58/58; J1 5 passing / 5 possible; no regression |
| `npm run qa:ui` (PR matrix) | PASS: 731 checks, pass 726, fail 0, untested 5, blocking 0 (planning/reports/qa-ui-1.6.18.md) |

The Electron binary is present now (F3 of the first QA is resolved).

## Checkpoint 2: in-app colour checks (direct `node planning/app/checks/<x>.mjs`)

| Check | Result |
|---|---|
| colour-k5-inspector 1366x768 | ok; shots mirage/light/hc Read, Colour group, Reset all, Graded, Exposure in view |
| colour-k6-lut 1366x768 | ok; 3 built-in LUTs + user LUT, Intensity, Order vs colour; shots Read (hc) |
| colour-lens-inspector 1366x768 | ok; Lens group, profile Phone wide, k1 -0.12, Reset; shot Read (light) |
| colour-heic-label | PASS: label "Windows HEIF" + routing tooltip |
| colour-parity | 8/8: identity mean 0.80 max 8; grade mean 2.66 (max 225, 7200 px >8); grade+LUT mean 2.87 (max 215, 6495 px >8); GPU colour path untested (CPU only in 1.6.19); HDR known-difference |
| CE-keyboard-first | all PASS (Ctrl K, I/O, subclip, comma insert, undo, trims, V, export) |

Not run / not in-app: protected-profile LUT/RAW encrypted derivatives (covered only by source-regex unit tests in test/colourLutApply.test.ts and test/recordingProtectionCopy.test.ts), 100/125/150/200% scales and gray/pink/studio/hardware themes on colour surfaces (only mirage/light/hc shot), colour-sf12-export / c1-c4 not rerun, GPU colour path.

## Checkpoint 3: qa-engineer (Sonnet) review

Verdict: Result "partial" is correct; no new colour-slice defect; PREP-1.6.19 must wait for a green full `test:native` (or an explicit owner acceptance in HANDOFF, which I did not infer). Recommendations: (1) fix the instrument-section sleep-after-kill race, log `crashes`/state on failure, prove stability 20x under CPU stress; (2) add a behavioural (not source-regex) protected-LUT staging test + one in-app protected check; (3) write down the parity tolerance and confirm outliers are edge/quantisation pixels, note the untested GPU path as deferred risk; (4) log the journeys flake; (5) themes/scales manual checks. Manual checks for the Verification log: packaged protected project with LUT/RAW/HEIC derivative then lock and confirm no plaintext in staging/cache; parity on a GPU machine and with GPU disabled; colour inspector at 150/200% in studio/hardware themes.

## Findings (ranked)

- **F1 HIGH (gate, test flake, not colour code)** `test:native` red: `plugin_host_test.cpp:555`. Root cause found by reading the file: the instrument section (~549-555) still does `slot.kill(); Sleep (100);` before `poll (2000, true)`, the same asynchronous TerminateProcess race that FIX-QA-1.6.19 cp3 fixed in the effect-host/state/editor sections. Recorded in docs/FLAKY.md. Not quarantined. Fix queued: 0600z2c-FIX-QA-1.6.19b.
- **F2 MEDIUM** protected-profile LUT/RAW derivative evidence is source-regex only; behavioural test queued in 0600z2d-QA-1.6.19c.
- **F3 LOW** parity grade max diff 225 over 7200 px: tolerance to be documented (0600z2d cp3); GPU colour path untested (deferred risk).
- **F4 LOW (flake)** journeys j1-stage4-footage MIDI-take check failed once under load, passed on immediate rerun; recorded in docs/FLAKY.md.
- **F5 LOW** other themes and 100-200% scales on colour surfaces not run.

## Files changed
docs/FLAKY.md, planning/reports/QA-1.6.19b.md, planning/queue/0600z2c-FIX-QA-1.6.19b.md, 0600z2d-QA-1.6.19c.md, 0600z3-prep-1.6.19.md (Depends extended). New shots under planning/app/shots/ (colour-*) and docs/journeys/results/1.6.18.* are generated, uncommitted harness output.

## Deviations
- Did not fix F1 here (Owns: fixes only via new numbered tasks).
- Many tracked planning/app/shots and docs/journeys files were already dirty on entry; I did not commit them.
- PREP-1.6.19 Depends extended with FIX-QA-1.6.19b and QA-1.6.19c so it cannot run on a red test:native.

Follow-ups: planning/queue/0600z2c-FIX-QA-1.6.19b.md, planning/queue/0600z2d-QA-1.6.19c.md
