## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (cp2 part 8: ExportSetup)
Done: cp1, cp2 partial (Assign, Relink, Titles, Suggestions, Preferences, UpdateNotice, ThumbnailDialog, App.tsx x2, ConvertView, ExportSetup, HomePage x3, LibraryView picker migrated to ui/Dialog; a11yKeyboard test 7/7 pass)
Next action: cp2 - continue migrating legacy `.modal-backdrop` dialogs one file at a time (remaining: LayoutDesigner, PerformanceDialog, ProfileManagerDialog, SetupWizard x2, SecurityDialog), keeping CommandSearch and Thumb.tsx as variants. InstallUpdateFlow done; BrowserView/TourOverlay covered-checks now also match `.ui-scrim`.
Failing: none (typecheck clean; no unit tests cover Relink/Titles). Note: commit d0e4a924 changed line endings across src/renderer/src/styles.css (220-line diff, only 4 real lines); git restore/checkout were refused, so it was left. Use Edit on styles.css with care (CRLF).
Files in progress (uncommitted): none of mine (planning/CODEX-LOG.md, CODEX-TASK.md are runner edits)

# Task

Status: ready
Model: sonnet
Id: UX-first-run-dialogs-and-splash
Release: 1.6.8
Lane: A
Size: large
Depends: UX-app-wide-design-standard
Owns: src/renderer (every dialog/modal component, ui/Dialog.tsx, styles), src/main (splash window), test/, planning/app/checks, docs/help
Must-not-touch: native/, export pipeline, encryption/profile security logic (presentation only)

## Goal
Checkpoints 2-3 of UX-first-run-and-installer. Audit table: planning/reports/UX-first-run-and-installer.md (read it first).

## Checkpoints
1. Extend ui/Dialog.tsx: sizes S/M/L, fixed button order (primary/secondary/quiet), Enter = primary, danger variant naming the object, no stacked modals. Done when: keyboard/focus tests pass (node --import ./test/ts-hooks.mjs --test).
2. Migrate the legacy `.modal-backdrop` dialogs listed in the audit (leave CommandSearch and Thumb full preview as documented palette/viewer variants). Done when: grep for `className="modal-backdrop"` shows only those two; typecheck passes.
3. Locate and migrate the dialogs the audit lists as not found (splash, crash notice, lock/unlock, New Music, New Project). Done when: table updated.
4. Splash/intro per original task cp3. Done when: screenshot + startup timing within noise.
5. Screenshots of 6 dialogs in Mirage + one other theme via planning/hw.ps1 check; update report.

## Manager decisions
- Security dialogs (ProfileManager, SecurityDialog): markup/styling only, existing tests stay green.
- Skip is always visible; Esc closes non-destructive dialogs.
