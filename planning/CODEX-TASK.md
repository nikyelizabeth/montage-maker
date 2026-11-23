# Task

Status: done
Id: FIX-AU-montage-UI-review
Release: 1.8.5
Lane: A
Model: opus
Agents: claude
Size: small
Depends: UIREVIEW-AU-montage-UI
Owns: the Auto Montage dialog/panel files changed by AU-montage-UI, src/shared commandOrganisation entry for combined.autoMontage, tests, planning/reports/FIX-AU-montage-UI-review.md
Must-not-touch: native/; project format; stable data; docs/automation/exposed-commands.json; themes

## Goal
Fix M1 and M2 from planning/reports/UIREVIEW-AU-montage-UI.md:
- M1: the command organisation/inventory must list only real access points (Ctrl K + Tools). Remove the claimed studio-bar "direct" control, or add it for real if the approved board shows it.
- M2: Leave out must be reversible. Add a "Left out (n)" list with Restore per clip, which doesn't discard the Keep/Shuffle work. One undo step per action.
L1 (render plan.notes near the EDL) and L2 (use the shared Notice) only if trivial.
The live app harness is PAUSED (planning/NO-APP-HARNESS): verify with component tests and typecheck, and write "harness paused" for shots.
The one re-review is queued by the manager (queue-hold/2200b20b-UIREVIEW-AU-montage-UI-fix.md, promoted after this).
