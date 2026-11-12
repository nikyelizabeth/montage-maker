# DAW-E2c2-trusted-scan-real-plugins — Trusted scan of installed real plugins

Agent: claude-opus
Result: blocked (needs a manager-scheduled, owner-attended run; nothing was run)

Journey status: unchanged (Music Studio plugin listing passes; Trusted scan proven with stubs in DAW-E2c).

## What happened
- Checkpoint 1 needs `MM_REAL_PLUGIN_TESTS=1`, which CURRENT-RULES allows only "when the manager schedules them with the owner's OK". Searched planning/ (CURRENT-RULES, MANAGER-DECISIONS, queue, queue-hold, reports): no manager schedule or owner OK for this run is recorded. The task's "Manager decisions" section was written by the DAW-E2c builder, not the manager.
- The task also says the run must happen while the owner can dismiss plugin message boxes, "never unattended at night". This session started ~22:35 PT, unattended (runner).
- Codex decision (safest option): do not start installed third-party plugin code. No command setting `MM_REAL_PLUGIN_TESTS` was attempted.
- Checkpoints 2 and 3 depend on the measured values, so docs/security/plugin-threat-model.md section 9 is unchanged (MUtility/TONEX rows still read "Trusted scan: not yet measured (follow-up 3520d)").

## Commits
- This report + STATE/Status/log only (no code, no test changes).

## Tests
- None run (nothing changed in code; the only relevant test is the opt-in run that is not authorised).

## What unblocks it (for the manager)
1. Owner OK + a daytime slot with the owner at the PC.
2. A command form the session policy allows. Suggest the manager adds an npm script, e.g. `"test:plugins-real": "cross-env MM_REAL_PLUGIN_TESTS=1 node --import ./test/ts-hooks.mjs --test --test-name-pattern=\"compatibility matrix\" test/native/pluginScanNative.test.ts"` (or a small .mjs wrapper that sets the variable), outside this task's Owns (package.json).
3. Then re-queue this task unchanged (Status: ready); checkpoints 1-4 stand as written. Run `npm run build:native` first (via planning/hw.ps1 lock).

## Follow-ups
- None new; this task itself is the follow-up. Re-queue when unblocked (it is the runner/manager's call; per CURRENT-RULES 12:18 a second "waiting" moves it to queue-hold).

## Deviations
- git status on entry was not clean (many tracked planning/ files modified by other lanes/runner, e.g. planning/CODEX-LOG-C.md, planning/CODEX-TASK-C.md, planning/CURRENT-RULES.md, planning/app/*.mjs, planning/app/shots/*.png). Not committed by this task.
