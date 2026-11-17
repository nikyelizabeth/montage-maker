# Task
Status: ready
Overlap-ok: yes
Model: opus
Agents: claude-opus
Id: UIREVIEW-FIX-R12b-EP2-modulation-review
Release: 1.6.12
Lane: A
Size: small
Depends: FIX-R12b-EP2-modulation-review
Owns: planning/reports/UIREVIEW-FIX-R12b-EP2-modulation-review.md, planning/app/checks/uireview-mixer-modulation.mjs, planning/app/shots/uireview-mixer-modulation-*
Must-not-touch: stable checkout/data; runner/release scripts; src/** (review only)
Patent: none known
Tests: harness review check only (desktop mode)

# Goal
Final independent UI review (template planning/templates/UIREVIEW-TEMPLATE.md) of the Modulation dialog after FIX-R12b-EP2-modulation-review. Re-run `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-mixer-modulation.mjs <size>` at 1366x768 and 1440x900, Read the new shots (top/envelope/steps/midi/keyboard mirage + Steps card in all 7 themes) and check every finding #1–#7 of planning/reports/UIREVIEW-R12b-EP2-modulation.md is fixed, plus regressions (keyboard walk, Esc, list scroll, 7 themes).

## Checkpoints
1. Difference table (finding | before | after | fixed?) + verdict in the report. Done when every finding has a row.
2. Review cap reached: this is the last round. Remaining high/medium -> ONE queue-hold task; low -> queue-hold polish. Done when the verdict is written and any leftover file exists.
