# Start an audio song

Music Studio opens the audio arrangement, transport and basic mixer in the same project container as video. Switching Studio changes your view; it does not convert the project or erase its other content.

## Use it

1. Choose **New Music Project** from Home or File and create the starter song.
2. Choose **Add audio…** (in the Music Studio toolbar beside the engine status; **Open device setup…** is there too, and on a narrow window both fold into **More** and still work from the command search) and select an audio file, or drop supported audio from the Library. Ordinary added files are referenced; keep the original in place.
3. Play with the transport (or **Edit › Playback › Play / stop music**, Space, or Ctrl K). Select and drag an audio clip to move it; drag its edge to trim. Use Snap and the Bars/Seconds ruler to position it. Each completed edit can be undone.

   ![Edit › Playback with Play / stop music and Record MIDI](images/music-transport-edit-playback.png)
4. Use audio-track gain, pan, mute/solo and Master gain for the basic mix. **Memory locations** (Mixer Tools, or Ctrl+Shift+M) store named positions to recall while you mix — see [Memory locations](memory-locations.md). Save the project before closing, then reopen it to check the same clips and sources.
5. Route in the mixer (stereo): under a strip, **Output** sends it to Master, a group or a return. **Add group** and **Add return** create a group (a bus that several tracks can send to; it has its own fader) or an effects return. Returns are **solo safe** by default (they stay audible when other strips are soloed so sends keep sounding); **Ctrl+click** **S** on a return to turn that off or on — see [Monitoring](monitoring.md#solo-safe-on-returns). **Ø** inverts polarity. Each change is one Undo step, and a change that would make a loop is refused with a message. Playback and WAV export use the same routing.
   - **Inserts** (the effect rows at the top of a strip): click a built-in effect such as EQ or Comp to open **Effects on <track>** with its editor open. There you add an effect (**+ Insert**, or one of the presets), switch it on or off (●), move it up or down in the signal order (↑ ↓), remove it (×) and change its settings. Click the first empty row (–) to add one, or **+n** when the strip has more effects than rows. The Master strip works the same way. Right on the strip, each built-in effect row also has **BYP** (shown when the effect is bypassed, or when you point at or focus the row) to switch it off or on, and a **⋮** grip: drag a row onto another to move it there in the signal order, or press **Alt+Up** / **Alt+Down** on the row. Each switch or move is one Undo step; plugin rows have no BYP or grip on the strip: change them in the **Plugins** dialog. Ctrl K **Move effect earlier** / **Move effect later** move the effect you are editing (else the first one on the selected track). The editors, presets, A/B and automation lanes are described in [built-in effects](effects.md). A plugin row shows that plugin's own editor window; if the plugin is not running (crashed, missing or over the limit) its **Plugins** dialog opens instead and says why. **Plugins…** in the effects dialog adds a plugin.
   - **Sends** (under the inserts): on normal-width strips each send shows where it goes (for example **Reverb**), its level in dB (for example **-18.0**) and **Post** or **Pre** above its level bar. Click **Post** / **Pre** to switch the send between after and before the fader (one Undo step; greyed out on a locked strip). Click the name or level for that send's level slider. Narrow and docked strips show only the bars; point at a bar for its name. With more than two sends the second row says **+n more**.
     Click a bar (or the name) for that send's level, or **Sends** to add one. The level slider, **Pre**/**Post** (before or after the fader) and **Remove** are in the same **Effects on <track>** dialog; a strip's ⋯ menu has **Sends…** too. A whole slider move is one Undo step. Sends go to effects returns only, so add a return first.
   - **Effects and sends…** in Ctrl K opens the dialog for the selected track. Each add, switch, move, remove, setting or send level is one Undo step; a locked strip refuses send changes with its reason.
6. Fader feel: a fader's dB readout shows under it and in its tooltip; **double-click** resets to 0 dB, **Ctrl/Cmd-drag** or **Ctrl/Cmd-wheel** moves it finely, the wheel and **arrow keys** nudge it (Shift for bigger steps). A drag, nudge or wheel run is one Undo step. Touch and pen drag a fader after a short move, so a scroll or tap does not move it. **Select** a strip by clicking its name (Ctrl/Cmd or Shift adds more): moving one selected fader moves all of them and keeps their offsets; **Alt** while moving sets all selected strips to the same value. Selection is not saved with the project. Each strip shows its peak hold, the **max** peak since the last reset, and a **clip count** (× n); clicking the clip indicator resets all of them.
7. Exact values: click the dB or pan readout under a strip (or focus it and press **Enter**), type a value such as `-6`, `+3` or `-inf` for volume, or `C`, `L40`, `R12` for pan, then press **Enter**. **Esc** cancels; text that is not a number keeps the box open and marked invalid. One typed value is one Undo step.
8. Strip names, colours and icons: **double-click** or press **F2** on the name to rename; **Style** picks a colour and icon. The arrangement header shows the same name, colour and icon. The **R** button arms an audio track for recording and is disabled with its reason (for example "No audio input is open") when it cannot work.
9. Strip sections, EQ and gate: on the Mix page each strip has three sections with a caption: **Input / inserts** (trim, Ø and the effect rows), **EQ** and **Sends**. Click a caption (▸ / ▾) to open or close that section on **every** strip; a closed section shows how many items it holds. Narrow strips start with all three closed; normal strips start with inserts and sends open and EQ closed. Your choice is remembered for this profile and never changes the sound. Ctrl K has **Expand mixer strip sections** and **Collapse mixer strip sections**.
   - **EQ** shows a small curve of the strip's EQ effect (the first one when there are several), drawn from its settings, with a coloured dot on each band that boosts or cuts. Click the curve to open that EQ's editor. **BYP** switches every EQ on the strip off (or back on) in one Undo step; it is greyed out with the reason when the strip has no EQ or is locked. **Bypass EQ on selected strips** in Ctrl K does the same for the selected strips. A strip without an EQ shows "No EQ".
   - **GATE** (under GR) shows how much the strip's gate effect is turning the sound down right now, read from the audio engine. It shows — when the strip has no gate, or while the engine sends no reading.
10. Strip view: **Narrow strips** makes the strips slimmer. **Hide** removes a strip from the mixer view only: the track keeps playing and exporting, and the "hidden" list above the strips brings it back (**Show**, **Show all**). A folder strip's **Collapse** hides the strips of the tracks inside it (**Expand** brings them back). None of this is saved with the project.
11. Input trim, lock, note and pin (audio tracks and groups):
   - **Trim** (the slider above the pan) turns the track's own sound up or down by up to 24 dB **before** its effects, so a quiet recording reaches a compressor at a useful level. It does not move the fader or the send level. Double-click puts it back to 0 dB; arrow keys step 0.5 dB, Ctrl/Cmd for finer steps.
   - **Lock** (the padlock next to M and S) stops accidental changes: a locked strip refuses fader, pan, mute, solo, polarity, trim, record arm, output and send changes and says "is locked. Unlock the strip to change it." Name, colour, icon and note can still be edited. The lock is saved with the project, so the strip stays locked after you reopen it.
   - **Note** (under Details) holds up to 500 characters of text for that strip, saved with the project. In a protected project the note is stored inside the encrypted project like every other field; it is never written as plain text.
   - **Pin** keeps a strip at the left edge while the other strips scroll. It affects the view only and is not saved.
   - **Fader top** (above the strips) switches the fader range between +6 dB (default) and +12 dB. 0 dB stays at the same position and no stored level changes.
   Not yet available in 1.6.8: choosing a different input for a strip.
12. Instrument (MIDI) strips: a MIDI, instrument or drum track has the same fader, dB and pan entry, **M**, **S** and **Lock** as an audio strip, so you can balance the built-in instrument against your recordings. Playback, Mix as and stems all use the level and pan you set, and they are saved with the project. Moving the fader or pan while the song plays keeps the instrument sounding. An instrument strip has no **R** (record MIDI with the transport's MIDI record button) and no **Trim**, and its output always goes to Master in this version (no sends).

![The Mix page with the MIDI strip at -6 dB beside four audio strips; the MIDI strip has M, S and the lock but no R](images/mixer-instrument-strip.png)

![The mixer at 1280 x 800: Details, Style, Note, Hide and Pin share one row, and the track name has room beside M, S and the height button](images/daw-mixer-polish.png)

![Trim, Pin and Note on the strips (the lock keeps a nudge from changing the fader)](images/mx1b2-trim-lock-note.png)

![A pinned strip stays at the left edge after the strips scroll right](images/mx1b2-pin-scrolled.png)

![Fader top set to +12 dB](images/mx1b2-fader-top-12.png)

![Typing an exact volume and pan on a strip](images/mx1c-strip-entry.png)

![Two selected strips, both moved +0.2 dB by one keyboard nudge](images/mixer-fader-feel.png)

![Mixer with a group, a return, an output choice, a send and polarity](images/mixer-routing.png)

![Effects on a track: a compressor's editor open, with + Insert and the Sends section](images/mixer-effects-dialog.png)

![A send bar clicked: the send level slider, Post and Remove](images/mixer-send-level.png)

### Pan law

A pan law decides how loud a mono sound stays when you pan it, so a sound moved from the centre to a side does not get louder or quieter than it should. Choose it on the **Master** strip (**Pan law**, or search "Pan law" with Ctrl K): **0 dB**, **-3 dB (as before)**, **-4.5 dB** or **-6 dB**. It is one setting for the whole project and one Undo step ("Change pan law").

- It affects **mono sources**: instrument, MIDI and synth tracks. Stereo audio files keep their balance behaviour in every law, so changing the law does not change them.
- **-3 dB** is the default and the law every earlier project was mixed with. A project that never changed it stores nothing extra and sounds and exports exactly as before. Choosing -3 dB again removes the setting.
- -3 dB keeps the power constant (centre is 3 dB down, sides are full level). -6 dB is linear (centre 6 dB down). -4.5 dB sits between them. 0 dB keeps the centre at full level and raises the hard sides by 3 dB.
- Playback, the instrument and track bounces and Mix as WAV use the same law. The setting is saved in the project (inside the sealed file for a protected project).

![The Pan law choice on the Master strip, set to -6 dB](images/mx4b-pan-law.png)

## Edit audio clips

Arrangement **Edit** modes (**Grid**, **Slip**, **Shuffle**, **Spot**) change drag, trim, drop and delete — see [Arrangement edit modes](edit-modes.md).

Select one audio clip in the arrangement; its **Clip** section in the Inspector holds these controls. Each change is one Undo step with the name shown in Edit (for example "Split clip"):

- **Split at playhead** (key **S**) cuts the clip where the playhead is. It is available only when the playhead is strictly inside the clip; the two parts keep the same source, and the fade-in stays on the left part and the fade-out on the right part.
- **Duplicate** (key **Ctrl+D**; **Cmd+D** on macOS) copies the clip right after itself on the same track. The copy uses the same source and settings and can be moved afterwards.
- **Source offset (seconds)** slips the clip inside its source file: the clip keeps its place and length, and plays a different part of the audio. The field will not accept a value that runs past the end of the source file.
- **Clip gain (dB)** changes this clip only, between −96 and +24 dB. The track fader and master are not moved.
- **Fade in** and **Fade out (seconds)** set the fade lengths. Together they cannot be longer than the clip.

- **Reverse**, **Consolidate** and **Bounce to new track** make NEW audio from the selected clip or clips (select clips of one track; Reverse takes one clip). The audio is rendered by the same offline engine as Mix as WAV, in the Jobs list where it can be cancelled. **Reverse** replaces the clip with a backwards copy (its fades swap sides). **Consolidate** merges the clips, with clip gain and fades baked in, into one clip. **Bounce** renders the clips through the track (gain, pan, inserts) onto a new track and keeps the originals. Your original audio files are never changed, each action is one Undo step, and in a protected profile the new audio is stored encrypted. If there is not enough free space, or the project changes while the audio is being made, nothing is changed. Reverse is limited to 5 minutes of audio; split longer clips first.

![Clip section with the Reverse, Consolidate and Bounce to new track buttons](images/clip-derive-buttons.png)

- **Stretch and pitch** change a clip's length and pitch without touching the original file: see [Time stretch and pitch shift](time-stretch.md).

### Clip gain envelope

A **gain envelope** changes the level of ONE clip over time, for example to duck a loud word or fade a breath. It is different from the track fader (which moves the whole track) and from the single **Clip gain (dB)** number (one value for the whole clip). The envelope is drawn on the clip as a line with points, between −96 and +12 dB; the level is a straight line between points and holds at the first and last point.

- **Alt+click** on the clip's waveform creates an envelope. **Click** the line to add a point, **drag** a point to move it (it snaps to the grid in time and to 0.1 dB), **Delete** removes the focused point, and **double-click** removes the whole envelope. Each gesture is one Undo step, "Edit clip gain envelope".
- The Inspector's **Clip** tab shows **Gain envelope** with the number of points and **Remove envelope** only while the clip has one; Command Search (Ctrl K) finds **Remove clip gain envelope**.
- A locked strip refuses envelope edits. Splitting or trimming the clip keeps the shape for each part; Reverse mirrors it only for a lone clip that fills the reversed range; Consolidate and Bounce bake it into the new audio. The envelope is saved inside the project (encrypted in a protected project), and playback and Mix as WAV use the same engine, so a rendered file matches what you hear.

![A clip with a gain envelope and the Inspector Gain envelope section](images/mx3b-envelope.png)

A locked strip refuses these changes and the message says why. A refused change changes nothing. The keys S and Ctrl+D work while the arrangement has focus and one audio clip is selected; Command Search (Ctrl K) also finds Split at playhead and Duplicate, and its Source offset, Clip gain and Fades entries take you to those fields, since they need a value. Recorded takes are chosen in the take lanes panel (see [Take lanes and comping](take-lanes.md)); a track with a comp plays and mixes its comp. Dragging the clip edges still trims as before.

## Shortcuts

With Music Studio focused: **Space** play/stop (same as **Edit › Playback › Play / stop music**), **Left/Right** move one beat, **L** toggle loop. **Delete** removes selected clips from the arrangement, leaving source files intact. **S** splits the selected audio clip at the playhead and **Ctrl+D** duplicates it (see Edit audio clips). Standard Undo/Redo follows the app's shortcut list; typing in a text field keeps its text-edit keys.

**Track heights:** choose Compact, Normal or Expanded for all tracks or one track, drag a track's bottom edge, or press **Alt+Up/Down** for vertical zoom. Waveforms follow the lane height, and heights are saved with the project view. **Mixer and arrangement split:** drag the separator between them (or focus it and use the arrow keys). **Lower panel:** **Alt+L** collapses or opens the tabbed panel (Piano roll, Clip editor, Song properties); double-clicking an audio clip opens the Clip editor tab. All music-workspace text is at least 11 px and its buttons at least 24 px.

## Limits and troubleshooting

This is an audio workflow. MIDI port setup exists in development, MIDI tracks play and export through the built-in instrument ([details](instruments.md)), but durable MIDI recording is unfinished. The built-in insert effects play and export ([details](view-modes.md#built-in-insert-effects-play-and-export)). Comp selection, reverse/consolidate/bounce of audio clips (instrument tracks can be frozen or bounced, see [details](instruments.md#freeze-track-and-bounce-to-audio)), protected-take arrangement placement and complete Music Video export remain unavailable. Saved unsupported settings are kept and can block export instead of being silently ignored.

No sound: check output device setup, clip/source availability, mute/solo and Master gain. A missing source should be relinked or restored; do not delete the project. Unsupported/newer music data stays read-only/preserved. Windows has the recorded checks; other platforms and physical hardware combinations are not implied tested.

## Interface levels and evidence

Quick/Standard/Pro across every studio is planned, not three fully shipped music modes. Work in the controls currently shown; switching views must not discard hidden settings. Current development harness creates a real starter project at1280x800; image below is fixture-only.

![Real Music Studio starter project](images/music-overview.png)

Related: [Devices](devices.md), [Recording](recording.md), [Mix as audio file](export-wav.md). Full creator journey status is in J1; this page is not a claim that mastering/artwork/music-video stages are complete.
