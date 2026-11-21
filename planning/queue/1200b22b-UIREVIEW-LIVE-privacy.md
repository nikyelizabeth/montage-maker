# Task

Status: queued
Id: UIREVIEW-LIVE-privacy-2
Release: 1.7.0
Lane: A
Model: opus
Size: small
Overlap-ok: yes
Depends: FIX-LIVE-privacy-review
Owns: planning/reports/UIREVIEW-LIVE-privacy-2.md
Must-not-touch: product code; stable checkout/data; runner/release scripts; queues
Tests: none (read-only review)
Patent: none
Common: planning/templates/UIREVIEW-TEMPLATE.md

# Goal
Re-review privacy curtain after FIX-LIVE-privacy-review. Read the new shots (all themes, off state, recording + curtain with Stop, notify-warn). Confirm M1-M4 in planning/reports/UIREVIEW-LIVE-privacy.md are resolved. PASS only with 0 critical/high; remaining medium/low go to queue-hold (review-loop cap), not another fix.
