## STATE (updated 2026-11-12T23:30 by claude-opus)
Last commit: (this commit) PLAN-foundations-milestone: milestone doc + 5 proposed tasks
Done: milestone doc, FS1z/FS2a-d proposed, RELEASE-MAP row, report
Next action: owner yes on planning/roadmap/FOUNDATIONS-MILESTONE.md, then manager places FS1z
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: PLAN-foundations-milestone
Release: Foundations (after 1.6.11, before 1.6.12 â€” version number set at planning)
Lane: A
Size: medium
Depends: 3514q (+ follow-ups) report reviewed by the OWNER
Owns: planning/roadmap/RELEASE-MAP.md (insert milestone row), planning/roadmap/FOUNDATIONS-MILESTONE.md (new), queue task files for the milestone, planning/reports
Must-not-touch: product code

# Goal
Owner 2026-11-09 16:15: "I want this done" â€” Montage Core + composition + CIR + formal time + reproducible execution + transactional state + capability backends + self-describing platform.
After the owner has reviewed 3514q's findings: write the Foundations milestone â€” only the items rated ADOPT NOW / CONTRACTS ONLY, in the shape verify â†’ fix proven deficiencies â†’ prove (reference production, headless render, failure injection, the architecture acceptance tests) â†’ no-regression vs baselines. Each task: size/risk estimate, compatibility adapter or incremental migration, rollback plan, acceptance tests, go/no-go gate. Bounded scope; real-time audio boundaries untouched except to strengthen them. Insert the milestone into RELEASE-MAP and renumber nothing else without telling the owner. Present the milestone task list to the owner for a final yes before the first implementation task becomes ready.


## SUPERSEDED IN PART (owner 2026-11-09 22:50, O-10)
The large Foundations milestone is deferred until after 1.0. A bounded pre-1.0 Foundations Core is planned by queue-b/3487-PLAN-foundations-core-pre-1.0.md. Keep this file for after 1.0.

## RESTORED (owner revised direction 2026-11-09 22:57)
The superseded note above no longer applies: Foundations is scheduled by dependencies/readiness, starting with the Foundations Core (queue-b/3487) and continuing at the appropriate milestones.
