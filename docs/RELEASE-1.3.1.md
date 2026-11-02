# Montage Maker 1.3.1 (unreleased notes)

Collected while 1.3.1 is developed on `develop`; finished when it is released.

## What's new
- Panels can be deleted from a scene or made see-through with an opacity slider; fit-to-window preview with zoom.
  - **Delete panel…** (panel card, layout editing, Panel settings): from this scene only, or from every scene that uses the same layout. Its place shows the background; the other panels keep their place, size and settings. Its clips and the texts and overlays on it go with it (one undo step). Media files and Library items are never touched.
  - **Opacity 0–100%** (Advanced) and **Hide panel / Show panel** (Quick and Advanced): the panel's picture is laid over the background and gaps at that opacity, in the preview and the export alike. Its texts, overlays and sound don't change (Hide can also mute the panel in the mixer). Linked panels change together. A hidden panel isn't decoded at all, so exports get faster. Panel files exported on their own always show the panel fully.
- Narrow windows and panels lay out cleanly: inserted-scene rows wrap (name on its own line, Remove always visible), labelled fields and descriptions shrink and wrap instead of widening the panel, and the top bar moves Mixer, Tutorial and the app name into the **⋯** menu before Export can be pushed off screen. Zooming the preview out near Fit snaps back to Fit.

## Compatibility
- Projects stay in format version 4. **1.3.0 and 1.2.x ignore panel opacity** and show such panels fully; a deleted panel stays deleted there (the scene's layout is a custom layout without it).
- Downgrading after deleting a panel: the other panels keep their numbers, so a scene can have panels 1, 3 and 4. Older builds size their timeline rows by the number of panels and can fail to draw the timeline of such a project (the highest panel number is missing from every scene). Open a copy if you need to go back.
