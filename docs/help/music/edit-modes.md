# Arrangement edit modes

Four named edit modes change how clips move, trim, drop and delete on the arrangement. Choose **Grid**, **Slip**, **Shuffle** or **Spot** in the arrangement toolbar (label **Edit**), or from Command Search. The choice is view state for your session — it is not saved inside the project file.

| Mode | Drag clip body | Trim edges | Drop / place | Delete |
| --- | --- | --- | --- | --- |
| **Grid** | Move with Snap | Trim with Snap | Place with Snap | Remove; leave a gap |
| **Slip** | Slide source audio under a fixed timeline box | Trim without forcing Snap | Place freely | Remove; leave a gap |
| **Shuffle** | Move; later clips on the **same track** close the gap | Trim with Snap | Place; same-track ripple | Remove; close the gap on that track |
| **Spot** | Opens **Spot clip…** to enter a start time | Trim without forcing Snap | Spot to the entered time | Remove; leave a gap |

Snap resolution stays in **More ▾ › Snap**. In **Grid**, Snap cannot stay Off (it uses Beat). **Spot** ignores Snap while placing.

## Spot a clip

1. Select an audio clip.
2. Choose **Spot** mode and drag the clip, or run **Spot clip…** from Command Search.
3. Enter a start time: seconds (`1.5s`), `mm:ss`, `bar.beat`, or a sample count.
4. **Spot** moves the clip start there as one Undo step.

Slip mode is the drag form of source offset; the Inspector **Source offset** field still works in every mode.

## Related

- [Music basics](basics.md) — split, duplicate, fades
- [Coming from another DAW](switching-from-another-daw.md) — familiar names
- [View modes](view-modes.md) — Arrange / Mix / Editor
