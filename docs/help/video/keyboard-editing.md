# Keyboard editing

Every editing action in the video studio can be done from the keyboard, and every one is also in **Command Search** (Ctrl+K). The keys come from one list, so **Help → Keyboard shortcuts** always shows the current ones and lets you change them.

## Use it
1. Press **Ctrl+K**, type *source monitor*, press **Enter**: the clip selected in the library opens in the source monitor.
2. In the source monitor, step with **Left** / **Right**, press **I** to mark the start and **O** to mark the end. **Alt+I** / **Alt+O** clear one mark, **X** clears both.
3. To keep the range, press **Ctrl+K**, type *subclip*, press **Enter** (Create subclip from In/Out).
4. Press **,** to insert the range at the playhead, or **.** to overwrite.
5. On the timeline, **Ctrl+A** selects every clip, **Shift+J** / **Shift+L** give the selected clips a J or L cut, **V** disables or enables them, **S** splits at the playhead.
6. **Shift+T** opens trim mode: **B** ripple, **N** roll, **Y** slip, **U** slide, **Tab** switches side, **,** / **.** trim a frame, **L** … **K** runs a dynamic trim, **Esc** takes it back.
7. **Ctrl+Z** undoes the last step; each of the actions above is one undo step.
8. **Ctrl+K**, *Export*, **Enter** opens the export dialog.

## Shortcuts
| Action | Key |
| --- | --- |
| Command Search | **Ctrl+K** |
| Mark source In / Out / clear both (source monitor focus) | **I** / **O** / **X** |
| Create subclip from In/Out | Command Search (no default key) |
| Insert / Overwrite / Replace / Fit to fill | **,** / **.** / **F11** / **Shift+F11** |
| Mark program In / Out (timeline focus) | **I** / **O** |
| Match frame / Reverse match frame | **F** / **Shift+R** |
| Disable or enable clip | **V** |
| J cut / L cut | **Shift+J** / **Shift+L** |
| Trim mode | **Shift+T** |
| Shuttle reverse / stop / forward | **J** / **K** / **L** |
| Add marker, next / previous marker | **M**, **Alt+Shift+Right** / **Alt+Shift+Left** |
| Lock track, Sync lock, Edit index | Command Search |

A printable list of every key is in **Help → Keyboard shortcuts**.

## Same key, different place
A few keys are shared. The panel that has keyboard focus decides:
- **,** and **.** insert / overwrite from the source monitor or timeline, and trim one frame while trim mode is on.
- **J**, **K**, **L** shuttle the preview; in trim mode they run the dynamic trim instead.
- **I** and **O** mark the source in the source monitor and the program on the timeline. The source monitor shows “Keys control the source” while it has focus.

## Limits and troubleshooting
- Keys only work when the panel is focused and the project is unlocked and writable. A locked track refuses the edit.
- If you changed keys before, new commands pick up their default key automatically unless you already use it for something else; use Help → Keyboard shortcuts to change it.

## Interface levels
Quick, Standard and Pro share the same keys. Nothing is hidden by mode (the timeline is editable in Advanced).

## Evidence
Check `CE-keyboard-first` (keyboard-only walk: Ctrl+K opens the source monitor, I/O marks, Ctrl+K subclip, comma insert, Ctrl+Z, Shift+T with N, period and L/K, Shift+J, V, Ctrl+K Export). Unit test `test/keyboardFirst.test.ts` lists every shared key and its focus owner.

![Source monitor after a keyboard-made subclip (focus note “Keys control the source”), Mirage 1366×768](images/ce-keyboard-first-mirage.png)
