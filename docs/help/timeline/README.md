# Timeline: shared look, overview strip and split presets

The Video and Music studios use the same timeline visuals: the same ruler, track headers, clip styling, playhead and selection colours, in both the dark and light themes. The screenshots below were taken in the real app at 1440x900.

## Video studio

![Video timeline, dark theme, 1440x900](images/timeline-video-1440-dark.png)
![Video timeline, light theme, 1440x900](images/timeline-video-1440-light.png)

## Music studio

![Music timeline, dark theme, 1440x900](images/timeline-music-1440-dark.png)
![Music timeline, light theme, 1440x900](images/timeline-music-1440-light.png)

## Overview strip

The thin strip above the tracks shows the whole edit as coloured clip blocks, a box marking the part you are looking at, and a line for the playhead. Click or drag in the strip to move the view, or focus it and use the Left and Right arrow keys; the small toggle at its left end shows or hides it.

## Playhead, loop range and trimming

- **Move the playhead:** click or drag in the ruler (Music arrangement, Video and Music Video timelines, and the transport bar). The line follows the pointer and the time updates as you drag.
- **Loop range:** Shift-drag in the Music ruler to mark a loop; it shows as a tinted band. Loop in, Loop out and Loop off in the transport bar set or clear the same range.
- **Hover line:** moving over the timeline shows a thin line with the time under the pointer, without moving the playhead.
- **Trim:** select a clip and drag an edge; a small bubble shows the new length while you drag.
- **Overview strip:** Zoom fits the view to the strip's box; Follow keeps the view on the playhead during playback (Music arrangement).

## Preview / timeline split presets

The Timeline header has a split picker with four presets: Large viewer, Balanced, Large timeline and Tall timeline. Each gives the timeline a share of the studio height (25 %, 40 %, 55 % and 70 %). You can still drag the divider freely; the picker then shows "Custom". The choice is a layout preference for the studio you are in, not part of the project, so it never changes your project file.

Workspace layouts (Window menu, Workspaces) now include Trim (big timeline, clips and lengths first), Effects and colour (inspector open on effects) and Review (preview and a slim timeline only), next to Editing and Audio mixing. A side panel you hide folds into a thin rail with an arrow and its name; click the rail to bring the panel back. Layouts only change which panels show, never your project.

Apply a filter or transition by dragging: in the Effects section, drag a chip from the palette onto a clip in the timeline. If the clip is part of your selection, every selected clip gets it. One Undo step.

Slip a clip: hold Alt and drag the middle of a video clip left or right. The clip keeps its place and length; the part of the source it plays moves. The whole drag is one Undo step. It does nothing for photos, frozen or reversed clips, or when the source has no more footage in that direction.

At 1440x900 the viewer is about 211 px tall with Large viewer, and the timeline about 465 px tall with Large timeline.

![Large viewer preset](images/split-viewer-large.png)
![Large timeline preset](images/split-timeline-large.png)

## Not covered yet

**Display scaling (checked).** At 100, 125, 150 and 200 % Windows scaling the Video and Music timelines keep their text readable: the smallest text is 9 px (the Video timeline's "+N hidden" badge and marker names, drawn on its canvas, which stays sharp at every scale), clip names are 10 px, and the toolbar and Music track text are 11 to 12 px. The Music studio's clips are 49 px tall and its lanes 55 px at every scale.

**Design mockup (not compared).** No comparison against the design mockup has been done: the mockup image is not in the repository.
