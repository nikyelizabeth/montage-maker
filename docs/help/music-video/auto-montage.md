# Auto Montage

**Auto Montage** builds a short cut list from your Library’s video and pictures, then adds those cuts to the Music Video timeline as ordinary clips. Nothing lands on the timeline until you press **Add to timeline**, and that whole apply is one Undo step (Ctrl+Z).

**Where:** Music Video studio → **Ctrl K** → **Auto Montage…** (also listed under Tools). The command is held from automation; use Command Search or Tools.

No screenshot yet: the in-app harness is paused for this build.

## Use it

1. Open a Music Video project that has video or pictures in the Library (and a song on the music lanes if you want cuts on the beat).
2. Press **Ctrl K**, type *Auto Montage*, press Enter.
3. Choose a **Length**: **15 seconds**, **30 seconds**, **1 minute**, **2 minutes**, or **Length of the song** (only when a song is present).
4. Press **Make montage**. The dialog shows how many Library clips it can use (protected items are never used) and whether cuts land on song beats or are spaced evenly.
5. Review the planned cuts. Each row shows the time, clip name and a short reason. Use **Keep** / **Leave out** per clip, or **Shuffle** for a new plan with a new seed.
6. Press **Add to timeline**. The cuts become normal scenes and clips you can edit. **Ctrl+Z** undoes the whole add as one step.

## Shortcuts

| Action | How |
|---|---|
| Open Auto Montage… | Ctrl K → *Auto Montage* (`combined.autoMontage`) |
| Undo the add | Ctrl+Z (one step for the whole apply) |

There is no default single-key shortcut; assign one in shortcut settings if you want.

## Limits and troubleshooting

- **Protected / encrypted Library items** are never used. If the Library only has those, the dialog says so and will not plan.
- **Empty Library** (no video/pictures): the dialog says there is no footage.
- The plan is **session-only** until you add it: Keep / Leave out / Shuffle are not saved in the project.
- Source in-points from the plan are advisory in this build; clips start as ordinary adds.
- Auto Montage does not replace a finished Music Video sync journey (J1 stage 5). It is a planning helper on top of the Music Video studio that already exists.
- Music Studio features stay behind the development `musicStudio` flag when that flag is off.

## Related

- [Song energy, suggested cuts, coverage, hits and takes](music-video-assists.md)
- [Music and video in one project](combined-actions.md)
- [Detect tempo, key and chords](../music/detect-tempo-key-chords.md) (Library analysis that feeds beats)

## Evidence

Release 1.8.5 / AU-montage-UI. Unit and UI/automation tests pass; **harness paused** — no app screenshot copied with `help:shot` yet.
