Status: done
Model: opus
Id: R12b3-UIREVIEW-R12b2-offline-processing-shots-review
Release: 1.6.13
Lane: A
Size: small
Depends: R12b2-offline-processing-shots-review
Owns: planning/reports/R12b3-UIREVIEW-R12b2-offline-processing-shots-review.md, planning/reports/fidelity (review images only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (template planning/templates/UIREVIEW-TEMPLATE.md; owner rules 2026-11-08). You did NOT build this. Review the "Offline processes" inspector group (src/renderer/src/components/music/ClipOfflineControls.tsx) in the Music Studio Clip inspector.
Evidence: planning/app/shots/r12b2-offline-{heading-mirage,mirage,light,hc,edited-mirage}-1366x768.png (check: planning/app/checks/r12b2-offline-processing.mjs, run via planning/hw.ps1 check after npm run build) and the copies docs/help/music/images/offline-processes-{mirage,light,hc}.png. Other themes (Studio, Hardware, Gray, Pink) and 1440x900 are not shot yet: shoot them if you judge it necessary.

Builder-noted observations to verify (not verdicts):
- Step rows are cramped at 1366x768: switch label, number field label, field and Up/Down/Remove wrap onto several lines and the number field label sits above the field in a narrow column; the lower panel shows only ~2 rows at a time.
- With Activity open the lower panel is small; the group heading and the steps are never visible together without scrolling.
- Up/Down/Remove are text buttons at the same weight as Add process / Apply.
- No command-registry / Ctrl K entry exists for "Offline processes" (cp2 was skipped: needs edits to src/shared/commands.ts, App.tsx, menuModel.ts, menuItems.ts, outside the Owns of R12b2).

## Checkpoints
1. Read every shot yourself. Table 1: element | expectation (docs/spec/ux-guidelines.md, sibling "Stretch & pitch" group) | app | difference | severity. Table 2: UX philosophy checks (priority tier, duplicates, labels, keyboard/focus, registry/Ctrl K access, 1366x768 usability, all themes readable).
2. Write planning/reports/R12b3-UIREVIEW-R12b2-offline-processing-shots-review.md with verdict PASS or FAIL.
3. High/medium findings: ONE fix task planning/queue-b/R12b3a-FIX-offline-processing-ui.md (Status: ready, Lane B or A as the Owns require) plus a follow-up review; at most one review round (CURRENT-RULES review-loop cap). Command-registry access goes in the fix task as a separate checkpoint (Owns must then include src/shared/commands.ts, src/renderer/src/App.tsx, src/shared/menuModel.ts, src/renderer/src/store/menuItems.ts, and lane A overlap must be checked).
4. Never change product code in this task. Commit the report with git add -f.


## Moved from lane B (2026-11-15T20:07:32)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

