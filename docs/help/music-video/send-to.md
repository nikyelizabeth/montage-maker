# Send to another studio

Send song or clip audio between Video and Music in the **same project**. Each send is either a **Live link** (edits follow) or a **Copy** (independent). Later studios (Live, teleprompter) appear in Command Search but refuse until they ship.

## Open Command Search
1. Press **Ctrl+K** (or **Ctrl+Shift+P**).
2. Type **Send** or **Send song** / **Send clip**.
3. Choose a Send-to command. Undo (Ctrl+Z) reverses each change that writes to the project.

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
