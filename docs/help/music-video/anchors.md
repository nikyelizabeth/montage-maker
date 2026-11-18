# Anchors

Keep clips lined up with the musical grid, or pinned to exact time, when the tempo changes.

## What is available now
Every music clip has an anchor mode:
- **Musical**: the clip is pinned to a bar and beat. When you change the project tempo, the clip moves with the grid so it still starts on the same beat. Clips added from the library or the piano roll start out musical.
- **Absolute**: the clip is pinned to an exact time. A tempo change leaves it where it is. Recorded takes and processed (derived) audio start out absolute, so a performance never shifts under you.

Changing the tempo is one undo step: **Undo (Music)** puts the tempo and every moved clip back together. A tempo that is not valid is refused and nothing moves.

## Not available yet
- A control to switch an existing clip between Musical and Absolute is not in the app yet. Until it ships, a clip keeps the mode it was created with.
- Locking picture moments (video clips) to musical positions is handled by the picture timing rules, not by this page.

## Shortcuts
None.

## Limits and troubleshooting
- Only clips in the music section follow tempo changes; picture clips do not move when you change the tempo.
- If a clip did not move after a tempo change, it is Absolute (for example a recording). This is by design.

## Interface levels
No controls yet, so there is no Primary vs Advanced placement to document.

## Evidence
`test/tempoAnchorRetime.test.ts` covers the behaviour (musical clips move, absolute clips stay, invalid tempo refused, one undo step). No screenshot: there is no anchor UI to capture.
