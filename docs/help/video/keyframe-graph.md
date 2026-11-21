# Value and speed graph (keyframes)

The **value/speed graph** edits one animated property of the selected clip or music piece: times and values on a graph, with Bezier handles and the same easing presets as the diamond controls. It uses the same keyframe data as the [keyframe lane](keyframe-lane.md) — not a second animation system. Image and Live studios can reuse this panel later; they are not available here yet.

## Open the graph

1. Select one clip (or one music piece).
2. In the Inspector, find the property’s keyframe diamonds (for example Volume).
3. When the property is animated, click the **graph** button (▤) next to the easing control.

The dialog stays inside the window (taskbar-safe). Press **Escape** or **Done** to close.

## Value mode

- Drag a diamond to move it in time and value (snaps to the playhead, item ends, and other keys).
- **Shift** or **Ctrl** click to multi-select; drag on empty graph space to box-select; **Ctrl+A** selects all; **Delete** removes the selection.
- With one key selected that has a next key, drag the **handles** to shape the curve (stored as the key’s easing).
- Use the preset buttons (Linear, Ease in, Ease out, Ease in-out, Hold) — same names as the lane menu.
- **Fit**, **+** and **−** zoom the view.

Edits are normal project undo steps (**Edit › Undo** / **Redo**). Save and reopen the project keeps the keys.

## Speed mode

Speed shows how fast the value changes (units per second). It is derived from the value curve — switch back to **Value** to edit heights. You can still select keys, change easing presets, and delete.

## Screenshots

![Value graph — Mirage](images/fx-sf2-graph-mirage-1366x768.png)

![Value graph — Light](images/fx-sf2-graph-light-1366x768.png)

![Value graph — High contrast](images/fx-sf2-graph-hc-1366x768.png)
