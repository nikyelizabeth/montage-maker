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

Each row shows its length. Its tempo (BPM) and key say **not analysed** until analysis is available for it: the app does not guess them. Key analysis is not in the app yet, so **Key: not analysed** stays. Protected Library items show **Locked (protected)**; they are read only from their private place, and dropping one on the Sampler works the same way.

### Index a sample pack

![Index pack button and a protected row in the Sample library](images/sample-pack-index.png)

Choose **Index pack...** and pick a folder. The app reads only the folder's `pack.json` file, nothing else: it does not open, copy or import the sounds. It then shows the pack name, how many files it lists, their total size and the licence text the pack states. If the pack states no licence it says **Licence not stated**; the app never guesses one. Choose **Cancel indexing** to stop. A folder without a readable `pack.json`, a manifest that is too large (over 256 KB or 20,000 files) or one with unsafe file paths is refused with a short reason. Folders inside the app's own data are refused. The result is shown only on screen; it is not saved.

A `pack.json` looks like `{ "name": "My drums", "licence": "CC0", "files": [ { "path": "kick.wav", "size": 52044 } ] }`.

### Loops

Select a row, then choose **Find loop**. The app reads that one sample in memory (up to 60 seconds of it) and reports either **Loop found: start–end s** or **No loop found in this sample.** Nothing is guessed. A found loop is kept with the sample's analysis (in the private place for protected samples, and cleared when the Library locks).

![A loop found for a sample, with Apply found loop in the Sampler zone](images/sample-loop-found.png)

Once a sample has a stored loop, its Sampler zone shows a loop control. **Apply found loop** sets the zone's loop points in one step (Undo with Ctrl+Z, Redo with Ctrl+Shift+Z); **Clear loop** removes them. The points are scaled to the file's own sample rate.

Loop playback is not native yet: the loop points are saved with the zone, but the Sampler still plays the whole sample. Key analysis is deferred, so the key is still **not analysed**.

### Listen to a sample (audition)

Selecting a row also shows the sample's whole waveform with a **Play** button. **Stop** (or the end of the sample) ends playback. It plays through the same media route as the Library, so protected samples stay private, and playback stops when the Library locks. If a waveform cannot be made, the row says **Waveform unavailable for this sample.**

![The waveform and Play button for a selected sample](images/sample-audition.png)

## Slice a sample

Open **Slices** under a zone's sample to cut that sample into pieces. The waveform shows the whole sample, with a marker at each slice boundary.

![The slice editor with four equal slices](images/sample-slices.png)

- **Slice equally** cuts the sample into the number of parts you type (2 to 64).
- **Move a marker** by dragging it, or select it and press the left or right arrow key. Each move is one step in Undo (Ctrl+Z).
- **Clear slices** removes every marker.
- **Audition 1, 2, ...** plays just that slice, from its start to its end, and stops by itself. Press it again (it reads "Stop") to stop sooner. Audition does not change the project, does not touch the transport and does not add an undo step.
- **Slice at onsets** places markers at the starts of sounds. It needs an analysis of the sample first, so it stays disabled, with the reason "No analysis yet for this sample.", until one exists.

![Audition buttons, one per slice](images/sample-slices-audition.png)

Slice markers are saved with the project and come back when you reopen it. When the sampler plays notes it still uses the whole sample, and one-shot conversion is not available yet. If a waveform cannot be drawn, the editor says so; slicing by count still works.

## Import and export patches

- **Export patch…** saves the zones and settings as a JSON file. It stores sample file names, not the audio, so the patch needs the sample files next to it to play.
- **Import patch or SFZ…** reads that JSON, or an SFZ file. Samples named in the file are looked up next to it (relative paths only) and added to the project. If one cannot be found, nothing is imported and the missing names are listed.
- SFZ settings that are not supported (filters, for example) are not applied. They are listed under the editor as "ignored", never dropped silently.
- Other formats (EXS, NKI) are not supported yet.
- Licences: a patch does not grant any right to the sample audio. Use only sounds you made or are licensed to use, and check the licence of any sample library before you share a patch with its samples.

## Long samples play from disk

While you listen, a long sample (more than about 44 seconds of stereo at 48 kHz) does not have to sit in memory. The app decodes it once into a private working file for this session, keeps only its first second or so in memory, and reads the rest from disk just ahead of the notes you play.

- **Sampler memory** in **Audio device setup** sets how much memory those samples may use (256 MB to 4 GB, 512 MB by default). A change applies the next time the audio engine starts. See [Choose audio and MIDI devices](devices.md).
- Export, bounce and freeze load every sample fully, so the result never depends on disk speed.
- If the disk cannot keep up, a note can briefly go silent; it is never cut short in an export. If there is no room for the working file, the sample simply stays in memory.
- Protected samples, and every sample while a protected project or profile is open, always stay in memory: no decoded copy is written to disk.
- The working files are deleted when you close the project's audio session, lock, log out or quit, and anything left by a crash is removed the next time the app starts.

![Sampler memory in Audio device setup](images/sampler-memory-setting.png)

## Privacy

In a protected profile the imported samples are encrypted like any other media. No readable copy is written to disk.
