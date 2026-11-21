# Task

Status: done
Model: opus
Id: UIREVIEW-LAY-pip
Release: 1.6.22
Lane: A
Size: small
Depends: LAY-pip
Owns: planning/reports/UIREVIEW-LAY-pip.md; follow-up FIX task file only if high/medium findings (manager places)
Must-not-touch: product code unless filing a FIX task; stable checkout/data; runner/release scripts; queues (except naming FIX Id in report)
Tests: none (read-only review); Read board/app PNGs per UIREVIEW-TEMPLATE
Patent: none
Common: planning/templates/UIREVIEW-TEMPLATE.md

# Goal
Independent UI review of LAY-pip (picture-in-picture S/M/L + split templates) against design intent and ux-guidelines: usability, discoverability, all themes readable, no clipped chrome at 1366Ã—768, shortcuts/undo names consistent with existing Inspector/Layers Place.

# Acceptance
- Difference table (element | expected | app | severity) in the report.
- Verdict PASS only with 0 critical/high; medium â†’ one FIX follow-up + re-review Ids reserved (review-loop cap).
- Reviewer Reads real harness shots from LAY-pip (not text-only).

# Evidence
- Help / harness: `planning/app/shots/lay-pip-1366x768.png`, `docs/help/video/images/lay-pip-1366x768.png`
- Builder report: `planning/reports/LAY-pip.md`
- No dedicated concept board for PiP; review against Layout gallery + Layers Place patterns and ux-guidelines.

# Checkpoints
1. Read the harness PNG(s) yourself.
2. Write `planning/reports/UIREVIEW-LAY-pip.md` with verdict + difference table + usability table.
3. If high/medium: one FIX task + re-review Ids; else Status done.


## Moved from lane B (2026-11-20T22:03:35)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

