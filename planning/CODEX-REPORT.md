# CODEX-REPORT: R12b-EP2-modulation-finish

Agent: claude-opus
Result: partial (full report: planning/reports/R12b-EP2-modulation-finish.md)

## Journey status (first)
- CRITICAL regression on develop, not from this task: creating a new music project blanks the app (React #185, "Maximum update depth exceeded").
  - Cause: lane B 06e3de4dd (REACH-22) subscribes App to the command-binding version (App.tsx:486). A register/unregister in an effect cleanup then loops.
  - The previously passing mixer-modulation harness now fails at setup.
  - Fix queued: queue/3712da1-FIX-app-command-bindings-render-loop.md (ready, runs next).

## Done
- cp1 (883c48599): the Modulate picker lists plugin parameters by name from the slot parameter list (`PluginParamLookup`); parameters that already have a lane or an assignment are listed by id; Base control. The host does not send parameter names yet, so that moves to the follow-up.
- cp3 (this commit): `modulationOverlays` (same `applyModulation` fold), a dashed read-only overlay on the lane, the "Modulated by <name>" chip, help text, and the harness check script.

## Tests
- modulation, modulationEngine, modulationOverlay, automationPlugin: 27/27 pass. Typecheck clean. Build ok.
- Full suite: 1 failure. checkRegistry flags an untracked lane B file, planning/app/checks/_tmp-reach19-diag.mjs, which is not ours. Manager: delete that file.
- Harness mixer-modulation-overlay 1366x768: fails at setup because of the crash above. Shots deferred.

## Follow-ups
- queue/3712da1 FIX (critical)
- queue/3712db: host parameter list, audio follower in the engine, overlay shots in 7 themes x 2 sizes

## Deviation
- Minimal mount edits in Arrangement.tsx and AutomationLane.tsx, both outside Owns.
