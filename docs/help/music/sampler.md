# Play your own samples with the Sampler

Music Studio only. The Sampler plays audio files you choose, spread across the keyboard, instead of the built-in instrument.

![The Sampler editor with two zones](images/sampler-editor.png)

## Set it up

1. Select a MIDI instrument track and open **Sampler** under its clip.
2. **Add samples…** picks one or more audio files. Each becomes a zone.
3. For each zone set the **low** and **high** key, the **root key** (the pitch the recording was made at), velocity range, round-robin group, tune, gain, pan, and the amp envelope (attack, decay, sustain, release).
4. **Voices** sets how many notes can sound at once (1 to 32). When the limit is reached the oldest note is stopped with a short fade.

Every change is one step in Undo (Ctrl+Z) and Redo (Ctrl+Y). Play, Mix as WAV and Bounce use the same sampler. Removing every zone returns the track to the built-in instrument.

## Import and export patches

- **Export patch…** saves the zones and settings as a JSON file. It stores sample file names, not the audio.
- **Import patch or SFZ…** reads that JSON, or an SFZ file. Samples named in the file are looked up next to it (relative paths only) and added to the project.
- SFZ settings that are not supported (filters, for example) are not applied. They are listed under the editor as "ignored", never dropped silently.
- Other formats (EXS, NKI) are not supported yet.

## Privacy

In a protected profile the imported samples are encrypted like any other media. No readable copy is written to disk.
