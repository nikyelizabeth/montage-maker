# Source and program monitors

The preview shows one monitor by default (the program monitor: your timeline). Open a library clip in the source monitor to look at it on its own and mark the part you want. The single-monitor layout stays the default, and nothing is hidden when the source monitor is closed.

## Open a clip in the source monitor
- Right-click a library card, then choose **Open in source monitor**.
- Or hold **Alt** and double-click the card. A plain double-click still plays the clip in the media player.

Missing clips cannot be opened. Close the source monitor with its close button.

The source monitor appears beside the program monitor in the **Preview** step. Here it is with an In and an Out mark set:

![The source monitor beside the program monitor, Mirage theme](images/source-monitor-mirage.png)

The same view in the Light theme, in High contrast, and at 150% scale:

![Source monitor, Light theme](images/source-monitor-light.png)
![Source monitor, High contrast](images/source-monitor-high-contrast.png)
![Source monitor at 150% scale](images/source-monitor-150.png)

## Mark the part you want
| Key | What it does |
| --- | --- |
| **I** | Set the In mark at the playhead |
| **O** | Set the Out mark at the playhead |
| **Alt+I** / **Alt+O** | Clear only the In or only the Out mark |
| **X** | Clear both marks |

Marks snap to whole frames and stay inside the clip. If the In would land after the Out (or the Out before the In), the other mark is cleared. With no marks, the whole clip is used. Marks are saved with the clip in your project, so they are still there after you save and reopen. Older projects without marks open as before.

## Play and step
| Key | What it does |
| --- | --- |
| **Space** or **K** | Play or pause |
| **J** / **L** | Play backward / forward |
| **Left** / **Right** | Step one frame back / forward |

Keys control the source monitor only while it has focus. It shows a focus ring and the status text "Keys control the source" so you can tell which monitor will respond.

## Put the marked range on the timeline
Use **Insert**, **Overwrite**, **Replace** and **Fit to fill** under the source picture (or drag the picture onto a lane). See [Insert, overwrite, replace and fit to fill](three-four-point-edits.md).

## Match the frame under the playhead
**F** opens the clip under the program playhead in the source monitor at the same source frame. **Shift+R** jumps the program playhead to the next timeline use of the source frame. See [Match frame](match-frame.md).
