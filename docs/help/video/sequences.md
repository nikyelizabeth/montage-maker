# Sequence tabs

A **sequence** is an independent timeline inside the same Video (or Music Video) project. Use more than one when you want a separate cut — for example a trailer, a vertical version, or an alternate assembly — without starting a new project file.

A project that still has only the main sequence looks as before: there is **no** tab strip. The strip appears as soon as a second sequence exists.

![Two sequence tabs above the timeline (Mirage)](images/tl-sequence-tabs-1280x800.png)

## Use it
1. Press **Ctrl+K**, type **New sequence**, press **Enter** (or click **+** on the tab strip once it is visible). That adds an empty sequence named `Sequence 2`, `Sequence 3`, … and opens it. One undo step.
2. Click a tab to switch. **Left** / **Right** arrow keys move along the strip while it has focus. Ctrl K **Next sequence** / **Previous sequence** wrap around the list.
3. Edit only the open sequence. Markers, clips and trims stay on that sequence. Switching is not an edit by itself; undo still works after you switch back.
4. Each sequence keeps its own timeline zoom, scroll and playhead for this session (not saved in the project file). After **Save** and reopen, every sequence is still there; the active one is the main sequence until you pick another tab.
5. **Export** uses the arrangement of the sequence that is open when you start the export.

![Back on Sequence 1 after an edit in Sequence 2](images/tl-sequence-tabs-main-1280x800.png)

## Limits
- There is no separate menu row for sequences yet — **Ctrl+K** and the tab strip are the routes.
- Renaming or deleting a sequence from the strip is not in this build.
- Nested editing of another sequence as a clip is [compound clips](compound-clips.md), not a second tab of the same cut.
- This is not picture-lock, colour-managed multicam switching, or a fixed “program/source” dual-timeline layout.

## Interface levels
Available in Video and Music Video when a montage is open. Quick / Standard / Pro do not hide sequences; the strip only shows when there are two or more.

## Evidence
Harness `planning/app/checks/tl-sequence-tabs.mjs` (switch, undo across sequences, arrow keys, export target = active, save/reopen keeps both). Units include `test/timelineViewSequence.test.ts`. Help images: `tl-sequence-tabs-1280x800.png`, `tl-sequence-tabs-main-1280x800.png`, `tl-sequence-tabs-reopen-1280x800.png` (copied from harness shots).
