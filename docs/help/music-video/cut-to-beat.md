# Cut to beat

Move the cuts you already have onto the beats of the song, so a montage follows the music. Nothing is generated, scored or reordered: each cut between two neighbouring clips of a lane, and each join between consecutive scenes, just slides to the nearest beat. Transitions stay centred on those joins, so their midpoints follow the beats.

![The Cut to beat dialog in the Music Video studio](images/cut-to-beat-dialog.png)

## Use it
1. Open the **Music Video** studio with a project that has a song (the song's tempo map gives the beats), or the **Video** studio with a soundtrack song that has been analysed (detected beats, including any beat edits you made).
2. Click **Cut to beat** in the Music Video assists bar, or choose **Edit › Trim › Cut to beat…**, or right-click a timeline clip and choose **Cut to beat…**, or press **Ctrl K** and type "Cut to beat".
3. Choose:
   - **Snap to**: every beat, every 2 beats, every 4 beats or every bar.
   - **How far**: how far each cut moves toward its beat: all the way, halfway, or a quarter of the way.
   - **At most**: the farthest a cut may move (no limit, 0.1 s, 0.25 s or 0.5 s). A cut farther from a beat than this is left alone.
   - **Scenes**: all scenes, or only the scenes that hold the clips you selected.
4. Click **Cut to beat**. A short note just above the bar says what happened, for example "Moved 3 cuts onto the beat", "Moved 2 cuts onto the beat · 1 too far (At most)" or "Nothing to move: every cut is already on the beat"; it clears itself after a few seconds (point at it to read it in full). **Ctrl+Z** puts every cut back in one step.

![The note after Cut to beat, above the assists bar](images/cut-to-beat-note.png)

Cuts move by a roll: the clip before the cut grows and the clip after it shrinks by the same amount, so the lane and the song keep their length and no source is changed. Scene joins roll the same way between neighbouring scenes (one scene grows, the next shrinks), so the montage length stays the same.

## Shortcuts
No default key. **Ctrl K** finds it; you can give it a key in Settings.

## Limits and troubleshooting
- It moves cuts that already exist. Cut first (Split, Blade, or the suggested cuts), then snap.
- A cut stays put when a locked lane, a clip with no source left to grow into, or a neighbour too short stops the roll. The note counts these as "could not move".
- Scene joins move onto the beat grid with the same roll; transitions stay centred on those joins.
- With no tempo map in the song the button is disabled; its tooltip says why ("No beats: the song has no tempo map yet.").
- Protected projects keep the same encryption rules: the beats are read in memory only.

## Guided creation
In the Assistant, **Make a montage** offers a **Cut to the beat** checkbox. When it is on and the project has a song with a tempo map, the plan snaps scene joins to those beats and Apply still runs as one undo step. Without a tempo map the plan is refused with the same “No beats” reason as the bar button.

## Interface levels
The control lives in the Music Video assists bar, which is shown in Advanced; Ctrl K and Edit › Trim work in any level of the Music Video studio. Guided creation’s checkbox is in the Assistant panel.

## Evidence
Harness check `planning/app/checks/r14-cut-beat-k7-ui.mjs`: cuts at 2.7, 6.2 and 9.1 s land on 2.5, 6.0 and 9.0 s at 120 BPM, clip count and lane length unchanged, one Ctrl+Z restores them; at 1366×768 (100 % and 150 %) every bar button label fits and the note is one readable line that does not move the bar. Screenshots from the real app (Mirage, 1366×768).
