# Task

Status: done
Id: UIREVIEW-ui-owner-pass-studios
Release: 1.8.4b
Lane: A
Model: opus
Size: small
Depends: FIX-ui-owner-pass-studios, FIX-ui-owner-pass-studios-repro2
Owns: planning/reports/UIREVIEW-ui-owner-pass-studios.md, planning/design/DESIGN-DECISIONS.md (append only)
Must-not-touch: src/, native/, stable data

## Goal
Independent review (template planning/templates/UIREVIEW-TEMPLATE.md) of FIX-ui-owner-pass-studios. Read the owner shots planning/reports/owner-shots-20261122/documents-editor.png, video-quick.png, video-advanced.png, musicvideo-advanced.png and the app shots planning/app/shots/owner-pass-*.png. Check: page gutter in Documents and Video Quick at 1366/2560/5120 wide; Documents tools collapsed with pressed-look toggles; Quick shows one step only, duration value + unit on one row; stale-rebuild banner only when needed; 1-item preview layout/background.
NOTE: the builder could not run the harness, so shots may be missing; report that as the first finding.

## Rules
One review + at most one fix round (review-loop cap).


## Moved from lane B (2026-11-22T22:45:20)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

