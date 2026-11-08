# Play your own samples with the Sampler

Music Studio only. The Sampler plays audio files you choose, spread across the keyboard, instead of the built-in instrument.

![The Sampler editor with two zones](images/sampler-editor.png)

## Set it up

1. Select a MIDI instrument track and open **Sampler** under its clip.
2. **Add samples…** picks one or more audio files. Each becomes a zone.
3. For each zone set the **low** and **high** key, the **root key** (the pitch the recording was made at), the **low** and **high velocity**, the **round-robin slot** (zones on the same keys and velocities take turns in slot order), tune in cents, gain, and the amp envelope (attack, decay, sustain, release).
4. **Voices** sets how many notes can sound at once (1 to 32). When the limit is reached the oldest note is stopped with a short fade.

Every change is one step in Undo (Ctrl+Z) and Redo (Ctrl+Y). Play, Mix as WAV and Bounce use the same sampler. Removing every zone returns the track to the built-in instrument.

## Missing samples

If a sample file was moved or deleted, its zone is marked **Missing sample**. Click **Relink…** on that zone and choose the replacement file. Only that zone changes, and the key range, velocity, tune and envelope stay as they were. Undo brings back the old file reference.

![A zone marked Missing sample with its Relink button](images/sampler-relink.png)

## Find samples in the Sample library

Above the zones, **Sample library** lists the audio items in your Library (the same Library as the Library view).

![The Sample library above the Sampler's buttons](images/sample-library.png)

- **Search** finds samples by name, tag or source.
- **Tag** shows only the samples with one tag. The list is grouped by tag (each sample sits under its first tag, alphabetically; samples without a tag are under **Untagged**).
- **Favourites only** shows the starred samples. Click the star on a row to add or remove a favourite.
- Select a row to see its tags. Type tags separated by commas and choose **Add tags**; click a tag to remove it. Tags and favourites are the same ones the Library uses.
- **Drag a row onto the Sampler** to add it as a zone. It is one step in Undo (Ctrl+Z).

Each row shows its length. Its tempo (BPM) and key say **not analysed** until analysis is available for it: the app does not guess them. Loop detection, key analysis and sample-pack indexing are not in the app yet. Protected Library items show **Locked (protected)**; they are read only from their private place.

## Slice a sample

Open **Slices** under a zone's sample to cut that sample into pieces. The waveform shows the whole sample, with a marker at each slice boundary.

![The slice editor with four equal slices](images/sample-slices.png)

- **Slice equally** cuts the sample into the number of parts you type (2 to 64).
- **Move a marker** by dragging it, or select it and press the left or right arrow key. Each move is one step in Undo (Ctrl+Z).
- **Clear slices** removes every marker.
- **Slice at onsets** places markers at the starts of sounds. It needs an analysis of the sample first, so it stays disabled, with the reason "No analysis yet for this sample.", until one exists.

Slice markers are saved with the project and come back when you reopen it. Playback still uses the whole sample: slices are not played separately yet, and one-shot conversion is not available yet. If a waveform cannot be drawn, the editor says so; slicing by count still works.

## Import and export patches

- **Export patch…** saves the zones and settings as a JSON file. It stores sample file names, not the audio, so the patch needs the sample files next to it to play.
- **Import patch or SFZ…** reads that JSON, or an SFZ file. Samples named in the file are looked up next to it (relative paths only) and added to the project. If one cannot be found, nothing is imported and the missing names are listed.
- SFZ settings that are not supported (filters, for example) are not applied. They are listed under the editor as "ignored", never dropped silently.
- Other formats (EXS, NKI) are not supported yet.
- Licences: a patch does not grant any right to the sample audio. Use only sounds you made or are licensed to use, and check the licence of any sample library before you share a patch with its samples.

## Privacy

In a protected profile the imported samples are encrypted like any other media. No readable copy is written to disk.
