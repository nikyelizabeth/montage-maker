## STATE (updated 2026-11-07 by Claude)
Last commit: b4713d65 cp2 (part) Button tone, Strip+Mixer mute/solo/arm migrated (Claude)
Done: cp2 code (Button tone; Strip, Mixer mute/solo/arm/invert/post/lock, RecordInputs arm/monitor, InsertStrip bypass all on Button; musicStudio harness screenshot NOT taken, list in report); cp1 (Tabs testId/controls/trailing/null value; LowerPanel migrated; BrowserView tabs NOT migrated: draggable tab divs with nested close button + context menu + cross-window drop do not fit a plain tab button, kept as is)
Next action: cp4 (remaining .modal-backdrop dialogs to role=dialog <= 25, simplest first; then full npm test, build, docs:map, README paragraph, report, hand-off into queue/3435h, log line). cp3 done: Switch hideLabel, Preferences notification table on Switch, ui:audit role=switch 16.
Failing: none
Files in progress (uncommitted): none of mine; pre-existing dirty planning/* files (CODEX-LOG, CODEX-TASK, deleted queue/report files) left uncommitted

# Task

Status: ready
Model: sonnet
Id: UX-component-library-and-tokens-e
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-component-library-and-tokens-d
Owns: src/renderer/src/components (migration only), src/renderer/src/ui, docs/design-system, test/uiLibrary.test.ts, planning/app/checks
Must-not-touch: native/ audio callback code, export pipeline behaviour, encryption/protected-media logic inside dialogs (wrapper markup only)

## Goal
Finish what 3434d left (see planning/reports/UX-component-library-and-tokens-d.md). Baseline: role=dialog 43, role=switch 12.

## Checkpoints
1. Tabs extensions: optional per-tab `testId`, `controls`, trailing action slot, and "no tab selected". Then migrate BrowserView tabs and LowerPanel (move the collapse button out of the tablist; keep `data-testid="lower-tab-*"`). Done when: uiLibrary tests cover the new props and the music/browser tests pass.
2. Button `selected` per-kind colour (mute warn, solo ok, arm danger) with the check cue and forced-colors outline; migrate `.mu-toggle` in Strip, Mixer, RecordInputs, InsertStrip. Done when: existing music tests pass and one harness screenshot (musicStudio on) shows the strips.
3. Switch with visually-hidden label for table cells; notification table in Preferences. Done when: role=switch >= 16.
4. Remaining `.modal-backdrop` dialogs, simplest first, same rules as 3434d. Done when: role=dialog <= 25. Final: full `npm test`, `npm run build`, `npm run docs:map`, README migration paragraph, report.

## Manager decisions (already made)
- Mute/solo/arm are Buttons with `selected`, never Switch.
- Dialog autoFocus of a child wins over first-control focus (done in 3434d).
- Do not touch encryption or protected-media code inside dialogs.


Manager note 2026-11-07 06:13 PT: this is the LAST component-library slice. Finish these checkpoints; any migrations still remaining after this go into the existing design tasks (3435h app-wide rollout / 3435h4 studio organization) as a listed hand-off in your report, not a new 3434x follow-up. Write the follow-up list into the report and append it to queue/3435h-UX-app-wide-design-standard-and-themes.md under "Hand-off from component library".
