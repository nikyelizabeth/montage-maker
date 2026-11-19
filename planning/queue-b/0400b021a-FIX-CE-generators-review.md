# Task

Status: queued
Model: sonnet
Id: FIX-CE-generators-review
Release: 1.6.17
Lane: B
Size: small
Depends: CE-generators
Owns: planning/app/checks/ce-generators.mjs, planning/app/shots/ce-generators-*, docs/help/video/generators.md, docs/help/video/images/ce-generators-*, planning/reports/FIX-CE-generators-review.md
Must-not-touch: native/, test/ui/baselines, planning/reports/fidelity/SIGNOFF.md

# Goal
Fix the findings of `planning/reports/UIREVIEW-CE-generators.md`. Evidence and help only; change product code only if a shot reveals a real defect, and say so in the report.

## Checkpoints
1. Extend the harness check so the Mirage shot shows a **colour-bars generator clip on the Video lane, selected**, with the Selection tab of Properties showing the Generator group. Done when the shot shows both.
2. Add a shot of Ctrl K filtered on "Insert" showing the four generator commands, and a shot of the Missing generator slate (unknown kind) in the preview. Done when both PNGs exist and have been read.
3. Add a "Generators" caption or group label on the Library toolbar only if that is cheap; otherwise record it as a decision. Consider the toolbar's height at 1366x768.
4. Shoot Mirage, Light and High contrast. Done when all three were read.
5. Help: state that preview bars are approximate while export is exact. Update the captions to match the new images, and regenerate the offline help.
6. Report, commit on lane-b.

## Manager decisions
- Review-loop cap: one fix round only; further items go to queue-hold.
