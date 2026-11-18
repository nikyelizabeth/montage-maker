# Task

Status: ready
Id: 4845cb-TL-frame-consumers-engine-and-contrast-baseline
Release: 1.8.1
Lane: A
Model: sonnet
Agents: none
Size: medium
Patent: none known
Depends: 4845c-TL-frame-consumers-decoders-parts
Owns: src/renderer/src/preview/engine.ts, planning/reports/4845cb-TL-frame-consumers-engine-and-contrast-baseline.md, planning/CODEX-LOG.md (one line), docs/spec/2026-11-04-timing-model.md (adopted section only, if the engine change lands)
Must-not-touch: stable checkout/data, runner/release scripts, queue files other than this one, src/shared/parts.ts, src/shared/transport.ts, src/main/render.ts, decoders.ts, backgrounds.ts, monitorPainter.ts (done in 4845c), unrelated modules
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/<preview-tests>.test.ts for the preview files that cover engine.ts (find them with Grep for "preview/engine"); ARCH-3 parity check (planning/app/checks/arch3-parity.mjs) for the baseline and after the engine change
Output: baseline ARCH-3 numbers for look.contrastSharpen at the parent of 0ab20ec79 and at develop HEAD; the engine.ts change SHA (if any); report

## Goal
Close the two open items left by 4845c (report planning/reports/4845c-TL-frame-consumers-decoders-parts.md, "Open items" 1 and 3). No new architecture; preview clock stays on the audio master.

## Checkpoints
1. **contrastSharpen baseline (decides an open parity FAIL).** Run `node planning/app/checks/arch3-parity.mjs` on a clean checkout of `0ab20ec79^` (use a temporary git worktree under %TEMP% with an isolated MONTAGE_USER_DATA; never the main checkout `..\montage-maker`; never the stable install or its data). Record the look.contrastSharpen mean/max/over8 line verbatim. Also record the same numbers at develop HEAD. Done when: the report states either "pre-existing (baseline FAILs with the same numbers)" or "introduced by 4845c (baseline PASS)" with the verbatim output of both runs. If the harness cannot run here, mark this checkpoint `partial`, not done. Do not change the gate threshold or the fixture to make it pass.
   - If it is introduced by 4845c: stop, record it, set Result: partial and leave the fix to the owner/manager (do not revert 0ab20ec79 or a563df273 on your own).
2. **Preview engine drift terms.** `src/renderer/src/preview/engine.ts` still has `/ fps` frame-index and drift terms at (about) lines 1069, 1070, 1191, 1276, 1359. Replace each with `frameSeconds(n, fps)` / `framePos` from `src/shared/transport.ts`, the same way 4845c cp2 did in decoders.ts, backgrounds.ts and monitorPainter.ts. Do not change display-only conversions. Done when: `Grep "/ ?fps\b"` in engine.ts shows no frame-index or one-frame tolerance left (explain any remaining hit in the report), typecheck clean, and the preview tests that import engine.ts pass (quote the counts).
3. **Parity after the engine change.** Only if checkpoint 2 changed code: rerun the ARCH-3 parity check on develop HEAD after `npm run build` and quote the frame and VOR numbers. Commit checkpoint 2 only if the numbers are no worse than checkpoint 1's develop numbers.
4. **Close.** Full `npm test` and `npm run build` once before the last commit (quote the totals; if a load timeout occurs, re-run that file alone and say so). Run `npm run docs:map` and `npm run docs:map:check`. Update the timing spec adopted section if checkpoint 2 landed. Commit with subject `1.8.1 timing: 4845cb ... (Claude)`. Write the report with `Agent:` and `Result:`; add one line to planning/CODEX-LOG.md.

## Manager decisions
- `test/tmpMeasureFrameDrift.test.ts` (leftover from 4845b, still tracked) is a manager deletion; agents do not delete files. Do not touch it.
- Queue promotion is the runner's job; this file was created by the 4845c agent under CURRENT-RULES 7.3.
- The shared `planning/CODEX-TASK.md` working copy has unrelated uncommitted edits; do not commit it here.
