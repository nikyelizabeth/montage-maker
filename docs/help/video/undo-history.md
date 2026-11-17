# Undo history (this session)

The **History** panel lists the named edits you have made in this session. Click a step to jump back or forward. It is not the same as [Version history](version-history.md) (saved copies of the project file).

![History panel with named undo steps and a greyed redo branch (Mirage)](images/undo-history-mirage.png)

## Use it

1. Make a few edits (timeline, Inspector, Music, or an assistant/op batch). Each named change is one step.
2. Choose **Edit › Undo history…** (or search **Undo history** with Ctrl K).
3. The list shows the newest step at the top, with a short time (“just now”, “12s ago”, or a clock time). The current tip is highlighted.
4. Click an earlier step to undo back to that point. Steps you jumped past move into the **Redo** section and look greyed.
5. Click a greyed redo step to go forward again. A new edit after a jump clears the redo branch.
6. Use the pop-out control on the panel header to open History in its own window (same session stack as the main window).

## Shortcuts

- **Ctrl+Z** / **Ctrl+Y** (or your remapped chords): undo / redo one step without opening the panel.
- **Edit › Undo history…**: open or focus the panel (or its pop-out).

## Limits and troubleshooting

- History is **this session only**. It is never saved in the project file or the autosave. Opening another project, locking a protected project, or replacing the document clears the list and closes the panel so it does not reopen empty after unlock.
- An app lock, profile switch, or decoy session also closes the panel chrome (the list was already empty or belongs to another session).
- Undo cannot remove a project’s own password or bring back sealed media after a lock: the password record sits outside the undo stack, and a lock replaces the open document.
- Pop-out History windows dock when you open or replace a project.
- This is not File › Version history… (named/automatic file versions on disk).

## Interface levels

The same panel in Quick, Standard and Pro.

## Evidence

Release 1.8.0 / TL-history + TL-history-b: `test/historyPanel.test.ts` (H1–H10), harness `planning/app/checks/tl-history.mjs`, plan `docs/spec/2026-11-17-history-panel-plan.md`.
