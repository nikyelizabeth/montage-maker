## STATE (updated 2026-11-20 by Claude)
Last commit: ffc86c6df (fix commit follows this one)
Done: cp1 size caps, cp2 import re-check, cp3 proto keys, report
Next action: none, task complete
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: FIX-REVIEW-1.6.21-ml
Release: 1.6.21
Lane: A
Model: sonnet
Agents: claude,claude-opus,cursor
Size: small
Depends: REVIEW-1.6.21; lane B integration of FX-W1-store (src/main/fxPresets.ts must exist on develop; if not, stop with Result: waiting)
Owns: src/main/fxPresets.ts, src/shared/montage/fxPresets.ts, test/fxPresets*.test.ts, planning/reports/FIX-REVIEW-1.6.21-ml.md
Must-not-touch: stable checkout/data; runner/release scripts; src/main/storage.ts conversion logic
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/fxPresets*.test.ts (names as they exist)
Patent: none

# Goal
Fix the three REVIEW-1.6.21 findings in the FX preset store (report: planning/reports/REVIEW-1.6.21.md).

# Manager decisions (already made)
- Keep data over delete: no store is ever dropped; an over-size preset is refused, never truncated.
- Do not change the file format or version.

# Checkpoints
1. Per-preset and total size: `parseFxPreset` refuses a preset whose `JSON.stringify` exceeds a named cap (use 64 KB, equal to the file cap, and set `MAX_FX_PRESET_STORE` from the real worst case or keep the 500-preset cap but refuse in `addFxPreset` when the resulting store JSON would exceed `MAX_FX_PRESET_STORE`). Done when: a test adds presets with 60 KB extras until add refuses, and the store still loads as `ok`.
2. `importFxPresetFile`: `stat` (follows links), require `isFile()`, re-check `Buffer.byteLength(text)` against `fileBytes`. Done when: a test with a text over the cap but a small reported size is refused.
3. `extrasOf` skips `__proto__`, `constructor`, `prototype`. Done when: a test with a JSON `"__proto__"` key round-trips without it and the preset is otherwise accepted.
4. Report, STATE, one commit `FIX-REVIEW-1.6.21-ml: ... (Claude)`, CODEX-LOG line.
