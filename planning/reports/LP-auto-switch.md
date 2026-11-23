# LP-auto-switch (Agent: Claude)
Result: partial

## What
- `src/shared/live/switchRules.ts`: pure rule engine (speaker level, focused app, timer cycle, idle), priority order, per-rule hold debounce, min dwell, manual override disarms until `rearmSwitch`, locked => refuse, missing scene ignored, state never mutated, `cleanSwitchConfig` clamps saved JSON, pure upsert/remove helpers (undo = parent keeps previous config).
- `src/renderer/src/components/live/SwitchRulesPanel.tsx`: controlled rules editor (add/enable/remove, Re-arm, Turn off, Undo). Not yet mounted in LiveWorkspace.
- `test/live-auto-switch.test.ts`: 10 tests.

## Tests (real output)
- typecheck: clean.
- `test/live-auto-switch.test.ts` + qaUi + shortcutSnapshot + uiSecurity*: 33 pass, 0 fail.
- Not run: `test/automation*.test.ts`, full `npm test`/build. Harness paused.

## Update (same task, 2nd session)
- `SwitchRulesPanel` now mounted in `LiveWorkspace.tsx` (config + undo stack + armed state); picking a scene by hand calls `manualOverride` (disarms). typecheck clean; 123 pass 0 fail (live-auto-switch, qaUi, shortcutSnapshot, automation*, uiSecurity*). Harness paused.

## Not done (follow-up)
- Evaluator loop not running yet: feed `evaluateSwitch` with levels from the existing analysis and focused-app source in main (no second audio engine). No exposed-commands entry added.
- Ledger/docs/MAP not regenerated.
