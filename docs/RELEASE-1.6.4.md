# Montage Maker 1.6.4

Release tag `v1.6.4`. A media-player release on top of 1.6.3 (queue, A-B repeat, frame stepping, audio and subtitle tracks, normalization, comparison view, send range to timeline, saved player window, play finished exports), built from `master` with `npm run dist:stable` (stable channel). It produces the installer `Montage-Maker-Setup-1.6.4.exe` (+ `.blockmap`), `latest.yml` (the update metadata the app's updater reads) and a `Montage Maker 1.6.4 win-x64.zip` (the same app unpacked, not part of updates).

Both are **unsigned**, so Windows SmartScreen warns on first launch ("More info" -> "Run anyway"). The download is protected by its SHA-256/SHA-512 checksum and the HTTPS release source until signing exists. The checksum shows the file was not damaged; it does not show who published it.

## Upgrading
- In the app: **About and updates -> Check for updates -> Download -> Restart & Install Now**. 1.6.3 offers 1.6.4 this way.
- Same app id and folders as 1.6.3. Your projects, autosaves, Libraries, profiles, credentials, settings, browser data and layouts are kept.
- Project files are unchanged by this release.

## What's new

All of this is in the one existing media player (docked and detached). Every earlier player control and key still works.

### Playback
- **Queue:** a queue panel (Q) with jump, drag or Alt+Up/Down reorder, remove and clear; "Play next" and "Add to player queue" in the Library and Project Media menus; repeat all (R), shuffle (Shift+S), auto-advance, and a slide time for pictures (Stay, 3, 5, 10 or 30 s).
- **A-B repeat:** key `A` (and an "A-B" button) loops the range between the existing Mark In and Mark Out; with only an In it repeats from there to the end. The range is drawn on the seek bar; Shift+X (or "Clear") clears the marks and turns repeat off. A-B takes precedence over Loop.
- **Frame stepping:** `,` and `.` step exactly one frame (pausing first), with a timecode / frame-number readout (click to switch) and visible previous/next frame buttons.
- **Audio and subtitle tracks:** a menu for alternate audio tracks (Shift+A) and for embedded text subtitles plus sibling `.srt` / `.vtt` files (T), with subtitle size S/M/L.
- **Normalization:** an optional "Norm" toggle (Shift+N) evens out loud and quiet files with a gain plus limiter, with the applied dB shown. Off by default; playback only, nothing is written to the file.
- **Comparison view:** side by side or wipe against a second item chosen from the queue, with a choice of which side's audio plays.

### Working with the timeline and files
- **Send range to timeline:** with a marked In/Out, "Send range to timeline" adds one trimmed clip (or a piece of a track to the music) as a single undo step. The player does not move the project playhead.
- **Play finished work:** "Play in player" in the finished export panel and "Play output" for finished jobs in the Jobs view (exports, splits, conversions, downloads).
- **Saved player window:** the detached player remembers its size, position, maximised or full-screen state per profile, falls back to the editor's display if a monitor is gone, and has "Reset player window" in the Actions menu.
- Esc now closes the queue panel first, then leaves compare, then closes the player.

## Known limitations
- Everything listed for 1.6.3 and earlier still applies (unsigned builds, AMD and Intel encoders not hardware-tested, local AI limits, multi-monitor behaviour untested, Windows only, protection limits in `docs/SECURITY.md`), except the items this release addresses.
- **Frame stepping on variable-frame-rate (VFR) clips is approximate**; the tooltip says so. When a clip's frame rate is unknown, 30 fps is assumed. In one in-app run the docked player did not report a frame rate for a clip, and the cause was not found. Pictures, GIFs and animated WebP cannot be stepped (the buttons are disabled with a reason). Stepping on audio files is disabled.
- **Subtitles:** only text subtitles (SRT/VTT and embedded text tracks). Bitmap subtitles (such as DVD or PGS) are not shown. Cues are drawn on a text track rather than loaded from a file. Alternate audio plays from an extracted copy in the proxy cache.
- **Protected media:** no audio/subtitle tracks and no normalization for protected items (they play unchanged). Protected items can be sent to the timeline only by reference while unlocked.
- **Normalization is an estimate:** it measures only the first 60 seconds of the first audio stream (even if another track is chosen), then applies a fixed gain with a limiter. It is not a broadcast-standard loudness match.
- **Comparison:** the second item comes from the queue only. Locking with a protected pair was not checked in the app.
- **Send range to timeline:** the clip is trimmed to whole frames at the project's frame rate, not the clip's own, so it can differ from the marks by up to a frame. A file not yet in the project or Library must be added first. A sound range is appended to the end of the music. The export of a sent clip was not compared against the range.
- **Saved window:** only the detached player's bounds are saved; the docked player's size is not. If the player window's saved scale factor differs from the display's, its size is rescaled.
- **Play finished work:** there is no separate Browser downloads list; finished downloads are played from Jobs. A deleted file shows the player's normal error panel.
- **Not checked in the real app** (covered by unit tests only): the A-B repeat with an audio file, holding `,` / `.` for smoothness, a real VFR clip, the detached player sending a range, a sound range, saved window behaviour with two profiles, "Play in player" / "Play output", playback during an export, A-B drift over many loops, fullscreen with A-B and compare, and protected items while locked.
- Full list: "Unresolved issues" in `docs/HANDOFF.md`.
