# Keyframe lane: copy and paste keyframes

The keyframe lane under the timeline shows the animated properties of the selected clip or piece of music: one row per property, one diamond per keyframe, on the same time scale as the timeline.

## Edit keyframes

- Click a diamond to select it and move the playhead there. Shift or Ctrl+click adds to the selection; drag on empty space to box-select; **Ctrl+A** selects all.
- Drag a selection to move it (it snaps to the playhead, the item's ends and other keys).
- Right-click for the easing presets (Linear, Ease in, Ease out, Ease in-out, Hold), **Custom curve…** and delete.
- **Double-click** on empty lane space does **not** add a keyframe here (unlike the Music Studio [automation lane](../music/view-modes.md#automation-lane)). Add keys with the diamond controls in the Inspector, or copy/paste from another item.

## Copy and paste between items

1. Select keyframes and press **Ctrl+C** (or right-click > **Copy keyframe**).
2. Select another clip, or a piece of music, put the playhead where the first copied key should land, click the lane and press **Ctrl+V** (or right-click > **Paste at playhead**).

The keys keep their spacing, values and easing. Volume keys copied from a video clip work on music and the other way round, and also on a **volume automation lane** in the Music Studio arrangement (see [Automation lane](../music/view-modes.md)); that lane uses the same diamonds, drag, box-select and easing menu. Properties the target cannot animate (for example X on music) are skipped and the note above the lane says how many. Keys that would fall after the end of the item are skipped. A paste is one undo step.
