# Match frame

Open the clip under the playhead in the source monitor at the same source frame, or jump the timeline playhead to where that source frame is used.

## Use it
1. Put the **program** playhead on a timeline clip.
2. Press **F** (or run **Match frame** from Ctrl K). The source monitor opens on that media at the matching source frame.
3. To go the other way: with the source monitor open, press **Shift+R** (**Reverse match frame**). The program playhead moves to the next place on the timeline that shows that source frame. Press again to cycle when the frame is used more than once.

Match frame and reverse match frame only move the view (source monitor and playheads). They do not change the project, so there is nothing to undo.

## Shortcuts
| Key | Command |
| --- | --- |
| **F** | Match frame |
| **Shift+R** | Reverse match frame |

Both also appear in **Ctrl K** (Command Search). Focus mode is **Shift+F** so it does not steal Match frame’s key.

## Limits and troubleshooting
- If nothing is under the playhead, Match frame asks you to move onto a clip.
- If that source frame is not used on the timeline, Reverse match frame says so and does not move.
- Speed, reverse, freeze and hold are honoured: the source time matches what preview and export show.

## Interface levels
Available in Video and Music Video when a montage is open. Quick / Standard / Pro do not hide it.

## Evidence
Unit fixture `test/matchFrame.test.ts` (CE-match-frame): speed 0.25/4, reverse, freeze, hold, multi-use, none, and both-direction round-trip on a fixture clip.

Harness `planning/app/checks/CE-match-frame-seek.mjs` (CE-match-frame-source-seek-wire): Match frame (F) opens the source monitor and scrubs to the matched source frame; Reverse match (Shift+R) returns the program playhead to the same frame. Shot:

![Source monitor after Match frame (F), Mirage theme](images/ce-match-frame-seek-mirage.png)
