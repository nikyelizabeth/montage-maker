# 4845c-TL-frame-consumers-decoders-parts

Agent: Claude (model claude-haiku-5-5) | Result: partial | Lane A, branch develop | 2026-11-18

## STATE (updated 2026-11-18 by Claude)
Last commit: docs/map/report commit on develop after a563df273 (see CODEX-LOG line)
Done: cp1 partSamples rational rate (0ab20ec79); cp2 decoders/backgrounds/monitorPainter on frameSeconds (a563df273); cp3 timeline audit (no conversions); cp4 timing spec, docs:map, full npm test, build.
Next action: follow-up planning/queue/4845cb-TL-frame-consumers-engine-and-contrast-baseline.md (contrastSharpen baseline run at 0ab20ec79^, then preview/engine.ts `/ fps` terms). Manager deletes test/tmpMeasureFrameDrift.test.ts.
Failing: none in the full suite (one load timeout, passes alone; see Tests).
Files in progress (uncommitted): none from this task. planning/CODEX-TASK.md has unrelated uncommitted edits and was NOT committed by this task.

## What and why
Finish the 4845 timing adoption that 4845b did not reach: `partSamples` float-fps drift, decoder/background/monitor drift terms on the rational frame grid, and the timeline audit.

## Commits
- 0ab20ec79 cp1: `src/shared/parts.ts` `partSamples` takes `fpsToRational(fps)` inside (keeps `Math.round`, signature and callers unchanged). Tests: `test/partsBoundary.test.ts` (float-input drift test now asserts <= 1 sample), `test/parts.test.ts` (expectations use the rational rate; the old float expectation encoded the drift).
- a563df273 cp2: `src/renderer/src/preview/decoders.ts`, `backgrounds.ts`, `monitorPainter.ts`: `1 / fps`, `0.5 / fps`, `frac / fps`, `(range[1] - local) / fps`, `scene.duration - 1 / fps`, `pf.k / fps` now `frameSeconds(...)` from `src/shared/transport.ts`.
- docs commit (this report, docs/spec/2026-11-04-timing-model.md adopted section, docs/MAP.md regenerated).

## Checkpoint results
- cp1 done-when: `partsBoundary` float input worst = 1 sample (0.0208 ms at 48k, 0.0227 ms at 44.1k) over 200000 frames. `parts.test.ts` 6/6.
- cp2 done-when: grep `/ ?fps\b` in the three owned preview files is clean. Remaining hits are in `src/renderer/src/preview/engine.ts` lines 1069, 1070, 1191, 1276, 1359, which are NOT in this task's Owns (follow-up).
- cp3 audit (`src/shared/timeline.ts`): no frame-index conversions. Its only time maths is duration sums (lines 113, 238-261) and display-only `formatTime` (298-302). Nothing converted; no test change needed.
- cp4: `npm run docs:map` then `npm run docs:map:check` -> "docs/MAP.md is current." Timing spec adopted section updated. HANDOFF/CHECKLIST not edited: CHECKLIST has no 4845 row, so there is no stage step to close there.

## Tests (actual output)
- `npm run typecheck`: `tsc --noEmit` clean, no errors (run after cp1 and after cp2).
- `test/partsBoundary.test.ts`: 2 pass, 0 fail.
- `test/parts.test.ts`: 6 pass, 0 fail (after the expectation fix).
- Preview files (`previewFollower`, `previewQuality`, `transport`, `monitors`, `previewFit`): 52 pass, 0 fail.
- Full `npm test` (once, before the last commit): `# tests 5925`, `# pass 5914`, `# fail 0`, `# cancelled 1`. The cancelled test was `test/renderAudioSealedLossy.test.ts` "lossy mix sealed as PCM ... same decoded samples": `test timed out after 60000ms` under `--test-concurrency=8` (FFmpeg load). Re-run alone: `pass 1 fail 0 cancelled 0` in 3258 ms. Its printout also shows `parity AAC mkv: DIFFERENT (240640 vs 240000 samples)` while the test still passes; this test does not use `partSamples`, so it is not from this change, but I did not check it against a baseline.
- `npm run build`: passed (after cp2; `✓ built in 997ms`).

## ARCH-3 parity (`node planning/app/checks/arch3-parity.mjs`, after `npm run build`, before cp1 commit)
Result: `13/15 passed`.
- P1 photos 1.39 PASS; P2 overlap 0.997 PASS; P3 sepia 0.748 PASS; P4 video frame at 1.0 s 1.984 PASS (max 122, over8 155996).
- P4b (information row, one frame late): mean 5.065, marked FAIL by the script; the benchmark doc says this row is information only.
- VOR look.colorBoost 1.822 PASS, look.invert 1.835 PASS, look.vignette 1.051 PASS, look.bwContrast 1.894 PASS, look.warm 2.063 PASS, look.cool 1.819 PASS, look.chromatic 2.58 PASS.
- **VOR look.contrastSharpen: mean 3.906 (gate < 3), max 8, over8 0: FAIL.**
- Audio boundary: not measured by this script (it compares video frames). Audio boundary numbers are the `partsBoundary` numbers above.

## Open items (not claimed as passing)
1. **VOR `look.contrastSharpen` parity FAIL (mean 3.906).** My change touches only audio part offsets (`partSamples`) and preview drift terms; the still/video render path is untouched. I did NOT run a develop-baseline build to prove it was already failing, so it is unexplained, not proven pre-existing. Needs a baseline run or owner/QA decision before the 1.8.1 stage closes. Checkpoint 1 was committed on this basis. Update 2026-11-18 (evidence, no baseline build run): the contrastSharpen gate FAIL is already recorded in planning/reports/SA3-colour-resource-policy.md (line 21, "predates SA3", unconfirmed) and T-prep-1.6.5.md (line 22). `git log -S contrastSharpen -- src` shows the last change to that operation's code is 044e32fc8 (SA1), and the 4845c commits (0ab20ec79, a563df273, fe2205519) touch only parts.ts, decoders.ts, backgrounds.ts and monitorPainter.ts, none of which contain contrastSharpen. So the cause is not this task's code, but a one-frame timing shift from the cp2 tolerance change is not ruled out. Still unproven; a baseline run at 0ab20ec79^ settles it. It remains an open owner/QA decision.
2. **Manager: delete** `test/tmpMeasureFrameDrift.test.ts` (leftover from 4845b; agents cannot delete files).
3. Follow-up: `src/renderer/src/preview/engine.ts` still has the same `/ fps` frame-index and drift terms (lines 1069, 1070, 1191, 1276, 1359). Not in this task's Owns.
4. planning/CODEX-TASK.md: STATE is recorded here, not in the task file, because that file has about 54 lines of unrelated uncommitted edits that I did not want to commit. Task Status left `ready` (partial).

## UI self-review
Not applicable: no UI change (preview tolerance and drift constants only).

## Decisions
- `partSamples` keeps `Math.round` (4845b decision). Rational rate taken inside the function, so callers in `src/main/render.ts` are unchanged.
- Float fps fallback: `fpsToRational(fps) ?? { num: fps, den: 1 }` (same fallback as `transport.ts`).
- The `tol / 2` in `decoders.ts` became `frameSeconds(0.5, fps)` (same value, one expression).

Agent: Claude (model claude-haiku-5-5). Result: partial.
