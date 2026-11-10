# Task

Status: queued
Model: opus
Id: FIX-UX-shortcut-presets-and-editor-review
Release: 1.6.11
Lane: B
Size: small
Depends: UIREVIEW-UX-shortcut-presets-and-editor
Owns: src/renderer/src/components/ShortcutsDialog.tsx, planning/app/checks/ux-shortcut-editor.mjs, docs/help/settings/keyboard-shortcuts.md, docs/help/settings/images/keyboard-shortcuts-mirage.png
Must-not-touch: native/, src/main/, src/shared/, any baseline, planning/reports/fidelity/SIGNOFF.md

# Goal
Fix the medium findings in planning/reports/UIREVIEW-UX-shortcut-presets-and-editor.md.

## Checkpoints
1. Remove the permanent footer hint line. Put the shortcut explanation behind a small "?" button (popover) using the shared pattern. Reword it accurately: "A preset swaps the key layout. Your changes stay on this profile. Import is refused if keys conflict." Done when: the harness shows no footer paragraph and the "?" popover opens.
2. Even section-header spacing (FILE / TOOLS / SECURITY); keep the Set/Reset columns fixed (reserve the Reset slot); per-row `aria-label` such as "Set shortcut for Save". Done when: the Mirage shot shows equal group gaps and a test or harness check asserts the aria-labels.
3. Harness: shoot the dialog in every theme (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast) and at 1366x768. Also capture the conflict message (set a key already in use) and the key-capture state. Read every shot and fix any clipped or low-contrast control. Done when: shots exist and are listed in the report.
4. Refresh docs/help image. Run `npm run typecheck` and the relevant tests (`test/keymap.test.ts`, `test/shortcuts.test.ts`, qaUi raw-controls test).
5. Report plus a difference table. Queue `3554b1b-UIREVIEW-UX-shortcut-presets-and-editor.md` only if it does not already exist (one review round only).

## Manager decisions
- Keep neutral preset names; keymap stays in the renderer store (persistence is `3554ba`).
- No new shared pattern: reuse the existing "?" popover.
