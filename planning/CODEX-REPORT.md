# HW-SCARLETT-2f-xrun-counter-input-picker-soak (re-promoted)

Agent: claude-opus
Result: done
Journey status: no journey stage changed (hardware/engine evidence only).

Re-promoted task; all 3 checkpoints were already done and committed: cp1 a9f767b63 (shared-mode xrun filter, 60 s shared 441 xruns 739 -> 0, forced underflow counts 1 in mm-xrun-test), cp2 143cd6d8f (Record input picker, roundTripInput 3/3), cp3 e751d2f12 (HW-SCARLETT-2g 1 h A7 soak PASS: xruns 0, callbackOverruns 0, recDropped 0, recGaps 0). Nothing redone, no code changed, no commands re-run.
Full report: planning/reports/HW-SCARLETT-2f-xrun-counter-input-picker-soak.md (section "Re-promotion 2026-11-18").
Follow-up: planning/queue/3499ulbb-HELP-round-trip-input-picker.md (devices.md still says "output 1 to input 1"; confirm shot predates the picker).
Dirty paths on entry (not mine, not committed): many planning/app/shots/*, planning/queue*/ deletions, planning/app/checks/ux-export-versions.mjs, planning/design/UX-ORGANISATION-MAP.md, planning/reports/FLAKY-CANDIDATES.md, planning/reports/UI-FEATURE-INVENTORY.md, planning/roadmap/DEFERRED-FEATURES.md.
Manager: planning/queue/3499ulb-HW-SCARLETT-2f-* should not be promoted again.
