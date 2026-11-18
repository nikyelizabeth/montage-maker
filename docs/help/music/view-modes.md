# Music Studio view modes, velocity lane, automation lane and mixer

The **Arrange / Mix / Editor** switch sits above the arrangement. It only changes what you see; it never changes the project, and a view you leave keeps its selection and scroll position. Mute, solo and record-arm use the same commands in every view (including a [mixer in its own window](#the-mixer-in-its-own-window)).

| View | Shows |
| --- | --- |
| **Arrange** | The arrangement, the lower panel and the mixer (the full workspace). |
| **Mix** | The mixer only, with the strips, Master, metronome and tuner (see [The Mix view](#the-mix-view)). |
| **Editor** | The arrangement with the piano roll, drum rack and clip editor under it (labelled Editor so it is not confused with the Edit menu). |

**Toggle Editor ↔ Mix.** Press **Ctrl+=** (Command Search: *Toggle Editor and Mix views*) to switch between Editor and Mix in one step — the same Ctrl+= Edit ↔ Mix convention used in many DAWs. From Arrange, the toggle goes to Mix. You can also click the Mix or Editor tab, or run **Arrange view** / **Mix view** / **Editor view** from Command Search.

## Coming from another DAW

| Other DAW | Mirage |
| --- | --- |
| **Edit** window (tracks and clips) | **Editor** tab (arrangement + lower editor). **Arrange** is the full workspace with the mixer still visible. |
| **Mix** window (faders) | **Mix** tab (mixer only), or **Window › Music mixer in its own window** for a second monitor. |
| **Ctrl+=** Edit ↔ Mix | **Ctrl+=** (*Toggle Editor and Mix views*). |
| Mute / Solo / Record | Same track, one command each (`music.muteTrack` / `music.soloTrack` / `music.armTrack`) in Arrange, Mix, Editor and a detached mixer. |

Short stub with more mapping notes: [Coming from another DAW](switching-from-another-daw.md).

![The Arrange view at 1366 x 768](images/view-arrange.png)

![The Edit view with the piano roll panel open](images/view-edit.png)

## Velocity lane

In the piano roll, the **velocity lane** sits under the notes. Each note has a bar; **drag a bar up or down** to set that note's velocity (1 to 127). With a bar focused, **Arrow Up/Down** changes it by 1 and **Shift+Arrow** by 10. One drag or nudge run is one Undo step. See [Piano roll](piano-roll.md).

## Automation lane

![Volume and pan automation lanes at 1366 x 768, the pan point at full right selected](images/automation-lane.png)

A track that has automation shows a lane under it, labelled with the property (for example volume or pan). The lane works like the [keyframe lane](../video/keyframe-lane.md) under the video timeline:

- **Double-click** the lane to add a point. Click a diamond to select it and move the playhead there; Shift or Ctrl+click adds to the selection; drag on empty space to box-select; **Ctrl+A** selects all.
- **Drag** a selection to move it in time (it snaps to the playhead and to other points). Points on a musical grid keep their place in the bars when the tempo changes; points in seconds do not.
- **Right-click** for the easing presets, **Custom curve…**, copy, paste and delete. **Delete** removes the selected points.
- **Ctrl+C / Ctrl+V** use the same clipboard as the keyframe lane: volume keys copied from a video clip paste onto a volume lane at the playhead, and the other way round. Pan points can be pasted onto a pan lane only; anything the target cannot take is skipped and the note says how many.

Hover a diamond to see its value with the unit (volume in dB, pan as L/C/R percent) and its time. Points at the top or bottom of the range and at the very start of the song are drawn whole inside the lane, so they are as easy to grab as any other point.

Every change is one Undo step. A track that is locked refuses the edit.

To record lanes by moving the fader, pan or a plugin's dry/wet while the song plays, and to switch a strip's lanes off, see [Automation modes, recording and plugin lanes](automation.md).

**What you hear.** Playback and a mixdown export follow the lanes to the exact sample, and both sound the same: a volume lane adds its dB to the strip's fader (a muted strip stays silent), a pan lane replaces the strip's pan, and a plugin's **Dry/wet** lane moves that plugin's dry/wet, and a plugin parameter lane moves that parameter inside the plugin (up to 16 automated parameters per plugin; the value is updated every 32 samples, under a millisecond). Edits reach playback within about a tenth of a second. Master pan lanes are kept and shown, but they do not play yet.

## The Mix view

![The Mix view at 1440 x 900](images/mix-view-strips.png)

In the **Mix** view the strips start at the left edge, one rounded card per track, and the **Master** card stays at the right end. If there are more strips than fit, the strips scroll sideways and Master stays in view.

Each card, top to bottom:

- a **colour bar** and the track name in the track's colour (click the name to select the strip; double-click or F2 to rename; the selected strip has an accent outline);
- three **insert slots**: a chip for each real insert (EQ, Comp, Gate and so on; a struck-through chip is bypassed; "+n" means more inserts), a dash for an empty slot;
- **Sends**: a thin bar per send, shown only when the track has sends;
- **Pan**: a knob-style handle in the track colour (hover or focus shows the value);
- the **fader** with its level meter beside it and the **dB** value under it;
- **M** (mute), **S** (solo, amber when on), **R** (record arm, red when on; audio tracks only) and the lock;
- the **output** at the bottom ("Master" or the group or return it feeds).

### Built-in insert effects play and export

The built-in insert effects (**EQ**, **High pass**, **Low pass**, **Compressor**, **Limiter**, **Gate**, **Delay** and **Reverb**) on tracks, groups, returns and the Master are heard when you press Play and are in the mix you export with **Render mix**, in the order of the chain. Playback and export use the same processing, so the exported file sounds like what you heard. A bypassed insert stays in the chain without effect. A **Limiter** on a track delays that track slightly; the other tracks are delayed by the same amount, so everything stays in time and the export starts exactly at the song start. A **Limiter** on the **Master** delays the whole mix by the same small amount (about 1.5 ms) while you listen; the export leaves that delay out, so it also starts exactly at the song start and stays in sync with video. Up to 8 **Delay** and **Reverb** inserts can be used at the same time; with more, export is refused with a message (nothing is removed). Removing a Delay or Reverb, or deleting its track, frees its place a moment later, so you can move these effects between tracks as often as you like. Changing an effect setting while playing does not interrupt playback. VST3 effects on a track run after the built-in inserts ([details](plugins.md)).

The top row has the **All / Tracks / Buses** filter (Buses appears only when the project has groups or returns), **Narrow / wide**, and a **⋯** menu with the fader height and **Fader top** (+6 or +12 dB). The pan law is in the **⋯** menu of the Master card. The recorder, metronome and tuner are under **Tools** below the strips. A strip's own **⋯** menu keeps its style, notes, routing and hide/pin.

Strip **GR / WIDTH / PHASE** readouts sit under each pan knob: GR is live when the engine reports insert gain reduction; WIDTH and per-track PHASE stay **—** until the host exposes them (Master PHASE uses scopes correlation while Loudness and scopes is on). See [Meters and scopes](meters.md). Snapshots A/B, VCAs and the loudness card are available where their own help pages say. Planned platform loudness numbers (sources only): [Loudness targets](loudness-targets.md). Details are in [Start an audio song](basics.md).

## The mixer in its own window

![The music mixer in its own window](images/mixer-own-window.png)

**Window › Music mixer in its own window** moves the mixer into a separate window, for example on a second monitor. The window's title bar reads "Music mixer — *project name*" (with **• Unsaved** while there are unsaved changes) and has **Undo**, **Redo** and **Dock back** at the right. **Master** sits directly after the last strip; when there are more strips than fit, the strips scroll sideways and Master stays in view at the right. The faders grow with the window height. **Tab** moves from the title bar buttons to the mixer's top row and then through each strip; the focused control shows an outline around it, while a lit **M** or **S** is filled. While the mixer is out, its place in Music Studio shrinks to a slim strip that says "The music mixer is shown in a separate window" with **Dock back**, and the arrangement gets the width; closing the window or pressing **Dock back** (in either window) returns it at its old width.

- Faders, pan, mute, solo, lock, sends, routing, groups and returns work as in the docked mixer. Each change is one step of the project's single undo history: **Undo** in the window or **Edit › Undo** in the main window takes it back.
- The window can only change the music of the project; it cannot change the video, the render settings or anything else.
- Recording (record arm and inputs), the metronome and the tuner stay in the main window, so the window does not show them (the **i** next to **Narrow / wide** says so).
- The level meters of the strips and of Master move while the project plays, like in the docked mixer (peak, RMS, peak hold and the clip indicator). The main window sends the window only the levels of the project's tracks — never the input (microphone) level — and stops within a few seconds when the window is closed, minimised or hidden.
- Locking the app closes the window. It follows **Window › Remember pop-outs** and saved workspace layouts through the same rules as the other pop-outs.

Checked on Windows with one monitor, including saved layouts and restoring at the next start (see below). Several monitors, display changes and other platforms use the shared pop-out rules but were not checked separately for this window.

## The arrangement in its own window

![The arrangement in its own window](images/arrangement-own-window.png)

**Window › Arrangement in its own window** moves the arrangement (tracks, clips with their waveforms, ruler and overview) into a separate window, for example on a second monitor. The title bar reads "Arrangement — *project name*" (with **• Unsaved** while there are unsaved changes) and has **Undo**, **Redo** and **Dock back**. The lanes take the window's height. While the arrangement is out, its place in Music Studio shows "The arrangement is shown in a separate window" with **Dock back**, and the panels below get the height.

- Selecting, moving, trimming, splitting (**S**), duplicating (**Ctrl+D**) and deleting clips, mute and solo, track heights, zoom and the loop range work as in the docked arrangement. Each edit is one step of the project's single undo history: **Undo** in the window or **Edit › Undo** in the main window takes it back.
- Clicking the ruler moves the playhead of the main window's transport; while the song plays, the window's playhead follows it.
- The selection is shared: a clip or track selected in the window is what the main window's Inspector shows, and the other way round.
- The window can only change the music of the project; it cannot change the video, the render settings or anything else.
- Record arm and dropping files on the lanes stay in the main window, so the window does not offer them. Add audio in the main window (**Add audio…** or drop files on the docked arrangement).
- Locking the app closes the window. It follows **Window › Remember pop-outs** and saved workspace layouts through the same rules as the other pop-outs.

Checked on Windows with one monitor.

## Layouts with music windows

- **Window › Save workspace layout…** remembers which music windows are open (mixer, piano roll, arrangement) and where. Choosing the layout later (at the end of the **View** menu, or **Window › Manage presets…**) reopens them at those places and docks the windows the layout does not have.
- The built-in **Music Studio** layout (end of the **View** menu) docks everything. **Music Studio, two monitors** puts the music mixer on your second display; with one display it opens the mixer next to the main window and says so.
- With **Window › Remember pop-outs** on, the music windows that were open when you closed the app come back with the song at the next start (a new song without any clips opens with every panel docked). Nothing is brought back while the app is locked or in a decoy session.

Checked on Windows with one monitor: saving a layout with the mixer and piano roll out, Dock all, applying it (both reopened at their places), both built-ins, and closing and restarting the app. Two monitors were not available for the check.

## Window sizes and themes

The three views fit 1366 x 768 and 2560 x 1440, 150% interface scale, the Light theme and High contrast. When the window is short, the workspace scrolls vertically; the view switch stays reachable.
