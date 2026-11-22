# Keyboard shortcuts

Open **Help → Keyboard shortcuts** to see every command that has a key, change a key, pick a preset, or import/export a map. The same list feeds menus, Command Search and the keys that run while you work.

## Use it

1. Choose **Help → Keyboard shortcuts**.
2. Pick a **Preset**. Canonical layouts are Default (Mirage), Video NLE, Color timeline, Page timeline and Music production (neutral names only). Extra music layouts (Pro audio, Session loop) stay available.
3. Type in **Search** to filter by command name or key.
4. Click **Set** beside a row, then press the new key combination. Conflicting keys are refused with a note.
5. **Reset** on a row restores that command’s built-in key. **Export** copies the map as JSON; **Import** pastes a map back. Import previews conflicts first and refuses apply while any remain. **Undo import** restores the previous map; **Reset to Default** restores Default (Mirage). Oversized, wrong-version, path-bearing or polluted JSON is refused.
   Two Image Studio presets (dev flag `imageStudio`, shown only while it is on): **Pixel editing** and **Layout and vector**. Each opens the Image page, edits the picture and resets its quick edits from keys. Rotate is **Mod+[** / **Mod+]** in Pixel editing and **Mod+Shift+Left** / **Mod+Shift+Right** in Layout and vector. Commands are also in Command Search as “Image: Rotate left”, “Image: Rotate right” and “Image: Reset edits”. Rotate and reset change only the quick-edit stack; the original file is never changed.
6. On the video timeline, **J** / **K** / **L** shuttle the playhead (reverse / stop / forward). Press J or L again to go faster. Hold **K** and tap **J** or **L** to step one frame. Add keyframe is **Ctrl+Alt+K** (Cmd+Alt+K on Mac).

Changes stay on this profile (encrypted with the profile when encryption is on). They do not travel inside a project file.

![Keyboard shortcuts editor](images/keyboard-shortcuts-mirage.png)

## Shortcuts

| Action | How |
| --- | --- |
| Open the editor | Help → Keyboard shortcuts |
| Command Search | Ctrl+K, also Ctrl+Shift+P (Default preset) |
| Blade at playhead (timeline) | Ctrl+B (was Ctrl+K before 1.6.10) |
| Shuttle reverse / stop / forward | J / K / L (video); K held + J/L = frame step |
| Add keyframe | Ctrl+Alt+K (Cmd+Alt+K on Mac) |

## Limits and troubleshooting

- A key that another command already uses in a colliding scope is refused; the note names the other command.
- System-reserved chords (for example Alt+F4 / Alt+Tab on Windows, Cmd+Q / Cmd+Tab on macOS) cannot be assigned; the editor shows the same refuse note as for conflicts.
- Import only accepts Montage Mirage shortcut JSON (version 1): capped size, no path/URL fields, no reserved object keys, and no conflicts at apply time.
- Component-local keys (timeline while focused, piano roll) follow the map when the focused view resolves them; zoom and some nudge keys stay fixed in the timeline.
- Detached (pop-out) windows use the same remapped chords for Undo, Redo and Lock (and still offer Undo/Redo buttons). Other project-edit chords stay in the main window.
- Command Search (Ctrl+K) shows the remapped keys from your profile map.
- Profile lock still blocks every shortcut until you unlock.

## Interface levels

Quick, Standard and Advanced share the same shortcut map. Nothing is hidden by level.

## Evidence

Release 1.6.11 / FIX-UX-shortcut-presets-and-editor-review / harness `planning/app/checks/ux-shortcut-editor.mjs` (Mirage shot at 1366×768; “?” help popover).  
1.8.0 / TL-keymap-core-b / harness `planning/app/checks/tl-keymap-core-b.mjs` (reserved refuse note; timeline pop-out remapped Ctrl+Alt+Z undo).  
1.8.0 / TL-keymap-files / unit `test/shortcuts.test.ts` (hardened file preview/apply/undo/reset; five `KEYMAP_FILE_PRESETS`; settings accept).  
1.8.0 / TL-keymap-ui / units `test/shuttle.test.ts`, dialog session Undo/Reset; harness `planning/app/checks/tl-keymap-ui.mjs`.
