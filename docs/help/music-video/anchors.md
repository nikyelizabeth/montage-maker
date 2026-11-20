# Anchors

Keep clips lined up with the musical grid, or pinned to exact time, when the tempo changes.

## What is available now
Every music clip has an anchor mode:
- **Musical**: the clip is pinned to a bar and beat. When you change the project tempo, the clip moves with the grid so it still starts on the same beat. Clips added from the library or the piano roll start out musical.
- **Absolute**: the clip is pinned to an exact time. A tempo change leaves it where it is. Recorded takes and processed (derived) audio start out absolute, so a performance never shifts under you.

Changing the tempo is one undo step: **Undo (Music)** puts the tempo and every moved clip back together. A tempo that is not valid is refused and nothing moves.

## Switch a clip's anchor
1. In the Music Studio, select one audio clip.
2. In the Inspector, open the **Clip** tab and choose **Anchor**: *Musical (follows tempo changes)* or *Absolute (stays at its time)*. You can also find **Clip anchor…** with Ctrl K; it takes you to the field.
3. Switching never moves the clip: its start time stays exactly where it is. Only later tempo changes behave differently. After switching to Musical, the clip's beat position is read from the tempo map as it is at the next tempo change.

Each switch is one undo step (**Change clip anchor**). A clip on a locked track cannot be switched; unlock the track first.

![Inspector Clip tab with Anchor set to Musical](images/anchors-clip.png)

## Try it (tutorial step)
1. Open or create a Music project with at least one library audio clip (Musical by default).
2. Select the clip → lower panel **Clip** → set **Anchor** to Absolute. Confirm Start (seconds) did not change.
3. Change the project tempo. The Absolute clip stays put; a Musical clip on the same track moves with the beat.
4. Switch the Absolute clip back to Musical (still no jump), change tempo again, and use **Undo (Music)** once to restore the previous tempo and clip positions together.

This is the music-side anchor step usable today. Syncing picture moments to musical positions (J1 stage 5) stays on its own journey when Music Video sync ships.

## Not available yet
- Locking picture moments (video clips) to musical positions is handled by the picture timing rules, not by this page.

## Shortcuts
None. Use Ctrl K → **Clip anchor…** to jump to the field.

## Limits and troubleshooting
- Only clips in the music section follow tempo changes; picture clips do not move when you change the tempo.
- If a clip did not move after a tempo change, it is Absolute (for example a recording). This is by design.

## Interface levels
The Anchor control sits in the Inspector Clip tab, with the other per-clip fields; it is shown at every interface level.

## Evidence
`test/tempoAnchorRetime.test.ts` covers the tempo behaviour (musical clips move, absolute clips stay, invalid tempo refused, one undo step). `test/musicClipAnchor.test.ts` covers the switch (both directions, start unchanged, tempo change after the switch, unknown clip, locked track, undo label). Harness `planning/app/checks/r14-anchor-ui.mjs` (`pass: true`): switch Musical↔Absolute with start unchanged, Ctrl K finds **Clip anchor…**, shots in all seven themes at 1366×768 plus Mirage / Light / High contrast at 960×540 (200%-equivalent).
