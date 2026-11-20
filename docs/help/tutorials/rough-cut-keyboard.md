# Edit a rough cut with the keyboard

This tutorial takes a rough cut from source to a trimmed, J-cut edit using only the keyboard after the first **Ctrl+K** search. It covers the source and program monitors, a three-point edit, trim mode and a J cut. It is a journey stage (J4, timeline edit), not a full editing course. Use your own footage, or any short clip you can make with the app.

The model steps (three-point insert, slip trim, J cut) are checked by `test/roughCutDemo.test.ts` on synthetic media. No demo project file ships in this build yet, so you start from your own project.

## Steps

1. Open or create a Video project and add two or more clips to the library. Choose a clip in the library.
2. Press **Ctrl+K**, type *source monitor*, press **Enter**. The selected clip opens in the source monitor. See [source and program monitors](../video/source-and-program-monitors.md).
3. Press **Left** and **Right** to step through the clip. Press **I** where you want the picture to start and **O** where it should end (about four seconds is enough). Press **Alt+O** to clear only the out mark if you change your mind, or **X** to clear both.
4. Put the playhead on the timeline where the shot belongs. Press **,** (comma) to insert the marked range at the playhead, or **.** (period) to overwrite. Three marks are enough; the app infers the fourth. See [three-point and four-point edits](../video/three-four-point-edits.md).
5. Press **Shift+T** to open trim mode. Press **N** for roll, which moves the cut point between two neighbouring clips. Press **,** or **.** to trim one frame at a time, and **Esc** to finish. Press **B** for ripple if you want the later clips to move with the cut. See [trim mode](../video/trim-mode.md).
6. Click the second clip on the timeline to select it. Press **Shift+J** to give it a J cut: its sound starts before its picture. The picture stays where it was. Press **Shift+L** for an L cut, where the sound runs on into the next shot. See [J and L cuts](../video/jl-cuts.md).
7. Press **F** on a clip to find the same frame in the source monitor (match frame). Press **Shift+R** for the reverse match. See [match frame](../video/match-frame.md).
8. Press **Ctrl+Z** after any step to take it back. Each step is one undo step.
9. Save the project from the File menu. Reopen it and check that the cut, the trim and the J cut are still there.

## Shortcuts used

| Step | Keys |
|---|---|
| Open the source monitor (search) | **Ctrl+K**, *source monitor* |
| Mark source In / Out | **I** / **O** (source monitor focus) |
| Clear one out mark / both marks | **Alt+O** / **X** |
| Three-point insert / overwrite | **,** / **.** |
| Trim mode | **Shift+T** |
| Ripple / roll / slip | **B** / **N** / **Y** |
| Trim one frame | **,** / **.** (trim mode on) |
| J cut / L cut | **Shift+J** / **Shift+L** |
| Match frame / reverse match | **F** / **Shift+R** |
| Undo | **Ctrl+Z** |

The full list is in [Keyboard editing](../video/keyboard-editing.md).

## Limits

- The J cut here lets the sound lead the picture by the length you set. It cannot start before the beginning of the source, and it cannot run past the end of the source.
- The source-monitor keys (**I**, **O**, **X**) work when the source monitor has focus. Trim keys work while trim mode is on.
- Preview and the exported file use the same edit. Check the exported file, not only the preview, before you share it.
- The journey is partial until a whole rough cut is finished and exported in a real session.
