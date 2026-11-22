# Task

Status: queued
Model: haiku
Id: L-rtl-studios
Release: 1.8.11b
Lane: A
Size: medium
Owns: src/renderer/src/ bounded studio RTL adapters/shared controls; test/ RTL interaction fixtures; docs/help/general/interface-direction.md
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules
Tests: npm run typecheck; existing gesture/selection tests; 1-2 representative real harness checks and matrix evidence
Depends: L-rtl-shell; earlier studio cores complete
Output: commit SHA(s) + planning/reports/L-rtl-studios.md

## Goal
Whole-suite RTL through shared primitives: Video/Music/Combined/Documents/Capture/Live/Image (those that exist at activation; absent ones labelled). Mirror reading navigation, not media pixels, audio channel roles, numeric units or time. Reuse TextSpec bidi caret/selection and accessible list alternatives.

## Numbered checkpoints
1. Audit (shared).
2. Studios. Done when: a per-studio matrix proves docking/keyboard/selection/drag/undo consistency, mixed-script caret, screen-reader/reduced-motion, content/time/channel invariance; real representative checks and screenshots; unavailable OS/assistive technology labelled untested. If more than 3 hours remain, split per studio (keep this Id's acceptance on the first part).
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/1.8.11/SHARED-ACCEPTANCE.md in full (binding). Never hide a feature to make RTL fit.
