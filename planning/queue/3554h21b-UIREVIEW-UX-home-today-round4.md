# Task

Status: queued
Model: opus
Id: UIREVIEW-UX-home-today-round4-2
Release: 1.6.11
Lane: A
Size: small
Depends: FIX-UIREVIEW-UX-home-today-round4
Owns: planning/reports/UIREVIEW-UX-home-today-round4-2.md
Must-not-touch: src/, test/, baselines, planning/reports/fidelity/SIGNOFF.md

## Goal
Independent second UI review (template planning/templates/UIREVIEW-TEMPLATE.md) of Home after the fix in planning/reports/FIX-UIREVIEW-UX-home-today-round4.md. Read planning/designs/concept/HomeV7.png and planning/app/shots/fixtures/home-today-round4.png, write the difference table and verdict.

## Checkpoints
1. Read both images and the first review table (planning/reports/UIREVIEW-UX-home-today-round4.md). Done when: every old row is marked fixed / still open.
2. Check the open item: Continue hero with "Resume at bar N" was never shot (fixture has no open resume project). Seed one if the harness allows; else record it as MISSING with reason.
3. Review-loop cap: this is the last round. Remaining differences go to planning/queue-hold, not another fix task.

## Manager decisions
- Tools help text sits behind the shared InfoTip ("i"), not "?" (reused shared component, accepted).
- Library and Jobs open from the right-column cards; their tiles are not shown in the Home tools grid.
- Home baselines (test/ui/baselines/home-*) need a manager-signed refresh; not part of this review.
