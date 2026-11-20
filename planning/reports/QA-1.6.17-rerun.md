# QA-1.6.17-rerun (release gate)
Agent: claude
Result: done (no critical/high open; two medium follow-ups queued, nightly tracked)

Package version is still 1.6.16 (PREP bumps). Tree has many unrelated uncommitted planning/ changes; no product code edited.

## Checkpoint 1: automated suites (all real output this session)
| Command | Result |
|---|---|
| `npm run typecheck` | clean |
| `npm test` | tests 6248, pass 6238, fail 0, skipped 10 |
| `npm run build` | ok |
| `npm run build:native` | ok |
| `npm run test:native` (background, 30 min limit) | tests 128, pass 126, fail 0, skipped 2 (CLAP/plugin_host flake did not recur; recorded in docs/FLAKY.md) |
| `npm run health:check` | OK: 11 cycles (baseline 11), 2 boundary violations (baseline 2), 53 high-complexity (baseline 56), duplication 0.78% (0.77%); no new serious regression |
| `npm run audit:release` | OK, 0 production advisories, no npm ffmpeg in packaged tree |
| `npm run bench:budgets` | 25 metrics, 5 unmeasured, 0 failing (warn-only) |

## Checkpoint 2: in-app
- `npm run journeys`, runs on the same tree:
  - Run 1: d18 45/45; **stage 4 failed 21/22** ("song has a recorded MIDI clip of 3 notes", 12 s poll); reference production 58/58 (REGRESSION line for stage 4).
  - Run 2: d18 45/45; stage 4 22/22; reference production **failed at "[1] test interface opened, two audio inputs armed"** (`{"d":true,"c":false,"a":false,"b":false}`), 2/4.
  - Run 3: d18 45/45, stage 4 22/22, reference production 58/58; J1 5 passing / 5 possible.
  - Run 4: see "Run 4" below.
  Classification: MEDIUM, unexplained intermittent, recording-adjacent (qa-engineer: do not call it harness noise until diagnosed). Different first-minute check each time, green on re-run, all saved-file/hash/reopen/export checks pass. Follow-up 0400z2za (diagnostics + decide harness vs product race; a product race would be HIGH).
- `npm run qa:ui` (pr matrix): 731 checks, pass 724, fail 2, untested 5, **blocking 0**. Fails: gallery-mirage and gallery-hc 1366x768@100, 0.20%/0.21% vs 0.2% (medium, borderline).
- `npm run qa:ui -- --matrix=nightly` (tracked): 2873 checks, pass 2816, fail 52, untested 5, blocking 20. All visual baseline diffs: video-{studio,hardware,gray,pink,hc-light} at 1366x768 and 1920x1080, 100/150% (2.7-10% vs 2%); medium video/gallery at 3440x1440 and gallery themes. No crash, a11y or token failures. Images not individually viewed this session; cause (same as the pr themes fixed in FIX-QA-1.6.17-ui-gate) is unconfirmed. Follow-up 0400z2zb (view, then refresh or fix).
- Harness checks run:
  - Keyboard-only walk `CE-keyboard-first.mjs`: all PASS (Ctrl K, I/O marks, subclip, comma insert, Ctrl+Z, roll trim, L/K, J-cut, V, Export via palette).
  - `ce-slowmo-conform.mjs`: ok in mirage/light/hc (conform + undo conform visible, focus walk). `ce-burn-in.mjs`: all PASS, 3 shots.
  - Protected profile `codex-instrument-protected-reopen.mjs`: 10/10 (sealed file holds no readable text, password asked on open and after lock, identical score after reopen, no plaintext in profile/scratch/TEMP).
  - Preview vs export `arch3-parity.mjs`: 13/15. FAIL `P4b` is informational (one-frame-late grab). FAIL `VOR look.contrastSharpen` mean 3.906 vs gate < 3 (max 8, 0 pixels over 8): pre-existing since the 4845c report, tracked in queue 4845cb; kept as MEDIUM with owner 4845cb, not waived.
  - J/L, generators: covered by the keyboard walk (J cut) and FIX-REVIEW-1.6.17-ml-c (Ctrl K generators ALL PASS); not re-run here.
- Old-project checks: the journeys reopen saved projects 2x with identical canonical hashes; stage [8] opens with a missing file. No separate pre-1.6.16 project fixture was opened this session (not done).

## qa-engineer review (sonnet, end of stage)
Verdict: no critical/high blocker on the evidence. Concerns accepted: (1) journey flakes are recording-adjacent, classify medium until explained -> 0400z2za, PREP depends on it; (2) contrastSharpen stays recorded with owner; (3) confirm nightly video diffs are deliberate -> 0400z2zb; (4) re-baseline borderline gallery diffs. Manual checks recommended for the Verification log: packaged-build smoke test incl. encrypted reopen; real-hardware 2-input arming check (Scarlett Solo 3rd gen, QUIET).

## Findings (ranked)
1. MEDIUM journey first-minute flakes (2 of 3 runs hit one each; see Run 4) -> 0400z2za.
2. MEDIUM look.contrastSharpen preview/export mean 3.906 (pre-existing, 4845cb).
3. MEDIUM nightly video baseline diffs in 5 themes (tracked) -> 0400z2zb.
4. LOW gallery 0.20-0.26% borderline diffs; native CLAP flake (not recurring).

## Not done
Old pre-1.6.16 project file open check; J/L and generator preview-vs-export pixel compare beyond arch3-parity; packaged-build smoke and Scarlett hardware (owner QUIET run).

## Manager: delete
`docs/FLAKY.md.add` (stray empty-placeholder file I created by mistake; rm refused).

## Follow-ups
planning/queue/0400z2za-FIX-QA-1.6.17-journey-flakes.md, planning/queue/0400z2zb-FIX-QA-1.6.17-nightly-video-baselines.md. PREP-1.6.17 (0400z3) should add FIX-QA-1.6.17-journey-flakes to its Depends (manager).

## Run 4
All green: d18 45/45, stage 4 22/22, reference production 58/58 (exit 0, no FAIL lines). Runs 3 and 4 are clean; flake rate so far 2 of 4 runs, one check each.
