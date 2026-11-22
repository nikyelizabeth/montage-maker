# Task

Status: queued
Id: 1500b22b-UIREVIEW-IMG-retouch
Release: 1.7.3
Lane: A
Model: opus
Agents: claude-opus
Size: small
Depends: 1500b22a-FIX-IMG-retouch-review
Owns: planning/reports/UIREVIEW-IMG-retouch-2.md
Must-not-touch: product code, stable checkout/data, runner/release scripts
Tests: none (read-only review); Read the new shots
Patent: none
Common: planning/templates/UIREVIEW-TEMPLATE.md

# Goal
Re-review the Image Studio Retouch tab after 1500b22a: confirm the three medium findings in planning/reports/UIREVIEW-IMG-retouch.md are fixed (tab row fit, brush-size cursor ring, round source ring on non-square pictures) in Mirage, Light and High contrast. Read every shot yourself.

# Acceptance
Difference table + verdict; PASS only with 0 critical/high. Per the review-loop cap, any remaining difference goes to queue-hold, not a new fix round.
