# Send to another studio

Send song or clip audio between Video and Music in the **same project**. Each send is either a **Live link** (edits follow) or a **Copy** (independent). Later studios (Live, teleprompter) appear in menus and Command Search but refuse until they ship.

## Open Send to
- **Edit › Send to** or **Tools › Send to** — Song → Video (live or copy), Clip → Music (live or copy), and the later Live / teleprompter rows. (Tools › Browser › Send to project is separate: Browser media into the open project.)
- Or press **Ctrl+K** (or **Ctrl+Shift+P**), type **Send** or **Send song** / **Send clip**, and choose a command.

Undo (Ctrl+Z) reverses each change that writes to the project. A short toast shows **Live link** or **Copy** after a successful send, or a refusal reason when the target is not ready or nothing is selected.

![Edit › Send to submenu](images/send-to-edit-menu.png)

![Command Search listing Send-to commands](images/send-to-ctrlk.png)

## Song → Video
| Command | Badge | What it does |
|---|---|---|
| **Send song to Video (live link)** | Live link | Marks the song for use from Video / Montage. Music arrangement stays. |
| **Send song to Video (copy)** | Copy | Same readiness, recorded as a copy so later Music edits are not treated as a live follow. |

## Clip audio → Music
Select a soundtrack piece on the Video timeline first.

| Command | Badge | What it does |
|---|---|---|
| **Send clip audio to Music (live link)** | Live link | Adds a linked Music track (same as **Edit audio in Music Studio**). Original audio is kept. |
| **Send clip audio to Music (copy)** | Copy | Adds an independent Music track from the same file **without** linking the piece. |

See also [Edit audio in Music Studio](../video/edit-audio-in-music-studio.md).

## Not available yet
- **Send image to Live** — Live Studio is not in this build.
- **Send script to teleprompter** — Documents / teleprompter is not in this build.

These stay listed so you can find them later; choosing them shows a short refusal and changes nothing.

## Privacy
Protected projects keep indexes encrypted. Send-to never uploads media; it only links or copies inside the open project. Explicit uploads (Library, Browser, cloud) stay separate.

## Interface levels
Quick / Standard / Pro share the same commands. Unfinished targets stay labelled, never mocked as done.
