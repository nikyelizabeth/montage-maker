# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-CE-sync-lock-fix
Release: 1.6.18
Lane: A
Size: small
Depends: FIX-CE-sync-lock-review
Owns: planning/reports/UIREVIEW-CE-sync-lock-fix.md, planning/reports/fidelity (review images only)
Must-not-touch: src/, native/, test/, scripts/, SIGNOFF.md, any baseline

# Goal
Second and last review round (review-loop cap). Re-read the shots from FIX-CE-sync-lock-review and the findings in planning/reports/UIREVIEW-CE-sync-lock.md. Only blocking or major defects open another fix; minor polish goes to queue-hold. Write the report with verdict PASS or FAIL, then set Status: done. Commit the report (git add -f).
