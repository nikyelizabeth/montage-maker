## STATE (updated 2026-11-07 by Claude)
Last commit: (cp1 commit below) 1.6.8 DAW: DAW-D11b cp1 MM_TEST_PICK_SAMPLE hook (Claude)
Done: cp1 (testPickSample in testHooks.ts; media:pickFiles kind 'sampleRelink'; SamplerEditor relink uses it; typecheck clean)
Next action: cp2 write planning/app/checks/claude-sampler-relink.mjs (model on codex-instrument-* checks, MM_TEST_PICK_AUDIO for add, MM_TEST_PICK_SAMPLE for relink) and run via planning/hw.ps1 check.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: DAW-D11b
Release: 1.6.8 DAW MIDI and instruments
Lane: A
Size: medium
Depends: DAW-D11
Owns: src/shared/testHooks.ts, src/main/index.ts (test hook only), src/renderer/src/components/music/SamplerEditor.tsx (only if a harness hook is needed), planning/app/checks/claude-sampler-relink.mjs (new), docs/help/music/sampler.md, docs/help/music/images/
Must-not-touch: src/main/crypto.ts, src/main/security.ts, protected-media staging, stable install paths, watcher/release scripts, PAUSE

## Goal
Finish the DAW-D11 acceptance that the first checkpoints (cp1 relink logic and fixtures, cp2 editor Relink button) did not verify in the real app: relink/undo in the app, save/reopen, protected patch persistence, and a current help screenshot. Continues `planning/reports/DAW-D11.md`.

## Manager decisions (already made)
- Relink is allowed only to a source already registered in the section (`relinkZone` refuses anything else). Do not add a path-typed or unregistered relink.
- Time modification (stretch without pitch change) is NOT built in 1.6.8. Pitch is tuneCents only. Record "time modification not built" in the D11 report and feature matrix; do not add a stretch engine in this task.
- Patch files store sample names, never audio. Protected profiles keep samples encrypted through the normal import path; do not add a new storage path.
- No hardware claims: sampler under real WASAPI stays "hardware unverified" (see DAW-D10b).

## Checkpoints
1. Harness hook `MM_TEST_PICK_SAMPLE` (same gating as `MM_TEST_PICK_PATCH` in src/shared/testHooks.ts) so the harness can pick a replacement file without the native dialog. Done when: hook unit-gated and `npm run typecheck` clean.
2. `planning/app/checks/claude-sampler-relink.mjs` (run via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/claude-sampler-relink.mjs`): build a project with two sampler zones; move one sample file away; reopen; zone shows "Missing sample" and the Relink button; relink to a second file; Undo restores the missing state; Redo relinks; save and reopen gives identical plan. Done when: check output shows every assertion passing (quote the real output). Screenshot to planning/app/shots/.
3. Protected profile: same project in a protected profile: save/reopen keeps the sampler plan; scan the isolated data folder and shared cache for plaintext copies of the sample or patch (must find none). Done when: check or unit output quoted; if the scan is not automatable, state it as unverified.
4. Play and Mix as WAV use the relinked zone (non-silent peak). Done when: harness output quoted with the peak value.
5. Help: add a screenshot of the Relink state to docs/help/music/images/ via `npm run help:shot -- <shot> <dest>` (add the script if it is missing) and reference it from docs/help/music/sampler.md.
6. Final checkpoint: `npm test` and `npm run build` once; update docs/HANDOFF.md and docs/CHECKLIST.md only if the whole D11 acceptance is now met, otherwise leave them and say so in the report.

## Commit rule
One commit per checkpoint on develop, subject `1.6.8 DAW: DAW-D11b cpN ... (Claude)`. Write the report to planning/reports/DAW-D11b.md with real command output. Run `qa-engineer` only if the whole D11 stage is being closed.
