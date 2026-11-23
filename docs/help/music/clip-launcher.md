# Session clip launcher

Arrange existing track clips into **scenes** in Music Studio’s lower-panel **Session** tab. Each cell picks one clip already on that track and an optional **After** action (Stop, Next scene, or Repeat). **Launch timing** chooses when a launch would land on the project tempo (Immediately, Next bar, Next beat, 1/8, 1/16). Every edit is one Undo step (“Change clip launcher”). Music Studio is still labelled in development.

## Use it

1. Put audio or MIDI clips on one or more tracks in Arrangement.
2. Open Music Studio → lower panel **Session**.
3. Use **Launch timing** for the grid’s quantize. Choose **Add scene** for another row; rename a scene in **Scene name** (up to 64 characters).
4. In each cell, pick a clip or leave Empty. When a clip is set, choose **After**.
5. Save the project as usual. The grid is kept with the music section.

Protected projects keep clip references as ids only; encrypted media stays encrypted.

## Shortcuts

No dedicated Session shortcut yet. Use the lower-panel **Session** tab. Live launch hotkeys wait until launching during playback ships.

## Limits and troubleshooting

- **Launching during playback is not available yet.** The panel says so; there is no Launch or Record button that does nothing.
- Writing scenes into the arrangement and export-through-graph for session playback are not in this build.
- Empty tracks do not appear in the grid — put clips on a track first.
- At most 64 scenes; scene names at most 64 characters.
- Unreadable launcher data is kept as saved; you can **Remove clip launcher** if needed.

## Interface levels

Session is always the same grid in Music Studio (development). Quick / Standard / Pro do not hide scenes or follow actions.

## Evidence

Harness paused (2026-11-23): unit/UI tests cover empty, fill slot, follow, quantize, rename, add/remove scene. No Session app screenshots until the harness returns.
