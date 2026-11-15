# Video editing tool names

Mirage keeps its own look, but timeline edit **names** match common NLE conventions so muscle memory transfers. One command registry label is used on the toolbar, menus, Ctrl K and the clip menu (no “Remove” vs “Ripple delete” split for the same action).

## Lift and Extract

| Action | Where | Keys |
| --- | --- | --- |
| **Lift** | Timeline Edit tools, clip menu, Edit menu, Ctrl K | Delete |
| **Extract** | Timeline Edit tools, clip menu, Ctrl K | Shift+Delete |

- **Lift** takes the selected clips off the timeline and **leaves a gap**. Media stays in the Library / project.
- **Extract** takes the selected clips off and **closes the gap** (later clips move back). Same idea other editors call *Ripple delete*.

Never deletes media files.

## Export (not “Deliver”)

**File › Export video…**, the studio-bar **Export video** button and the Export window are Mirage’s deliver step. Progress and the queue live on **Jobs**. Some editors name that page *Deliver* — in Mirage look for **Export** and **Jobs**.

## Ripple and Roll (trim while dragging)

On a **scene edge**, drag to change length. **Alt** while dragging flips between **ripple** (everything after moves) and **roll** (the next scene absorbs the change). The scene strip menu has **Scene edges roll** to prefer roll until you toggle it again. There is no separate “Magnetic Timeline” mode.

## Slip

**Alt+drag** on a clip body slips the source under a fixed timeline box (in / out stay put). A dedicated Slip tool button is not required for this gesture.

## Source and Program

Separate **Source** / **Program** monitor names arrive with the CE monitor work. Until then: the **Media Player** is the source viewer; the montage **Preview** is the program viewer.

## See also

- [Jobs header and the media player](jobs-and-player.md)
- [Export: Normal and Advanced](export-normal-advanced.md)
