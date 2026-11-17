# Keyboard shortcuts

Open **Help → Keyboard shortcuts** to see every command that has a key, change a key, pick a preset, or import/export a map. The same list feeds menus, Command Search and the keys that run while you work.

## Use it

1. Choose **Help → Keyboard shortcuts**.
2. Pick a **Preset** (Default, Video NLE, Color timeline, Pro audio, Music production, or Session loop). Names are neutral layout labels, not other products.
3. Type in **Search** to filter by command name or key.
4. Click **Set** beside a row, then press the new key combination. Conflicting keys are refused with a note.
5. **Reset** on a row restores that command’s built-in key. **Export** copies the map as JSON; **Import** pastes a map back (refused if it has conflicts).

Changes stay on this profile (local to the app data for this install). They do not travel inside a project file.

![Keyboard shortcuts editor](images/keyboard-shortcuts-mirage.png)

## Shortcuts

| Action | How |
| --- | --- |
| Open the editor | Help → Keyboard shortcuts |
| Command Search | Ctrl+K, also Ctrl+Shift+P (Default preset) |
| Blade at playhead (timeline) | Ctrl+B (was Ctrl+K before 1.6.10) |

## Limits and troubleshooting

- A key that another command already uses in a colliding scope is refused; the note names the other command.
- System-reserved chords (for example Alt+F4 / Alt+Tab on Windows, Cmd+Q / Cmd+Tab on macOS) cannot be assigned; the editor shows the same refuse note as for conflicts.
- Import only accepts Montage Mirage shortcut JSON (version 1) without conflicts.
- Component-local keys (timeline while focused, piano roll) follow the map when the focused view resolves them; zoom and some nudge keys stay fixed in the timeline.
- Detached (pop-out) windows use the same remapped chords for Undo, Redo and Lock (and still offer Undo/Redo buttons). Other project-edit chords stay in the main window.
- Command Search (Ctrl+K) shows the remapped keys from your profile map.
- Profile lock still blocks every shortcut until you unlock.

## Interface levels

Quick, Standard and Advanced share the same shortcut map. Nothing is hidden by level.

## Evidence

Release 1.6.11 / FIX-UX-shortcut-presets-and-editor-review / harness `planning/app/checks/ux-shortcut-editor.mjs` (Mirage shot at 1366×768; “?” help popover).  
1.8.0 / TL-keymap-core-b / harness `planning/app/checks/tl-keymap-core-b.mjs` (reserved refuse note; timeline pop-out remapped Ctrl+Alt+Z undo).
