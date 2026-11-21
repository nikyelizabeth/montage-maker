## STATE (updated 2026-11-20 by claude)
Last commit: (this commit) FIX-REVIEW-1.6.20-ml
Done: 1 (effects cleaner + test), 2 (remove clears part files, test), 3 (report, log)
Next action: none; QA-1.6.20 is next in the queue.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: FIX-REVIEW-1.6.20-ml
Release: 1.6.20
Lane: A
Model: sonnet
Agents: claude
Size: small
Depends: REVIEW-1.6.20
Owns: src/shared/colour/lookPreset.ts; src/shared/colour/lookPaste.ts; src/main/models/manager.ts; test/colourLook.test.ts; test/models.test.ts; planning/reports/FIX-REVIEW-1.6.20-ml.md
Must-not-touch: stable checkout/data; runner/release scripts; export defaults
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/colourLook.test.ts test/models.test.ts
Patent: none

# Goal
Close REVIEW-1.6.20 findings 1 and 3 (planning/reports/REVIEW-1.6.20.md).

# Checkpoints
1. Finding 1: `cleanLookPreset` and `applyLookPresetToClip` pass `effects` through the existing filter-stack cleaner (find it with Grep for the cleaner used by clip `effects` on project load; reuse it, add no new schema). Done when a test shows an unknown key, a non-array or an oversized effects blob is dropped or clamped, and a valid stack round-trips unchanged.
2. Finding 3: model reset/remove clears `.part`, `.prev` and `.verified` files (call `cleanPartFiles`, or show that remove deletes the whole model folder). Done when a models test leaves a `.part` and a `.verified` file, removes the model, and finds neither.
3. Report, STATE, CODEX-LOG line. Commit subject ends `(Claude)`.

# Manager decisions
- Not a security-policy change: the fix is input cleaning only. A preset that fails the cleaner is dropped (fail safe), never repaired silently.
- The Real-ESRGAN weights licence item stays in the legal packet; no code action here.
