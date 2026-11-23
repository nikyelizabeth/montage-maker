# Task

Status: done
Id: LP-auto-switchb
Release: 1.8.6
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: LP-auto-switch
Owns: src/renderer/src/components/live/LiveWorkspace.tsx (mount only); src/renderer/src/components/live/SwitchRulesPanel.tsx; src/main live focused-app/level feed hooks; test/live-auto-switch*.test.ts; planning/reports/LP-auto-switchb.md
Must-not-touch: captions/graphics/soundboard/guests/replay UI files; docs/help; docs/automation/exposed-commands.json; stable checkout/data; runner scripts; auto Go Live
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/live-auto-switch*.test.ts; the qaUi/shortcut/automation/uiSecurity set (AGENT-PROMPT rule 8)

# Goal
Finish LV-8: wire the pure engine in `src/shared/live/switchRules.ts` (done, 10 tests) into the Live workspace.

# Checkpoints
1. Mount `SwitchRulesPanel` in LiveWorkspace (config state + undo stack like `undoStack` there). Done when a component test renders it, adds a rule, undoes.
2. Call `manualOverride` from every manual scene take/cut handler. Done when a test shows a manual Take disarms and Re-arm is required.
3. Evaluator loop (renderer interval, only while armed and Live is open): levels from the existing audio analysis/VAD, focused app via a main-process read-only hook, `locked` from session state; apply `switch` through the normal scene-take path and `noteProgramScene`. Never starts Go Live/network. Done when a stubbed-input test switches scene and a locked stub refuses.
4. Docs help page line is lane B; regenerate docs/MAP.md; commit.

# Manager decisions
- VAD reuses existing analysis; no second audio engine. Persist rules in the Live scene document only if the format already allows additive keys; otherwise keep session-only and say so.
