# Stem exchange

A stem exchange package is one folder that holds a song's stems, its MIDI parts and a small manifest (title, length, sample rate, tempo map, time signature, key, markers and track names). Another app can import the stems and MIDI as ordinary files, and the same package can be read back into Mirage.

## Use it
There is no button for this in the app yet. The package format and the code that writes and reads it are finished and tested. A later update adds the commands to save and open a package. Until then, use **Mix as WAV** with **Also save as** in the Music Studio export, and export MIDI from Music, to get the separate files.

What a package looks like:

| Package | Contents |
|---|---|
| Ordinary song | `manifest.json`, `exchange.json`, `stems/<track>.wav` (or flac/aiff/mp3/ogg), `midi/<track>.mid` |
| Protected song | `exchange.json`, `manifest.mmx` and `data/001.mmx`, `data/002.mmx`, and so on, all encrypted |

## Shortcuts
None yet.

## Limits and troubleshooting
- **Protected songs are always encrypted.** A song in a protected area can only be packaged encrypted, with that area's key. File names in the package do not show track names, and the only plain file (`exchange.json`) just says the package is protected. To open it, unlock the same protected area first. Other apps cannot read a protected package.
- **Checked on open.** Every file in the package has its size and checksum stored in the manifest. If a file was changed, cut short, swapped with another or is missing, Mirage refuses it with a message and does not import a damaged copy.
- **Never overwrites.** Saving into a folder name that already exists is refused. If saving fails, the half-written package is removed.
- Track names with characters that are not allowed in file names (such as `: / ?`) get `_` in the file name. The real name is kept in the manifest. Two tracks with the same name get `(2)`, `(3)` and so on.
- Up to 256 files per package.
- We have not yet tested importing a plain package into other apps. The stems are standard audio files and the MIDI parts are standard MIDI files.

## Interface levels
To be filled when the save and open commands ship.

## Evidence
Format and protection: `test/exchange.test.ts` (round-trip, refused changes, no plaintext in a protected package). No screenshot yet because there is no control in the app.
