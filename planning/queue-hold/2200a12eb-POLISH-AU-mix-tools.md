# Task

Status: queued
Model: sonnet
Agents: claude
Id: POLISH-AU-mix-tools
Release: 1.8.5
Lane: A
Size: small
Depends: UIREVIEW-AU-mix-tools-fix
Owns: src/renderer/src/components/music/MixAssistant.tsx, test/mixAssistantDom.test.tsx, docs/help/music/mix-assistant.md, docs/help/music/images/ (mix assistant shots only), planning/app/checks/mix-tools-ui.mjs, planning/reports/POLISH-AU-mix-tools.md
Must-not-touch: src/shared/music/mixTools*.ts, src/main/, native/, any baseline, planning/reports/fidelity/SIGNOFF.md
Platform fit: Reuses Mixer › Tools monitor-box pattern + shared Button/Checkbox/SegmentedControl/InfoTip; Registers nothing new; Specialised: Music studio mixer only; New shared pattern: no.

# Goal
Visual polish v5 for the Mix assistant: the low items from planning/reports/UIREVIEW-AU-mix-tools-fix.md (P1–P4), plus the theme and window-size shots that were owed while the harness was paused. Bounded: no planner changes, no new analysis feed.

## Checkpoints
1. P1 stale status: clear `status` when the Target changes, when the held analysis version changes, and when `canUndo` turns false after an Apply status (global Ctrl+Z). Done when a DOM test shows the status gone after a store-level undo and after a Target change.
2. P2 action placement: render the step list first, then one row with Apply + Undo and the status line directly below it. That row must stay visible after Apply (with zero remaining steps the within-target line is one line). Done when the DOM test asserts the order list < Apply/Undo row < status, and the harness `visibleAfterApply` passes at 1280x800 and 1366x768.
3. P3 master label: `mixStepLabel('master', …)` reads "Master: −1.5 → +2.0 dB" (no repeated word). Done when the label test is updated and passes.
4. P4 help: put the "this build cannot run the analysis yet" sentence near the top of docs/help/music/mix-assistant.md, add real harness shots (when planning/NO-APP-HARNESS is gone), and propose the docs/help/COVERAGE.md row in the report. Done when the page is updated and the shots exist (or the report says "harness paused").
5. Shots in Mirage, Studio, Hardware, Light, Gray, Pink and High contrast at 1280x800 and 1366x768 (empty state + after Apply), only while the harness runs. Done when the report lists the shot paths, or says "harness paused".
6. typecheck, `test/mixAssistantDom.test.tsx`, the AGENT-PROMPT rule-8 UI test set, then commit `(<Agent>)`.

## Manager decisions
- The honest empty state stays (heading, Target segment, one line). Don't add buttons or an "Analyse" action until the production analysis feed exists (separate task).
- Undo may stay visible in the empty state when the last music undo step is "Apply mix suggestions" (FIX builder decision, accepted by the reviewer).
- Review-loop cap: this is the polish round. No new UIREVIEW/FIX round from it.
