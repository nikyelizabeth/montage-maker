# Insert, overwrite, replace and fit to fill

Mark a range in the source monitor, then put it onto a timeline lane with one undo step. The program playhead (or program In/Out marks) chooses where it lands. A ghost preview shows the target lane and span before you drop.

## Use it
1. Open a clip in the **source monitor** (Alt+double-click a library card, or **Open in source monitor**).
2. Mark source **In** and **Out** (I / O while the source monitor has focus).
3. On the timeline, park the playhead where the edit should start. For fit to fill, also set a program **Out** (O while the timeline has focus, after I for program In).
4. Choose an edit:
   - Click **Insert**, **Overwrite**, **Replace** or **Fit to fill** under the source picture, or
   - Press the shortcut, or
   - Drag the source picture onto a timeline lane (Shift+drag = overwrite). A ghost highlights the lane; **Esc** cancels.
5. Undo once to reverse the whole edit.

## Shortcuts
| Action | Key |
| --- | --- |
| Insert | **,** |
| Overwrite | **.** |
| Replace | **F11** |
| Fit to fill | **Shift+F11** |
| Program In / Out (timeline focus) | **I** / **O** |
| Cancel ghost / armed drag | **Esc** |

Frame step in the source monitor is **Left** / **Right** (so comma and full stop can be the edit keys).

## Limits and troubleshooting
- Insert and overwrite need a marked source range (or a still image). Fit to fill also needs a program Out.
- Replace needs a selected clip (or the playhead on a clip) and a source mark span that matches that clip’s length at its current speed.
- Locked lanes refuse the edit; sync-locked peers get a black filler on insert so they stay aligned.
- Fullscreen still uses **F11** when the timeline or source monitor is not handling the key.

## Interface levels
Quick, Standard and Pro all see the same buttons and keys. Nothing is hidden by mode.

## Evidence
Check `CE-3pt-ui-shots` (FIX-CE-3pt-ui-review): button-styled edit strip fully inside the Source panel in Mirage, Light and High contrast; harness also shoots a drag ghost and HC focus on Insert.

![Source monitor with Insert / Overwrite / Replace / Fit to fill, Mirage](images/ce-3pt-ui-mirage.png)
![Same, Light theme](images/ce-3pt-ui-light.png)
![Same, High contrast](images/ce-3pt-ui-hc.png)
