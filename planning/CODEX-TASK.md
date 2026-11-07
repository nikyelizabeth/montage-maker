## STATE (updated 2026-11-07 by Claude)
Last commit: d2cdc49b 1.6.8 UX-first-run-dialogs-and-splash cp1: Dialog sizes S/M/L, Enter runs primary, danger variant
Done: cp1, cp2 partial (AssignDialog migrated to ui/Dialog)
Next action: cp2 - continue migrating legacy `.modal-backdrop` dialogs one file at a time (list in planning/reports/UX-first-run-and-installer.md; next RelinkDialog, TitlesDialog), keeping CommandSearch and Thumb.tsx as variants.
Failing: none (a11yKeyboard.test.tsx 7/7, typecheck clean)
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
