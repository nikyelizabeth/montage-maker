## STATE (updated 2026-11-14 by Claude)
Last commit: f7494b263 FIX-QA-1.6.11-health cp3h (docs/report commit follows)
Done: cp1 cycles, cp2 duplication (inventory skips build-as; native remainder out of Owns), cp3 complexity (all 19), cp4 typecheck + full suite + lint:boundaries + health:check + build
Next action: none (task done); manager may queue a native-tests duplication helper task
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: sonnet
Agents: claude
Id: FIX-QA-1.6.11-health
Release: 1.6.11
Lane: A
Overlap-ok: yes
Size: medium
Depends: QA-1.6.11 (done, FAIL)
Owns: src/shared/pictureOutput.ts, src/shared/pictureOutputOverlays.ts, src/shared/ (cycle files only), files named by health:check for the NEW complexity>40 functions, planning/reports/
Must-not-touch: native/, behaviour changes

## Goal
npm run health:check must pass with no NEW serious regression vs baseline (planning/reports/QA-1.6.11.md: 8 cycles vs 7, new src/shared cycle group, pictureOutput.ts <-> pictureOutputOverlays.ts, 17 functions above complexity 40, duplication 1.44% vs 0.46%).

## Checkpoints
1. Break the new import cycles (move shared types to a leaf module; no behaviour change). Done when cycles <= baseline 7.
2. Duplication: find what jumped 0.46% -> 1.44% (likely copied blocks in new music/strip code); extract shared helpers. Done when <= baseline + 0.1%.
3. Complexity: for each NEW function > 40, split into named helpers with no behaviour change (pure refactor, tests unchanged and green). If a function cannot be split safely in this task, list it and stop: the manager decides; do NOT edit the health baseline yourself.
4. npm run typecheck && npm test && npm run lint:boundaries && npm run health:check. Commit per checkpoint.
