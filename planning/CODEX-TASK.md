## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (TL-compound-c)
Done: checkpoints 1-3 (compoundParity.test.ts 3/3, compound.test 7/7, typecheck clean)
Next action: none; task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Overlap-ok: yes
Id: TL-compound-c
Release: 1.8.1
Lane: A
Model: sonnet
Agents: claude
Size: small
Depends: TL-compound-b
Owns: test/ (one nested-compound parity test); planning/reports/TL-compound-c.md
Must-not-touch: src/main/render.ts and src/shared/oplayer/compound.ts behaviour (tests only unless a real mismatch is found, then stop and report); docs/automation/exposed-commands.json; stable data; runner
Tests: npm run typecheck; the new parity test; test/compound.test.ts
Patent: none

# Goal
Finish checkpoint 3 of TL-compound-b that was not run: preview vs export agreement for a project that contains a compound clip.

# Checkpoints
1. Model the new test on the existing real-FFmpeg ramp parity test added in QA-1.8.0 (find it with Grep "parity" in test/). Build a small project with a compound clip (use `groupClips`), render one frame through the export path (`flattenCompounds` wired in render.ts `batchArrangement`) and the preview path, compare within the ARCH-3 tolerance. Done when the test passes with quoted output; skip cleanly (not pass) where FFmpeg is missing.
2. If a mismatch appears, do not change render code: record it in the report and queue a FIX task.
3. Typecheck + the new test + test/compound.test.ts; commit with `(Claude)`; report + one CODEX-LOG line.

# Manager decisions
- Known limits of `flattenCompounds` stay as recorded in TL-compound-b (host effects/filter not applied over the group; partial trims of reverse/boomerang children at the host window edge drop that child; batch>0 arrangements not flattened). The test must not assert those cases.
- The harness for the UI half (planning/app/checks/tl-compound-ui.mjs) already passes; do not redo it.
