# Task

Status: queued
Id: FIX-ui-owner-pass-studios-review
Release: 1.8.4b
Lane: A
Model: opus
Size: small
Depends: UIREVIEW-ui-owner-pass-studios
Owns: src/renderer/src/styles.css, src/renderer/src/components/documents/DocumentsWorkspace.tsx, src/renderer/src/components/TimelineView.tsx, planning/app/checks/owner-pass-studios.mjs, planning/reports/FIX-ui-owner-pass-studios-review.md
Must-not-touch: native/, stable data

## Goal (from planning/reports/UIREVIEW-ui-owner-pass-studios.md)
1. F1: find why the "Library or settings changed · Rebuild..." banner shows on the fresh 2-photo owner-pass fixture; fix the condition or the fixture (TimelineView.tsx ~901, store/project.ts recipeHash). Done when a fresh project shows no banner and an edited one does.
2. F2: Light theme: selected Documents list item and tab have white text on pale pink; raise contrast with tokens. Check every theme.
3. F3: extend the harness check: shot Documents with Tools open (pressed toggles) and Video Quick step 2 (duration value + unit on one row), Mirage + Light, 1366 and 2560; Read them and fix any defect.
4. F4: add a 1-item fixture shot of the Preview step; fix white/black halves if reproduced.
Done when: re-shoot, Read both owner shots and app shots, typecheck, qaUi/shortcutSnapshot/automation/uiSecurity tests; full npm test if CSS changed.
A new review `1600t9f-UIREVIEW-ui-owner-pass-studios-review` is NOT queued (review-loop cap).
