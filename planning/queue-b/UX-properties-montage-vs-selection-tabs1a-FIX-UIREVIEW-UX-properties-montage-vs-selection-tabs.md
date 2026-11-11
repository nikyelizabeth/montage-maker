# Task

Status: queued
Model: opus
Id: FIX-UIREVIEW-UX-properties-montage-vs-selection-tabs
Release: next private build
Lane: A
Size: small
Depends: UIREVIEW-UX-properties-montage-vs-selection-tabs
Owns: src/renderer/src/components/InspectorShell.tsx, src/renderer/src/styles.css (Properties mode rules only), planning/app/checks/ux-properties-montage-selection.mjs, planning/reports/FIX-UIREVIEW-UX-properties-montage-vs-selection-tabs.md
Must-not-touch: native/, scripts/, any baseline, planning/reports/fidelity/SIGNOFF.md, individual clip/export editors

# Goal
Fix the differences from planning/reports/UIREVIEW-UX-properties-montage-vs-selection-tabs.md. Read the report first. Follow CURRENT-RULES "UI tasks: self-check" and all-themes gate. CSS change => run full `npm test` before the last commit.

## Checkpoints
1. Remove the permanent explanation paragraph in the Montage summary; move its text behind a small "?" InfoTip/popover (or tooltip) using the shared component. Done when the Montage shot shows no paragraph and the "?" reveals the text.
2. Make the scope chip next to search non-interactive-looking or remove it (header already states scope). Done when no clickable-looking duplicate remains.
3. Add Ctrl+1 / Ctrl+2 to the Montage/Selection tab tooltips (title/aria-keyshortcuts) and confirm they appear in the Shortcuts list; if absent, add the entries via the shared registry without new global bindings.
4. Shoot Montage, Selection-one, Selection-multi (with differing values to show "Mixed"), Selection-empty, and Music Video Selection in EVERY theme (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast); fix any contrast/clipping issue found. Save under planning/reports/FIX-UIREVIEW-UX-properties-montage-vs-selection-tabs/ (git add -f).
5. Typecheck, inspector tests, harness check ux-properties-montage-selection.mjs, full npm test; report with difference table.

## Manager decisions
- One fix round only; remaining polish goes to queue-hold.
- Mode persistence, Ctrl+1/2 scope and Montage section reuse stay as built.
