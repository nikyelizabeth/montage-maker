# Hear and export MIDI with the built-in instrument

In the development Music Studio, MIDI, instrument and drum tracks now sound through one built-in polyphonic synthesizer, both when you press Play and in **File > Export > Mix as WAV**. This is behind the same development feature flag as the rest of Music Studio; it is not a released 1.6.6 feature.

## Use it

1. Add notes in the [piano roll](piano-roll.md) on a MIDI/instrument track. Mute and Solo on those tracks are honoured, as are the master and the audio tracks around them.
2. Press Play. The instrument starts with the transport, follows Stop and Locate, and stops cleanly when you change the project, lock the profile or change the audio device. A project with no MIDI clips never starts the instrument.
3. Export with **Mix as WAV**. The export is made by the same synthesizer as playback, so the file matches what you heard. Protected projects export only to an encrypted destination, like every other protected audio.

Audio and instrument tracks start together after Play or Locate. Locating during playback briefly pauses while the instrument is prepared at the new position. Stop also cancels a start that is still being prepared.

![Real development Music Studio: eight MIDI notes in the piano roll, which Play and Mix as WAV sound through the built-in instrument](images/instrument-piano-roll.png)

Music Studio adds MIDI notes on **MIDI** tracks (created by **New MIDI clip**). A project that has only MIDI clips and no audio clips can be exported with **Mix as WAV**; its length is the end of the last MIDI clip or note.

## Choose a preset

In the piano-roll toolbar, **Find instrument** narrows the list and **Instrument** picks a built-in preset for the selected instrument track (or **Default voice**). Picking is one undoable step, is saved with the project and is the same sound for Play and Mix as WAV. If a project names a preset this version does not know, it is shown as "(custom, kept)", stays saved and plays with the default voice.

![Real development Music Studio: the piano-roll toolbar with the instrument preset picker](images/instrument-picker.png)

## Freeze track and Bounce to audio

Both buttons sit next to the preset picker and render the selected instrument track's MIDI into **new audio**:

- **Bounce to audio** adds a new audio track with the rendered sound; the instrument track keeps playing as before.
- **Freeze track** does the same and also mutes the instrument track, so you hear the audio instead of the synthesizer (useful when a passage is heavy on voices).

Both are also commands: press **Ctrl K** and type "Freeze track" or "Bounce to audio" while an instrument track's clip is open in the piano roll.

Each is a single undo step: **Undo** removes the new audio track (and unmutes the instrument). The MIDI notes, the preset and the instrument track are never changed. While the audio is made, "Making audio…" shows and the buttons are disabled. If you edit the project while it is being made, nothing is applied and a message says so; press the button again. A muted track, a track with no notes, or one longer than the limit shown in the message is refused with a message.

![Real development Music Studio: after Bounce to audio, a new audio track holds the rendered instrument](images/instrument-bounce.png)

### Offline or real-time bounce

The small **Mode** list after the two buttons chooses how the audio is made (hover it for a reminder):

- **Offline** is the default: the track is rendered in the background, usually much faster than it plays.
- **Real-time** is for plugins or hardware that cannot render offline. It plays the track through once, from its start to the end of its last note's tail, and records what the audio engine produces. It takes as long as the track plays and you hear it while it records. "Recording in real time…" shows with the time so far and a **Cancel** button, and the keyboard focus moves to Cancel: press **Enter** or **Esc** to stop. Cancel (or **Ctrl K** › "Cancel real-time bounce", or cancelling it in **Jobs**) stops the transport and keeps nothing. When the bounce ends, the focus goes back to the button you started it with. Progress is shown in **Jobs**. If you switch to another page (for example **Mix**) and back while it records, the status and **Cancel** are still there, and the Mode you picked for the track is kept.

Some processors can only run in real time (plugins that say so, and external hardware inserts). When a track has one that is switched on, the list is set to Real-time and cannot be changed; a short line under it says "Real-time required by" and names the processor. Their reported latency (and, for hardware, the measured round trip) is compensated, so the bounced audio lines up with the notes. The app's built-in processors all render offline, so today real-time is only used when you pick it.

![Real development Music Studio: a real-time bounce recording, with Freeze track, Bounce to audio, the Mode list, "Recording in real time…" and Cancel (open the piano roll's More section to see the bounce controls)](images/instrument-bounce-realtime.png)

A real-time bounce fails with a message, and nothing is saved, if the playhead is moved or looping interrupts it, if the transport stops before the end (for example when no audio output is running), or if the computer cannot keep up. Turn looping off before a real-time bounce. The result is the same audio as an offline bounce: the same rules for undo, protected projects (encrypted file only) and full disks apply.

### Frozen tracks and Unfreeze

A frozen instrument track shows a **Frozen** badge with an **Unfreeze** button, both next to the preset picker and on the track's strip in the Mixer. While a track is frozen, its audio track plays instead of the instrument, and Freeze and Bounce are not offered for it again.

**Unfreeze** removes the frozen audio track, unmutes the instrument and puts the track back exactly as it was before Freeze (the MIDI, the preset, the gain and pan were never touched). It is one undo step; **Undo** freezes it again. The frozen state is saved with the project, so it is still there after you close and reopen it.

![Real development Music Studio: the Mixer strip of a frozen instrument track with the Frozen badge and the Unfreeze button](images/instrument-frozen-mixer.png)

If the disk is full or the audio engine stops while the audio is being made, nothing is added to the project and no partial file is kept; a message says what happened and you can try again.

In a protected project the new audio is written only to an encrypted file. The rendered files live in the app's derived-audio folder; the audio of a Freeze you later undo stays on disk until a future cleanup (it uses disk space only and is not shown anywhere).

## What the instrument supports

- Notes with velocity, 32 voices at once. If a passage needs more than 32 voices, playback or export stops with a message instead of silently dropping notes.
- Controllers: modulation (1), channel volume (7), expression (11), sustain pedal (64), all sound off (120), reset controllers (121, a subset: it releases the pedal, centres bend, clears modulation and expression, and keeps channel volume), all notes off (123).
- Pitch bend.

## Limits

- **Pressure, program change and other controllers are refused**, not ignored. The message names the problem and nothing plays or exports until you remove the event. The data stays saved in your project.
- SysEx events are refused for the same reason.
- At most 8 instrument tracks with clips, and at most 4096 MIDI events in the played or exported range.
- **Looping is not available with instruments yet** for live Play: turning on the loop while a project with MIDI plays stops the instrument and shows a message. Exporting a loop range as a WAV is not affected.
- **No release tail for a selection or loop export**: notes still sounding at the end of a selected or loop range are cut there. Exporting the whole arrangement keeps the tail setting.
- **Solo** works across audio and instrument tracks together: soloing an audio track silences instrument tracks that are not soloed, and the other way round.
- A project whose tempo map cannot be used says so when you export, rather than "no audio to render".
- There is no patch editor: you choose one of the small built-in presets (below). Inserts, sends, folders and comping are still unsupported in playback and export, and are refused with a message as before; the data is kept.
- If the audio device is lost while playing, the instrument is stopped and you must press Play again; it never resumes by itself.

## Privacy

MIDI in a protected project is encrypted at rest like the rest of the project. Instrument playback is generated in memory; a protected export is written only to its encrypted file, never as a plain temporary file.
