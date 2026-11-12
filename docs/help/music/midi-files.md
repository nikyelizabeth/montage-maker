# Import and export MIDI files

**File → Import → Import MIDI…** adds the tracks of a standard `.mid` file to your music project. **File → Export → Export MIDI…** saves the project's MIDI clips and tempo as a `.mid` file for another program. Both appear only while the Music Studio is available.

## Import

1. Open **Import MIDI…** and choose a `.mid` or `.midi` file (format 0 or 1, up to 16 MB).
2. Every track that has notes or controller events becomes a new MIDI track with one clip at the start of the song. Track names are kept.
3. The file's tempo changes and time signatures are merged into the project's tempo and time signature maps.
4. The whole import is **one undo step** named "Import MIDI". Undo removes the new tracks and clips.
5. If anything could not be kept, a list shows exactly what (for example text events, markers, key signatures, or notes that were never released). Nothing is dropped silently.

Files in SMPTE time or format 2 are refused with a message. The file is read in memory only; no copy is written next to your project.

![The Import MIDI result dialog in the Music Studio](images/midi-import.png)

## Export

**Export MIDI…** writes one track per MIDI, instrument or drum track that has clips, plus a first track for tempo and time signatures. Tempo ramps are saved as steps, and the list tells you. Drum pattern links are not stored in a MIDI file; the notes are.

## Protected projects

A `.mid` file is not encrypted. A protected project (including a Private window) therefore refuses **Export MIDI…** with an explanation; nothing is written. Importing into a protected project is allowed because the file is only read.

## Shortcuts

No dedicated shortcut. Press Ctrl+K and type "MIDI".
