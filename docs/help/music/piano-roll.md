# Edit MIDI notes

Compose and save MIDI note data in the development Music Studio. You can create, select, move, resize and delete notes and change their velocity. **Notes play and export through the built-in instrument; see [Hear and export MIDI](instruments.md) for what it supports.**

## Use it

1. Open Music Studio and scroll to **Piano roll**. Choose **New MIDI clip**. It creates a data track if needed and a16-beat clip starting at tick0. Existing clips remain in the **Clip** list.
2. Choose **Add note** for middle C at the clip start, or double-click an empty pitch row at the desired time. The ruler shows local beat/tick positions. One beat is480ticks; the grid is120ticks.
3. Click a note to select it. Ctrl/Cmd-click toggles it; Shift-click extends the selection in note creation order. Drag notes to move them. Drag the right edge to change duration. Escape cancels a drag.
4. In the shared Inspector below, choose **MIDI notes**. Change start tick, duration, pitch or velocity. For multiple notes, position/size changes preserve offsets. A mixed-velocity selection is labelled; changing velocity sets every selected note to that value.
5. Use **Delete notes** to remove selected notes. Each accepted edit is one shared Undo step. **Delete MIDI clip** removes the active clip; other clips remain. After deleting every clip on a data track, **Remove empty MIDI track** removes that track. These actions support Undo.
6. Save normally. MIDI data follows the project's existing password protection. Close and reopen the project; enter its password when requested. Earlier plain copies/backups are not retroactively protected.

## Quantize, humanize, swing and groove

1. Select the notes to change (Ctrl/Cmd+A selects all). With nothing selected the transform applies to every note in the clip.
2. Choose **Transform notes…** in the piano roll toolbar and pick **Quantize**, **Humanize**, **Swing** or **Groove**.
3. Set the options: grid (1/4 to 1/32) and strength for Quantize and Groove; swing percent for Swing; seed, timing ± ticks and velocity ± for Humanize. The same seed always gives the same result.
4. The grid shows a live preview and the panel says how many notes would change. Nothing is saved yet. **Cancel** discards the preview.
5. **Apply** changes the notes as one shared Undo step. Undo restores every note exactly.

Only note start times (and, for Humanize, velocity) change. Note lengths never change, starts never go below 0, and controllers (CC, pitch bend) are left where they are.

![Transform notes panel in the piano roll](images/note-transform-panel.png)

## Scale, key and chord pads

1. Choose **Scale and chords…** in the piano roll toolbar, then pick a **Key** and a **Scale**.
2. **Lock selected notes to scale** (or **all notes** when none are selected) moves each note to the nearest note in the scale. Ties move down. It is one Undo step.
3. Tick **Scale lock for note entry** and new notes from **Add note** or a double-click snap into the scale. While it is on, dragging a note snaps the note you grab into the scale, and Up/Down arrows move the selection by one scale step. The setting is not saved with the project; untick it to enter notes freely again.
4. For a seven-note scale (major, natural or harmonic minor, or a mode) the panel shows one chord button per scale degree. Pick an **Inversion** and a **Voicing** (Close, Open or Drop 2), then set the **Start tick** and **Length ticks**, and press a chord button. It writes the chord's notes into the clip at that position; one Undo removes the whole chord.

5. **Insert progression** writes a list of degrees in the key as consecutive chords. Type them as roman numerals or numbers, separated by spaces, commas or dashes (for example **I V vi IV** or **1 5 6 4**). Each chord uses the **Length ticks** value, starting at the **Start tick**. The whole progression is one Undo step, and a progression that would run past the end of the clip is refused.
6. **Insert arpeggio** plays the selected notes (or the notes of a selected chord) one at a time. Choose the pattern (Up, Down, Up and down, or Selection order), the rate (1/8, 1/16 or 1/32), the gate percentage (how long each step sounds), the octaves (1 to 4) and the number of steps (1 to 64). It starts at the earliest selected note and is one Undo step. Select notes first; the button is off when nothing is selected.

Chords and arpeggios are written as MIDI notes. They are not played back from this panel yet, so use Play in the transport to hear them. Scale lock and chord pads never change controllers (CC, pitch bend).

![Scale, chord and arpeggio panel in the piano roll](images/scale-chord-arpeggio-panel.png)

## Scale-aware piano roll (Labs)

When **Settings → Labs → Scale-aware piano roll** is on (off by default; 1.6.13 work-ahead):

1. The piano roll shows a **Key and scale** strip. **Set clip key** saves the key on the active MIDI clip (one Undo). **Set project key** writes the same key onto every MIDI clip (one Undo).
2. In-scale pitch rows are highlighted; out-of-scale rows are quieter. With a key set, new notes, drags and Up/Down snap into the scale (the existing Scale pad lock still overrides when it is on).
3. **Fold selected to scale** (or all notes) moves pitches into the key as one Undo — the same fold as Scale and chords.
4. **Ghost notes** (on by default) draws dashed notes from other MIDI tracks, aligned in time with the active clip. Ghosts are display-only; they cannot be selected or edited.

