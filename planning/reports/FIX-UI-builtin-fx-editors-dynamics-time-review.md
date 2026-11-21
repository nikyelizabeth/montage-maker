# FIX-UI-builtin-fx-editors-dynamics-time-review

Agent: claude-opus
Result: done
Date: 2026-11-21

## Journey status
No journey stage regressed: built-in effect editing (Music Studio > Effects on <track>) keeps working for all 9 dynamics/time/utility types; full npm test green.

## What and why
Fixes the medium/low differences of planning/reports/UIREVIEW-UI-builtin-fx-editors-dynamics-time.md (FAIL, 2026-11-19). Renderer formatting/layout only; `src/shared/audioInserts.ts` parameter tables and native code untouched.
Touched modules: renderer music fx editor (`components/music/fx/InsertEditor.tsx`, `components/music/insertStrip.css`), help (`docs/help/music/effects.md` + images, regenerated `src/shared/offlineHelpPages.generated.ts`), test (`test/insertEditor.test.tsx`), harness (`planning/app/checks/fx-editors-dyn-time.mjs`), docs/MAP.md + ui inventory fixture regenerated.

- M1: limiter Ceiling knob value reads `-1.0 dBTP` in True peak mode (format override, like the conv `offAtZero` path), `-1.0 dBFS` in Sample mode.
- M3: algorithmic reverb Low cut < 20 Hz and High cut < 1000 Hz read `Off` (documented native thresholds). Convolution keeps its existing 0 = Off.
- M2: delay Time / chorus+flanger Rate while sync is on: `data-inactive` (opacity 0.45, 0.8 on focus), tooltip "Not used while Tempo|Rate sync is on (only when the project has no tempo); set it for when sync is off"; still a Tab stop and editable. The sync readout moved from above the knobs into the grid right after Note value (`.fx-sync-cell`).
- M4: utility = knob row (Gain, Balance, Width, Dry/wet) + switch row (Invert left, Invert right, Mono, Swap left / right, DC filter; one-line labels, table order).
- L1: limiter Peak mode pills `Sample` / `True peak`, tooltips "Sample peak" / "True peak (4x oversampled detector)"; undo name unchanged.
- L2: segmented choices in compressor/gate/limiter centre on the knob row they share.
- M5: harness extended to gate, chorus (Rate sync on), flanger, saturation; every editor re-shot in 7 themes at 1366x768 and 1440x900.

Codex decision (safest option): the synced Time knob is NOT `aria-disabled` because it still applies when the project has no tempo and must stay settable; dimmed + tooltip instead (the task allowed "aria-disabled or a title").

## Commits
- c0d08105a cp1+cp2 (formatting, inactive knob, readout placement, utility rows, L1, L2, tests)
- 4123295d7 cp3 (harness + 126 shots)
- final commit: cp4/cp5 (help, offline help, MAP, inventory, report, review queue file, STATE)

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/insertEditor.test.tsx`: tests 19, pass 19, fail 0 (3 new: dBTP/Off formatting, synced inactive knob + readout after Note value, utility rows; the limiter pill assertion updated to Sample / True peak).
- `npm run typecheck`: clean.
- Full `npm test`: tests 6605, pass 6594, fail 0, cancelled 0, skipped 11.
- `npm run build`: ok (before and after the help regeneration).
- `npm run ui:inventory`: "inventory complete: no missing menu items or shortcuts". `npm run docs:map` regenerated (check was stale).

## In-app checks
`planning/hw.ps1 check planning/app/checks/fx-editors-dyn-time.mjs` at 1366x768 and 1440x900: all 9 editors added, `clipped: 0`, `widthInside: true`, every parameter a Tab stop (`missing: []`), every segmented control moves with Right and back with Left. Recorded values: limiter `ceiling: "-1.0 dBTP"`, Peak mode tabs `Sample`/`True peak` each 33 px high (one line); delay `inactive: time (opacity 0.45, tab 0)`, `syncAfterNote: true`, readout "1/4 = 500 ms at 120 BPM"; chorus `inactive: rate`, `syncAfterNote: true`; reverb `highcut: "Off"`; utility `knobRow: 1` row, `switchRow: { n: 5, rows: 2, maxH: 24 }` (one-line labels; DC filter wraps to a 2nd row in the 510 px editor); GR reads "GR–" with the engine stopped (compressor, gate, limiter).
Shots: planning/app/shots/fx-dyn-time-{compressor,gate,limiter,delay,chorus,flanger,reverb,saturation,utility}-{mirage,studio,hardware,light,gray,pink,hc}-{1366x768,1440x900}.png.

## Self-check against the target (Read MixerV2.png + app shots: delay Mirage 1366, utility Light 1366, compressor Mirage 1366, limiter HC 1366, chorus Pink 1440, reverb Gray 1366)
| element | before | after | status |
|---|---|---|---|
| M1 limiter Ceiling unit | knob "-1.0 dBFS" next to dBTP curve | knob "-1.0 dBTP" in True peak (limiter-hc shot) | fixed |
| M2 delay Time while synced | active "350 ms" + readout alone above knobs | Time dimmed with tooltip; readout beside Note value (delay-mirage shot) | fixed |
| M2 chorus/flanger Rate while synced | active | Rate dimmed, readout after Note value (chorus-pink-1440 shot) | fixed |
| M3 reverb High cut 0 | "0 Hz" | "Off" (reverb-gray shot) | fixed |
| M4 utility layout | switches mixed in knob grid, wrapped labels | knob row + switch row, one-line labels (utility-light shot) | fixed |
| M5 evidence | no gate/chorus/saturation shots, stale reverb | 9 types x 7 themes x 2 sizes, current build | fixed |
| L1 Peak mode wrap | "Sample peak" two lines | "Sample" one line, tooltip full name | fixed |
| L2 compressor row baselines | Key high-pass / Detector / Dry/wet on different baselines | segmented centred on the shared knob row; Dry/wet sits with Stereo mode on the next row, centred | fixed |
| MixerV2 styling | n/a (no editor board) | dark raised panel, accent pink knobs/pills, tokens only | consistent |

Remaining low items (for the last review / polish): the delay "Tempo sync" switch label wraps to two lines in its 84 px grid column (pre-existing); in chorus the Rate sync switch sits on the Voices/Stereo spread row while Note value starts the next row; utility DC filter wraps to a second switch row at the 510 px editor width.

## Follow-ups
- queue/3589i1b-UIREVIEW-UI-builtin-fx-editors-dynamics-time-fix.md (last review round, Opus).

## Deviations
- cp1 and cp2 landed in one commit (same two source files; both validated together).
- Entry tree had unrelated dirty files (docs/FLAKY.md, docs/HEALTH.md, docs/benchmarks/coldstart-latest.json, docs/journeys/results/*, planning/app/shots/* of other checks, planning/CODEX-LOG.md etc.); not committed except planning/CODEX-TASK.md (STATE/Status).
