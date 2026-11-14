# Music and video in one project

These Command Search actions keep **one project** with optional music and picture. They never convert a song into a new file or wipe the other side. Undo reverses each change that writes to the project.

## Actions (Ctrl K or Edit › Music Video)

| Command | When to use | What it does |
|---|---|---|
| **Add video to this music project** | You started in Music Studio | Marks the project ready for picture. Import clips with Media afterwards. Song stays. |
| **Create synchronized music video** | You want song and picture linked | Same readiness plus a default music↔video sync model. Existing edits stay. |
| **Attach or create Music Studio session** | You started with video only | Adds a Music Studio starter arrangement if none exists; leaves video clips alone. |
| **Use this song in Montage** | Song should be available on the video side | Marks the song for Montage use without deleting the Music Studio arrangement. |
| **Open associated music arrangement** | Jump to the song | Switches to Music Studio Arrange. Does not change the project. |

![Command Search listing Music Video lifecycle commands](images/combined-actions-ctrlk.png)

## Shortcuts
- Open Command Search: Ctrl+K (or Ctrl+Shift+P).
- Menu: **Edit › Music Video** lists the same five commands when Music Studio is available.
- Studio pill: Video | Music | Music Video — switching studios does not stop exports, recordings or plugins.

## Limits and troubleshooting
- Commands stay hidden while Music Studio is unavailable.
- If the music part was written by a newer build or cannot be read, the action refuses and leaves the file unchanged.
- Placing video clips on the timeline and bouncing a mix into the soundtrack are separate Media / hand-off steps.

## Interface levels
Quick / Standard / Pro share the same commands; unfinished Music Video polish tools stay dark elsewhere.

## Evidence
Unit tests: `test/combinedActions.test.ts`. Harness: `planning/app/checks/r13-combined-actions.mjs` (Ctrl K lists all five; shot above). See also [Workspace](workspace.md).