Protected projects keep the stored key with the rest of the project encryption. Turn the Labs flag off to hide the strip; saved clip keys remain in the file.

## Edit all tracks (Labs)

When **Settings → Labs → Multi-clip MIDI editing** is on (off by default; 1.6.13 work-ahead), the toolbar shows a **Tracks** group:

1. Tick **Edit all tracks**. Notes from every MIDI clip appear in one grid, each in its track's colour, placed in time against the active clip. Notes of other tracks are slightly faded.
2. Click a note to select it; Ctrl/Cmd or Shift+click adds or removes notes, including notes from other tracks. Clicking a note of another track makes that track active. The track buttons also switch the active track.
3. Drag a selection to move it (up or down changes pitch), or drag a note's right edge to resize. Arrows, Shift+Left/Right and Delete work on the whole selection. One action is one Undo step, even when it touches several clips.
4. If a change would push a note outside its clip, the whole edit is refused and nothing changes.

The velocity lane, controller lanes and note list still show the active clip only. Turn **Edit all tracks** off to return to single-clip editing; the selection is cleared. Protected projects stay encrypted as usual.

## Shortcuts

While the note grid or a note has focus: Insert adds; Left/Right moves120ticks; Up/Down moves one semitone (one scale step while Scale lock for note entry is on); Shift+Left/Right changes duration120ticks; Delete removes selected notes; Ctrl/Cmd+A selects all. Shared Undo/Redo works as elsewhere. Text fields keep text editing/undo. Toolbar buttons keep Space/Enter activation. Space in the grid does not start playback.

## Limits and troubleshooting

Use the **Note list** for paged checkbox selection, then the Inspector for keyboard edits. Pitch is0–127, velocity1–127, and notes must stay within the clip. If one selected note would cross a boundary, the entire edit is refused; move/resize less or change the selection. A changed-document message means the earlier edit was discarded safely; select the current notes and retry.

Dense views draw at most1024 visible notes and show a notice. All notes remain saved and reachable in the note list. Coincident notes can overlap; use that list to select each individually. This checkpoint has a fixed grid and clip length and no note audition. MIDI/instrument/drum clips already in a supported file can be selected, but only a MIDI data track is created here.

## The piano roll in its own window

![The piano roll in its own window](images/piano-roll-own-window.png)

**Window › Piano roll in its own window** moves the piano roll into a separate window, for example on a second monitor. The window's title bar reads "Piano roll — *project name*" (with **• Unsaved** while there are unsaved changes) and has **Undo**, **Redo** and **Dock back** at the right; the note grid takes all the height the toolbar, velocity lane and lists leave, so a taller window shows more octaves (at least ten rows stay visible; at a large UI scale in a short window the velocity lane and lists move below and the window scrolls). The **?** at the end of the toolbar shows the mouse and keyboard shortcuts. The **MIDI Editor** tab then says "The piano roll is shown in a separate window" with **Dock back**; closing the window or pressing **Dock back** (in either window) returns it.

- Adding, moving, resizing and deleting notes, velocity, the note list, controllers, transforms, scale and chord tools and the instrument choice work as in the docked piano roll. Each edit is one step of the project's single undo history (**Undo** in the window or **Edit › Undo** in the main window takes it back).
- If the project changed in the main window at the same moment, the window's edit is refused and nothing changes; it shows the current notes again so you can retry.
- The window can only change the music of the project. **Freeze**, **Bounce** and the **Sampler** use the audio engine and file pickers of the main window, so they stay there.
- The selection is shared: notes you select in the window are the ones the main window's Inspector (**Clip** tab › **MIDI notes**) shows and edits, and selecting a clip or track in the main window clears the window's note selection. The **MIDI notes** heading itself says what is selected (for example "1 note selected · pitch C4 (60) · velocity 100"), and a new selection scrolls the Inspector to that section, so it is readable even when the lower panel is short. The same goes for clips selected in the arrangement's own window.
- Locking the app closes the window.

Checked on Windows with one monitor. Several monitors, display changes, restoring at the next start and other platforms use the shared pop-out rules but were not checked separately for this window.

## Interface levels and evidence

The same data editor is available in the current Music workspace with its development feature flag; it is not a released1.6.6 feature. Full Quick/Standard/Pro behavior is planned. Windows app-harness evidence covers edit/undo, text-key isolation, pointer move/resize/cancel, plain/protected save/reopen and unknown-data preservation. 4K renderer layout uses viewport emulation on the available ultrawide display; physical4K, screen-reader and macOS/Linux checks remain untested.

![Real development piano roll and shared Inspector](images/piano-roll.png)

Related: [First MIDI phrase](../tutorials/first-midi-phrase.md), [Music basics](basics.md), [Devices](devices.md). Connecting a MIDI port does not enable recording.

Controller data is in the collapsible [controller lane and event list](controllers.md) beneath the note list. Its saved-event count stays visible; expanding it does not change your notes.
