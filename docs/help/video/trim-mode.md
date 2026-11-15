# Trim mode

Fine-tune a cut with a two-up view: the last frame of the outgoing clip next to the first frame of the incoming clip, beside the program monitor.

![Trim mode in Mirage](images/ce-trim-ui-mirage-1366x768.png)

## Use it
1. Select the clip **before** the cut. Its end is the edit point; the next clip on the same lane is the incoming side.
2. Press **Shift+T** (or **Edit › Trim › Trim mode**, or Ctrl K). The two-up view opens.
3. Pick a tool: **B** ripple, **N** roll, **Y** slip, **U** slide (the buttons under the pictures do the same).
4. Trim:
   - **,** and **.** move one frame earlier or later. **Shift+,** and **Shift+.** move ten frames. Each key press is one undo step.
   - **L** runs the edit forward and **J** backward while you watch both pictures. Press the same key again for 2× and 4×. **K** stops and keeps it. The whole run is one undo step.
   - **Esc** while a run is open takes it back and puts everything as it was. **Esc** again, or **Shift+T**, leaves trim mode.
5. The number between the tool buttons shows what was really applied (for example **+0:10** = ten frames, **+1:03** = one second and three frames).

## The tools
| Tool | What moves |
| --- | --- |
| **Ripple** (B) | One edge of the cut. Later clips follow; sync-locked lanes open or close by the same amount. **Tab** switches between the outgoing and the incoming edge. |
| **Roll** (N) | The cut itself between two clips. The total length stays the same. |
| **Slip** (Y) | Which part of the source the selected clip shows. Position and length stay. |
| **Slide** (U) | The selected clip moves between its neighbours; its length and source part stay. |

Trimming never changes the source files. When a trim would pass the start or end of a source, leave less than one frame of a clip, or touch a locked lane, it stops at the limit and the note under the buttons says why.

## Keys while trim mode is on
While trim mode is open it takes **,** **.** **J** **K** **L** **B** **N** **Y** **U** and **Tab**. Outside trim mode those keys do what they always did (frame step, insert and overwrite, add keyframe). Leaving trim mode gives them back. These keys are listed in **Help › Shortcuts**; you can change them in the keyboard map like any other.

## Limits and troubleshooting
- Nothing selected: Shift+T asks you to select a clip first.
- Roll needs a clip right after the selected one; on the last clip use Ripple (outgoing edge), Slip or Slide.
- The pictures show the source frames; they do not include effects or transitions. Use the program monitor for the full result.
- Pictures that are not video (photos) show the picture only.

## Interface levels
Available in Video and Music Video when a montage is open. Quick / Standard / Pro do not hide it.

## Evidence
`test/trimMode.test.ts` (6 tests: edit point, readout, one gesture = one undo step, Esc restores, limits) and the in-app check `planning/app/checks/CE-trim-ui.mjs` (Shift+T, `.`, L…K, undo, Esc, Esc; Mirage / Light / High contrast at 100% and Mirage at 150%): images `ce-trim-ui-*` in `images/`.
