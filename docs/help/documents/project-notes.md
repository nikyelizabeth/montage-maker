# Project notes

Keep short notes with the song or cut while you work: a docked Notes panel for documents and lyrics, typed notes on music tracks, a NOTES lane on the arrangement, clip notes on video, and one **All notes** list. Everything stays inside the project file. There is no AI and no network for notes by default.

![Notes panel docked beside Music Studio (design board while the live harness is paused)](images/notes-help-panel.png)

## Open the Notes panel

1. Unlock a profile and open a Video, Music or Music Video project.
2. Click **Notes** on the studio bar (before **Export**; on a song-loaded Music Video bar that is full, use **More › Notes**), or choose **Tools › Notes**, or press **Ctrl K** and run **Notes**.
3. The panel docks on the right and narrows the studio (thumbnails and waveforms stay visible). **↗** undocks it into a floating box; **Esc** or **✕** closes it.

Tabs: **Document** | **All notes** | **Project docs**.

## Notes and Lyrics documents

1. On the **Document** tab choose **+ Notes** or **+ Lyrics** (also **Ctrl K › New Notes document** / **New Lyrics document**).
2. Type in the editor. Create is one undo step; typing is one coalesced undo step. Autosave and crash recovery are the normal project paths.
3. A document whose name contains “lyric” is tagged **Lyrics**. Plain Notes documents keep a normal text editor. Scripts, mind maps, maths and PDFs stay on the Documents page (the panel shows “N more in Documents”).

Lyrics while the song plays (timed lines, Insert current time): see [Lyrics while working](../music/lyrics-while-working.md).

## All notes

Open the **All notes** tab (or **Ctrl K › All notes**).

![All notes list with filters (design board)](images/notes-help-all.png)

1. Filter by track (or **Timeline** / **Video** when those have notes), by type (**Idea**, **Change later**, **Lyric**, …), and by **Open** / **Done**. Click a chip again to clear that filter.
2. Tick a note to mark it done (one undo step). Legacy strip notes and video clip notes cannot change done status — their tick stays locked with a reason.
3. **Jump →** seeks the Music playhead for a timeline note, opens the track’s note popover for a track note, or seeks the preview for a video clip note. Jump is disabled when the wrong studio is open.

## Track note badges

![Track header and mixer badges (design board)](images/notes-help-badges.png)

On Music (and Music Video arrangement):

1. An open-count badge appears after the track name on the arrangement header and on the mixer strip when that track has open notes. The Inspector always shows **Notes · N open** / **Notes · add a note**.
2. Click the badge (or **Ctrl K › Track notes…**) to open the same popover: type, status, text, **Delete**, **+ Add note**, **Done**. Each edit is one undo step.
3. **Badges · on/off** on the arrangement toolbar (Advanced, or whenever the Notes panel is open) or **Ctrl K › Track note badges** shows or hides the header/mixer badges. The Inspector entry stays.
4. An older single strip note still appears as **Strip note** (type/status fixed). It is never deleted or migrated by this feature.

## NOTES lane (Music / Music Video)

1. Turn the lane on with **Notes lane · on** on the arrangement toolbar (Advanced or Notes panel open), or **Ctrl K › Notes lane**. With the default **auto** preference the lane also appears once the song already has timeline notes.
2. Point notes are short amber chips with the first line of text; region notes are amber bars over a range. Click a note to jump the playhead; double-click or **F2** to edit (type, status, text, Delete, Done).
3. **+** in the lane header, double-click empty lane, or **Ctrl K › Add timeline note** adds a note at the playhead (or over the loop range when the loop is on). **Ctrl K › Jump to next timeline note** moves forward through the lane.

## Video clip notes

![Video timeline with a clip note tag (design board)](images/notes-help-video.png)

1. Select one or more clips and run **Ctrl K › Note on clip…** (or the local **Note on clip…** command). A range marker with a note is added over the clip.
2. An amber tag on the clip row shows the note’s first line (thumbnails stay visible around it). Click jumps; double-click opens the inline note editor.
3. Clip notes also appear in Markers and on the **All notes** tab under **Video**. Done status is not available for clip notes.

## Privacy and safety

- Notes, lyrics and track/timeline notes live **only in the project file**. They autosave and recover with the project. Protected projects keep them encrypted with the project.
- **No AI and no network** for project notes by default. Nothing is uploaded, summarised or sent to a provider unless you use a separate, explicit Online AI feature elsewhere.
- Note text never appears in command names, automation descriptors, error strings or localStorage. View preferences (panel dock/float, lane/badges on/off) store no note text.
- Projects that store track notes v2 or timeline notes are stamped `project-notes` so an older build can open the file but will not save over those fields.

## Shortcuts

| Action | Where |
| --- | --- |
| Notes | Studio bar **Notes**, **Tools › Notes**, **Ctrl K › Notes** |
| New Notes / New Lyrics | Panel buttons or **Ctrl K** |
| All notes | Panel tab or **Ctrl K › All notes** |
| Track notes… / Track note badges | Badge, Inspector, toolbar chips, **Ctrl K** |
| Notes lane / Add timeline note / Jump to next | Toolbar chips or **Ctrl K** |
| Note on clip… | **Ctrl K** (Video / Music Video) |
| Close panel | **Esc** (when focus is in the panel) |

There are no dedicated letter shortcuts for these commands in the default preset.

## Limits and troubleshooting

- **Sync to arrangement** on a Lyrics document is visible but disabled (“not built in the Notes panel yet”).
- Section headings linked to arrangement markers are not shown in the Notes panel yet; timed LRC lines still follow the playhead.
- Point-note chip colour is one amber tone for every type (there is no separate “cue” type).
- Video clip notes follow their time range as markers; moving the clip later does not drag the note with it.
- The panel lists plain text and Markdown only. Use [Documents workspace](workspace.md) for scripts, mind maps, maths and PDFs.

## Interface levels

**Quick** hides the **Notes lane** / **Badges** toolbar chips; use **Ctrl K** or open the Notes panel (chips return when the panel is open). **Standard** and **Advanced** show the chips in Advanced (and whenever Notes is open).

## Evidence

Project-notes slices NOTES-panel through NOTES-all-view (2026-11-23). Live app harness paused (`planning/NO-APP-HARNESS`): images above are the signed design boards copied with `npm run help:shot`. Re-shoot from the live app when the harness returns.
