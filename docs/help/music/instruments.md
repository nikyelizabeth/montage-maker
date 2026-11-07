# Hear and export MIDI with the built-in instrument

In the development Music Studio, MIDI, instrument and drum tracks now sound through one built-in polyphonic synthesizer, both when you press Play and in **File > Export > Mix as WAV**. This is behind the same development feature flag as the rest of Music Studio; it is not a released 1.6.6 feature.

## Use it

1. Add notes in the [piano roll](piano-roll.md) on a MIDI/instrument track. Mute and Solo on those tracks are honoured, as are the master and the audio tracks around them.
2. Press Play. The instrument starts with the transport, follows Stop and Locate, and stops cleanly when you change the project, lock the profile or change the audio device. A project with no MIDI clips never starts the instrument.
3. Export with **Mix as WAV**. The export is made by the same synthesizer as playback, so the file matches what you heard. Protected projects export only to an encrypted destination, like every other protected audio.

Audio and instrument tracks start together after Play or Locate. Locating during playback briefly pauses while the instrument is prepared at the new position. Stop also cancels a start that is still being prepared.

![Real development Music Studio: eight MIDI notes in the piano roll, which Play and Mix as WAV sound through the built-in instrument](images/instrument-piano-roll.png)

Music Studio adds MIDI notes on **MIDI** tracks (created by **New MIDI clip**). A project that has only MIDI clips and no audio clips can be exported with **Mix as WAV**; its length is the end of the last MIDI clip or note.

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
- The instrument sound is fixed (no patch editor). Inserts, sends, folders and comping are still unsupported in playback and export, and are refused with a message as before; the data is kept.
- If the audio device is lost while playing, the instrument is stopped and you must press Play again; it never resumes by itself.

## Privacy

MIDI in a protected project is encrypted at rest like the rest of the project. Instrument playback is generated in memory; a protected export is written only to its encrypted file, never as a plain temporary file.
