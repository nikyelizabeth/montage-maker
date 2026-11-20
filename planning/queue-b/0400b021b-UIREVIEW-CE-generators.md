# Task

Status: queued
Model: opus
Id: UIREVIEW-CE-generators-2
Release: 1.6.17
Lane: A
Size: small
Depends: FIX-CE-generators-review
Owns: planning/reports/UIREVIEW-CE-generators-2.md, planning/reports/fidelity (review images only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md, any baseline

# Goal
Second and final review (review-loop cap) of the Generators UI after `FIX-CE-generators-review`. Read the new shots (selected bars clip with the inspector Generator group, Ctrl K, Missing slate, 3 themes) and the help page. Write the report with a PASS/FAIL verdict and a difference table. Never change product code. Any remaining items go to queue-hold. Commit with `git add -f`.
