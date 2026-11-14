# Task
Status: queued
Model: sonnet
Agents: claude
Id: FIX-PARITY-DAW-mix-pro-review
Release: 1.6.13
Lane: B
Size: small
Depends: UIREVIEW-PARITY-DAW-mix-pro
Owns: src/renderer/src/components/music/MemoryLocationsPanel.tsx, src/renderer/src/components/music/memoryLocations.css, src/renderer/src/components/music/Mixer.tsx (SoloButton and the strip "…" menu entries only), src/renderer/src/components/music/mixer.css (solo-safe indicator rule only), docs/help/music/monitoring.md, docs/help/music/memory-locations.md, docs/help/music/images/memory-locations.png, docs/help/music/images/automation-write-mode.png, docs/help/music/images/solo-safe.png, planning/app/checks/parity-daw-mix-pro.mjs, planning/app/shots, planning/reports/FIX-PARITY-DAW-mix-pro-review.md
Must-not-touch: native/, src/shared/ (model/commands unchanged unless the strip menu needs an existing command id), test/ui/baselines, planning/reports/fidelity/SIGNOFF.md
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicMixer.test.ts test/memoryLocations.test.ts test/automationModes.test.ts test/automationControl.test.ts

## Goal
Fix the medium findings of planning/reports/UIREVIEW-PARITY-DAW-mix-pro.md (read it first). Shared components and design tokens only (docs/design-system/, docs/spec/ux-guidelines.md); no raw colours/sizes.

## Checkpoints
1. M1 Memory locations dialog spacing: add `memoryLocations.css` (imported by the panel) with token gaps between the filter, the list, the action row and the Name field, and a gap between Add / Recall / Remove (or use the shared button-row/Stack layout if one exists). Done when: re-shot `parity-mix-pro-memory-1366.png` shows clear, even spacing; Read the image and compare with the old one in the report.
2. M3 Solo-safe visible: on aux return strips the S button shows a visible solo-safe state (token-based marker, e.g. an outline or small dot, distinct from "soloed"), and the strip's existing "…" menu (or its context menu) gets a checked "Solo safe" entry that runs the same `setTrack soloSafe` command (one undo step). Ctrl+click stays. Done when: musicMixer tests pass, and a harness shot with one return (solo safe on) and one return (off) shows the difference at 1366x768 in Mirage and Light themes.
3. Harness + help images: fix the check's dialog close step (the close button is "×"; use its aria-label or Escape), add a step that opens the automation mode menu on the lowest/rightmost strip and asserts the menu box is inside `window.innerWidth/innerHeight` (shot `parity-mix-pro-automenu-1366.png`), and add a return strip solo-safe step (shot `parity-mix-pro-solosafe-1366.png`). Refresh `docs/help/music/images/memory-locations.png` and `automation-write-mode.png` from the new shots (`npm run help:shot -- <src> <dst>`), add `solo-safe.png` to monitoring.md. Done when: the check prints ok true with all steps pass, and each help image (Read it) shows only the feature it documents.
4. Report planning/reports/FIX-PARITY-DAW-mix-pro-review.md with a self-review table (element | before | after | fixed) and the real test/check output. Commit each checkpoint; no new UIREVIEW (review-loop cap).

## Manager decisions (already made by the reviewer)
- No second UIREVIEW round: self-review with shots in the report.
- Keep Ctrl+click on S as a shortcut; the visible indicator and a menu entry are added, not a new button on the strip (Mixer mockup intent).
- Help pages keep neutral wording; no third-party product names.
