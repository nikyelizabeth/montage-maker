# Stem exchange

A stem exchange package is one folder that holds a song's stems, its MIDI parts and a small manifest (title, length, sample rate, tempo map, time signature, key, markers and track names). Another app can import the stems and MIDI as ordinary files, and the same package can be opened again in Mirage.

## Use it
**Save a package**
1. In the Music Studio, choose **File › Export › Save exchange package…** (or press **Ctrl+K** and type "exchange").
2. Choose the stem format (**WAV** or **FLAC**), the bit depth (**16-bit** or **24-bit**) and whether to add **MIDI files for MIDI tracks**.
3. Click **Save package…** and choose a name and place for the new folder.
4. Mirage renders one stem per track with the normal stem export. Each stem also shows in Activity and Jobs. The dialog shows which file it is writing. **Cancel** (or **Esc**) stops the save and leaves nothing behind.

The **i** button next to the stem format explains the package; for a protected project it also says the package is encrypted.

![Save exchange package dialog](images/stem-exchange-save-mirage-1366x768.png)

**Open a package**
1. Choose **File › Import › Open exchange package…** (or Ctrl+K, "exchange").
2. Choose the package folder.
3. Mirage checks every file, then adds each stem as a new audio track and each MIDI file as a new MIDI track, all starting at the song start. It also replaces the song's tempo map with the package's, sets its time signature and adds its markers.
4. All of this is **one undo step**: **Edit › Undo** (Ctrl+Z) removes everything the package added.

![Result after opening a package](images/stem-exchange-opened-mirage-1366x768.png)

What a package looks like:

| Package | Contents |
|---|---|
| Ordinary song | `manifest.json`, `exchange.json`, `stems/<track>.wav` (or `.flac`), `midi/<track>.mid` |
| Protected song | `exchange.json`, `manifest.mmx` and `data/001.mmx`, `data/002.mmx`, and so on, all encrypted |

## Shortcuts
No key of its own. Both commands are in Ctrl+K search.

## Limits and troubleshooting
- **Protected songs are always encrypted.** A song in a protected project can only be packaged encrypted, with that project's key. Its stems are always WAV. File names in the package do not show track names, and the only plain file (`exchange.json`) just says the package is protected. If the project is locked, unlock it first. Other apps cannot read a protected package.
- **Protected packages open only into a protected project.** Their stems are sealed into that project's protected audio, so they never become plain files. Opening one in an ordinary project is refused with a message. To open it, the protected project it was saved from must be unlocked.
- **Checked on open.** Every file in the package has its size and checksum stored in the manifest. If a file was changed, cut short, swapped with another or is missing, Mirage refuses it with a message and imports nothing.
- **Ordinary packages are referenced, not copied.** Their stems stay in the package folder, like any audio you add. Keep the folder, or the song will show the stems as missing.
- **Never overwrites.** Saving into a folder name that already exists is refused. If saving fails or is cancelled, the half-written package is removed.
- Track names with characters that are not allowed in file names (such as `: / ?`) get `_` in the file name. The real name is kept in the manifest. Two tracks with the same name get `(2)`, `(3)` and so on.
- Tempo ramps are saved as the tempo at the start of the ramp.
- Up to 256 files per package.
- We have not yet tested importing a plain package into other apps. The stems are standard audio files and the MIDI parts are standard MIDI files.

## Interface levels
Both commands and the dialog are the same at every interface level. No level hides any part of the package.

## Evidence
Format and protection: `test/exchange.test.ts`. Save and open (plain, protected and locked; the window never chooses a path): `test/exchangeIpc.test.ts`. Opening as one undo step: `test/exchangeImport.test.ts`. In the app: `planning/app/checks/exchange-ui.mjs` (real stem renders, open, undo) in every theme and at 150 %.
