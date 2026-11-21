# Picture-in-picture and split templates

Quick **picture-in-picture** corner insets and **side-by-side / top-bottom** splits. Overlay Place and panel templates share the same corner maths; splits reuse the existing Layout grids (2×1 and 1×2) — there is no second layout engine.

![Picture-in-picture templates in Selection properties](images/lay-pip-inspector-1366x768.png)

## Overlay Place (S/M/L)

1. Select an overlay layer.
2. In **Layers → Position → Place**, choose a corner. Legacy **Top left / Top right / …** keep the medium size. The **Picture-in-picture (S/M/L)** group adds Small / Medium / Large for each corner (aspect preserved, default margin).
3. Undo restores the previous box in one step.

## Add a PiP panel (Advanced)

1. Switch to **Advanced**.
2. Open **Selection** on a panel in the scene at the playhead.
3. Under **Picture-in-picture**, pick an inset size (S/M/L) and **Add** a corner. An **empty** panel is drawn in that corner with a light border and shadow (G3). No media is inserted — drop or assign a clip yourself.
4. **Side by side** / **Top / bottom** switch this scene to the same grids as Layout (adds one empty panel when the scene has only one).
5. One undo restores panel count, geometry and edges.

## From Command Search (Ctrl K)

While the Advanced panel Inspector is shown, press **Ctrl K** and search **Picture-in-picture: add corner panel**. It adds the default inset: an empty **medium** panel at the **bottom right**, the same as **Inspector → Add Bottom right** at size M. Undo names it **Add PiP panel (BR M)**. Use the Inspector buttons for other corners or sizes.

![Picture-in-picture command in Command Search](images/lay-pip-ctrlk-1366x768.png)

## Notes

- Preview and export use the same panel rectangles and G3 border/shadow path.
- Quick / Standard never hide Pro edge values you already set; PiP only applies defaults to newly added inset panels.
- Protected projects: panels and overlays stay in the usual private storage paths.
