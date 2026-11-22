# Task: UI review of M87-fx-rack-ui (UIREVIEW-fx-rack-ui)

Status: queued
Model: sonnet
Id: M87-UIREVIEW-fx-rack-ui
Release: 1.8.7
Lane: A
Size: small
Depends: M87-fx-rack-ui
Owns: docs/ review findings only, planning/reports/ (review report)
Must-not-touch: product code, stable checkout/data, runner/release scripts, queue files except the one allowed fix task
Tests: none (review task; reads images and tests the UI in the harness only where needed)
Output: review report with difference table and verdict

Preservation: UI review step (owner 2026-11-08 17:30 PT).

## Goal and acceptance
Independent UI review of M87-fx-rack-ui, following planning/templates/UIREVIEW-TEMPLATE.md. Read the board images (planning/designs/concept/) and the app screenshots, write a difference table (element | board | app | fixed/MISSING-with-reason) and a verdict. Also check usability (discoverability, organisation, consistency), not only the look (ux-excellence directive).

## Numbered checkpoints
1. Read the template and the board images; read the app screenshots from M87-fx-rack-ui. Done when the difference table has every visible element.
2. Verdict: on high or medium differences queue ONE fix task `50911a-fx-rack-ui-fix.md` and a new review after it (review-loop cap: at most one UIREVIEW + one fix round; further differences go to planning/queue-hold for visual polish). Done when the report names the fix file or states none is needed.
3. Write the review to planning/reports/UIREVIEW-fx-rack-ui.md; set Status done.

## Manager decisions
- Model is sonnet, not opus: the owner rule says no Opus without the owner.
- Review does not edit product files.
