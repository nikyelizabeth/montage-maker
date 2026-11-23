## STATE (updated 2026-11-23 by Claude)
Last commit: POST-spectral-render boundary fix (see git log); lint:boundaries ratchet ok, typecheck ok
Done: cp1 design (spec), cp2 job + panel button + stale refusal, cp3 protected test, typecheck, qaUi gate, MAP
Next action: none; follow-up idea (Jobs list entry + Cancel) is in planning/reports/POST-spectral-render.md
Failing: none
Files in progress (uncommitted): none of mine (baselines/HEALTH/nodeEdit.ts were dirty before this task)

# Task

Status: ready
Id: POST-spectral-render
Release: 1.8.9
Lane: A
Model: opus
Agents: claude
Size: medium
Overlap-ok: yes
Depends: POST-spectral
Owns: src/main/ spectral render job (new file under src/main/, e.g. spectralRender.ts); src/shared/music/spectralRepair.ts; src/renderer/src/components/music/SpectralRepairPanel.tsx; test/spectralRender*.test.ts; docs/spec/audio-post-spectral.md; docs/MAP.md; planning/reports/POST-spectral-render.md
Must-not-touch: native/audio-service keys/disk; ADR/Foley/SFX/conform/delivery UI; docs/automation/exposed-commands.json; stable checkout/data; runner scripts; GPL libraries
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/spectralRender*.test.ts test/spectralRepair.test.ts; test/ui/qaUi.test.ts; protected-media tests for any sealed write
Patent: record in report; skim PATENT-CHECKLIST

# Goal
Finish spectral repair: apply a saved recipe as an offline main-process job that decodes the clip's real source (hash computed in main, never trusting the renderer), runs `applyRecipe`, and writes a repaired audio file (derived asset, source untouched). Protected projects: sealed write only (privateJobDir / .mmenc), no plaintext temp, no shared cache.

# Checkpoints
1. Written design (senior-engineer consult once: new main job + protected output). Done when the job boundary, hash source and sealed output path are named.
2. Implement job + panel "Render repaired copy" + stale refusal. Done when a fixture hum clip renders with the hum reduced and a changed source is refused.
3. Protected-project test (no plaintext temp), typecheck, qaUi, MAP, commit; note UIREVIEW.

# Manager decisions
- Render never replaces the source; the repaired copy is a new Library/music source with the recipe + source hash kept.
- Region samples are at the project sample rate (as in cp1).


## Runner automatic check FAILED (2026-11-23T15:58:25)
After commit(s) 1d71d37..8ae05a9: typecheck exit 0, lint:boundaries exit 1. Log: planning/logs/autocheck-A-20261123-155807.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.

