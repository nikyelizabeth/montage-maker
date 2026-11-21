# Panel animation

Panels can fade, slide or zoom in and out when a scene starts or ends, with an optional stagger between panels. Layout morph eases panels from one set of rectangles toward another. Motion is stored as ordinary panel keyframes (the same move / scale / opacity keys as picture transforms), so Preview and export match, and Undo / Redo / save / reopen keep the recipe.

Text letter-by-letter or typewriter motion is not in this build (deferred with the text-layout experiment).

![Panel zoom entrance mid-motion (Mirage)](images/fx-m2-panel-mirage-1366x768.png)

## What it does

| Recipe | Effect |
|---|---|
| Fade | Opacity 0 → 1 (enter) or 1 → 0 (exit) |
| Slide left / right / up / down | Position eases into (or out of) the cell |
| Zoom | Scale eases from a smaller size into full (or the reverse on exit) |
| Fade + slide / Fade + zoom | Combined |
| Layout morph | Scale and offset ease from a previous rectangle toward the current layout cell |

Stacking order and borders stay with the layout cell (the same G2 / G3 rules as a still panel). Motion moves the cell picture inside that cell.

## Defaults

- **Project default** — optional enter / exit recipe, duration, stagger and easing for every scene that does not override it.
- **Scene default** — same fields on one scene; overrides the project default.
- Applying a recipe writes keyframes on each source panel (mirrors are skipped). Clearing removes the motion keys and leaves crop or other keys alone.

## Use it

1. Open a Video or Music Video project with at least one scene.
2. Apply an entrance (for example fade with a short stagger) via the panel-motion operations (`panelMotion.apply`) or by setting keyframes on the panel.
3. Play or scrub near the scene start: panels ease in. Export uses the same keys.
4. Undo restores the previous keyframes. Save, close and reopen: motion is unchanged.

## Related

- [Value and speed graph](keyframe-graph.md) — edit the same keyframe data as curves
- [Keyframe lane](keyframe-lane.md) — diamonds and easing on the timeline
