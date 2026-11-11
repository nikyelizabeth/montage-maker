# Task

Status: queued
Model: sonnet
Id: FIX-UIREVIEW-UX-preview-empty-background-right-click
Release: next private build
Lane: B
Size: small
Depends: UIREVIEW-UX-preview-empty-background-right-click
Owns: src/renderer/src/components/PreviewPanels.tsx, src/shared/montage/previewBgMenu.ts, test/previewBgMenu.test.ts, planning/app/checks/ux-preview-empty-bg-menu.mjs, planning/app/shots/ux-preview-empty-bg/, planning/reports/FIX-UIREVIEW-UX-preview-empty-background-right-click.md
Must-not-touch: src/renderer/src/components/PanelMenu.tsx, src/shared/montage/panelMenu.ts (panel menu must stay unchanged), native/, any baseline

# Goal
Fix the review findings in planning/reports/UIREVIEW-UX-preview-empty-background-right-click.md (one round only).

## Checkpoints
1. Image from library: in the harness, make sure the Library snapshot actually contains the photo; if "Image from library…" is still disabled with an image in the Library, fix the gate (`hasLibraryImage`, PreviewPanels.tsx ~568). Done when a shot shows the enabled submenu listing the asset and picking it adds a background layer (harness assert).
2. Rename background… disabled: add a title/reason ("Right-click a background layer to rename it") in previewBgMenu.ts; unit test covers it.
3. Harness: after Add and after Split, press Undo and assert the layer count returns; shoot once.
Run typecheck, test/previewBgMenu.test.ts, the harness check via planning/hw.ps1. Commit with (Agent) suffix.

## Manager decisions
- Gradient stays disabled; panel menu untouched; no new UIREVIEW beyond the cap (further differences go to queue-hold).
- Note: touches src/renderer, so the runner may route this to lane A.
