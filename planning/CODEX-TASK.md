## STATE (updated 2026-11-07 by Claude)
Last commit: (cp1 commit pending, see git log)
Done: cp1 (dialogs: LibraryView x5, LibraryTransfer x5, RenderDialog x4, ProtectionDialogs x6, ProjectProtection x6 -> Dialog; role=dialog 60 -> 43; Dialog keeps a child's autoFocus). LibraryPickerDialog (wraps whole LibraryView, no title) intentionally left as modal.
Next action: cp2 Toggles (Preferences checkbox settings -> Switch), then cp3 Tabs, cp4 final (npm test, build, ui-gallery.mjs harness check via hw.ps1, docs:map, README, report).
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: UX-component-library-and-tokens-d
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-component-library-and-tokens-c
Owns: src/renderer/src/components (migration only), src/renderer/src/ui, docs/design-system, test/uiLibrary.test.ts, planning/app/checks
Must-not-touch: native/ audio callback code, export pipeline behaviour, encryption/protected-media logic inside dialogs (only their wrapper markup may change)

## Goal
Finish the migration part of 3434c cp2. Done: gallery (`?view=ui-gallery`, ui-gallery.mjs passes), docs, UnsavedDialog + PasteAttributesDialog -> Dialog, SplitView mode strip -> SegmentedControl. Baseline after 3434c: `npm run ui:audit` role=dialog 60, role=tab 4, role=switch 1, button class variants 135 (before 3434c: 61 / 5 / 1 / 136).

## Checkpoints
1. Dialogs: migrate `.modal-backdrop`/`.modal` dialogs without behaviour change, simplest first: LibraryView (6), LibraryTransfer (5), RenderDialog (4), then ProjectProtection (6) and ProtectionDialogs (6) wrapper markup only. Forms: keep the `<form>`/submit logic by giving the form an id and using `form=` on the action buttons, or put the form inside Dialog children. Escape/backdrop rules: `dismissible={false}` where the old dialog ignored them (busy, destructive confirmations). Done when: `npm run ui:audit` role=dialog <= 45, related tests pass, one harness check (a migrated dialog opens, traps focus, closes with Escape).
2. Toggles: on/off checkbox settings -> Switch (Preferences first). `.mu-toggle` mute/solo/arm are pressed-state buttons, not switches: migrate them to `Button selected`/IconButton, not Switch. Done when: role=switch >= 10 in ui:audit and existing tests pass.
3. Tabs: InspectorShell, LowerPanel and BrowserView tab strips -> Tabs only where the markup allows (BrowserView tabs have close buttons: extend Tabs with an optional trailing action first, or leave and record why). Done when: role=tab strips use the library or the reason is in the report.
4. Final: full `npm test`, `npm run build`, typecheck, `npm run docs:map`, update the Migration status paragraph in docs/design-system/README.md, report planning/reports/UX-component-library-and-tokens-d.md.

## Manager decisions (already made)
- Native select/range/checkbox stay the base of Select/Slider/Checkbox.
- Dialog role is `dialog` (the old UnsavedDialog `alertdialog` became `dialog`; accepted in 3434c).
- Mute/solo/arm are Buttons with `selected`, never Switch.
- Do not touch encryption or protected-media code inside dialogs; only the wrapper markup.
- Bundling fonts needs a docs/DEPENDENCIES.md OFL note first; still deferred.
