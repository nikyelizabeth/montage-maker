# Montage Maker 1.6.3

Release tag `v1.6.3`. An editing feature release on top of 1.6.2 (keyframes, Ken Burns, clip speed, markers, essential trim tools, Preview quality, Paste Attributes, project notes), built from `master` with `npm run dist:stable` (stable channel). It produces the installer `Montage-Maker-Setup-1.6.3.exe` (+ `.blockmap`), `latest.yml` (the update metadata the app's updater reads) and a `Montage Maker 1.6.3 win-x64.zip` (the same app unpacked, not part of updates).

Both are **unsigned**, so Windows SmartScreen warns on first launch ("More info" -> "Run anyway"). The download is protected by its SHA-256/SHA-512 checksum and the HTTPS release source until signing exists. The checksum shows the file was not damaged; it does not show who published it.

## Upgrading
- In the app: **About and updates -> Check for updates -> Download -> Restart & Install Now**. 1.6.2 offers 1.6.3 this way.
- Same app id and folders as 1.6.2. Your projects, autosaves, Libraries, profiles, credentials, settings, browser data and layouts are kept.
- Old projects open and behave the same (new fields such as keyframes, markers and notes load empty). Open a copy if you want to open a project in an older build.

## What's new

### Keyframes
- Per-property keyframes with linear, ease, hold and bezier easing on clips, panels, overlays, texts and music. Trim and split keep them. Each batch is one undo step.
- **Volume keyframes** (clips with sound, music pieces) play the same in the Preview and the export through one shared curve.
- Inspector keyframe diamonds next to Volume (add/remove at the playhead, previous/next, easing popover with presets and a bezier curve editor), a keyframe lane under the Timeline (drag with snapping, box-select, right-click easing/delete), an Auto-key setting and the K key.
- **Ken Burns pan and zoom** for photos (optionally videos): Inspector "Pan and zoom" applies Auto (stable random zoom in / zoom out / pan per photo, amount 0-30 percent, "Randomise again"), Zoom in, Zoom out or Pan to the selection, panel, scene or whole montage. It is written as eased crop keyframes, so it plays the same in the Preview and the export.

### Clip speed
- Speed 0.25x-4x (presets and custom), reverse and freeze frame for video clips, with a speed badge on the timeline. Same frames in the Preview and the export.
- Sound follows the speed with its pitch kept; reversed clips and freeze frames are silent; a clip's sound can be muted.

### Editing tools
- **Markers:** M adds a marker (name, colour, note, optional range), flags on the ruler, a Markers list (jump, rename, recolour, remove, export CSV or text), Alt+Shift+Left/Right to jump, drag with snapping. Markers are written as chapters in single-file MP4/MKV exports.
- **Essential trim:** Shift+Delete / "Ripple delete" removes selected clips and closes the gap; Left/Right nudge a clip's end by a frame (Shift: 10 frames, Ctrl: the start edge); "Set length..." takes seconds, frames (75f) or m:ss.
- **Blade:** Ctrl+K splits selected clips at the playhead, Ctrl+Shift+K splits every clip under it in all panels, C (or "Blade") is a blade tool. Trim menu items select all clips to the right/left of the playhead or of the selected clip's row.
- **Paste Attributes:** Copy Attributes (Ctrl+Alt+C) and Paste Attributes... (Ctrl+Alt+V) copy transform, opacity, filters and effects, audio, speed and keyframes to other clips; clips that can't take an attribute are listed as skipped; one undo step.
- **Project notes:** a Notes section in the Inspector (up to 200,000 characters) saved inside the project, encrypted with a protected project. Never exported into the video.

### Preview
- **Quality switch** Full / Half / Quarter / Auto next to the transport (also in monitor windows), remembered per window and profile, and a "Proxy" badge when clips play from their 540p proxy copies. Display only: the export always uses the originals at full quality.

### Assistant
- New operations: `keyframe.*`, `kenburns.*`, `clip.set` speed/reverse/mute, `clip.freeze`, `clip.rippleRemove`, `marker.*`, `attributes.paste`, `project.notes.set`.

### Performance
- Clip lookup across many scenes is indexed, so batch edits of many clips are faster. Measured on a 100-scene x 12-panel project: playback smooth at Full and Auto (0 dropped frames over 10 s), undo/redo about 100 ms.

## Known limitations
- Everything listed for 1.6.2 and earlier still applies (unsigned builds, AMD and Intel encoders not hardware-tested, local AI limits, multi-monitor behaviour untested, Windows only, protection limits in `docs/SECURITY.md`), except the items this release addresses.
- **Keyframes are only drawn for volume.** Keyframed position, scale, rotation, opacity, crop and effect strength are not yet drawn in the Preview or export through the Inspector, so only Volume has an Inspector diamond (music has the lane and K key but no diamond). Background-layer keyframes are not supported yet. Ken Burns is the exception: it uses crop keyframes that do render.
- **Ken Burns** has no start/end handles in the Preview; adjust its crop keyframes in the lane. A Preview-vs-export frame comparison was not run for it.
- **Speed ramps (keyframed speed) are not done.** A reversed clip can use at most 20 s of video. The Preview plays sped-up or reversed clips by seeking each frame and may be less smooth than normal playback.
- **Performance targets not fully met** on a 100-scene x 12-panel project: scrub-to-frame p95 (about 160 ms) and a single-step edit on all 1,200 clips (about 72 ms) are above target, because the 12 video decoders must land on the frame. Typical projects are far smaller.
- **Trim tools:** roll, slip, slide and the B/N/Y/U tool modes are not in this release. A scene whose clips are all removed keeps its length. The all-panels blade does not cut the music track. There is no right-click shortcut for the select-to-the-right/left items.
- **Markers:** equal-part exports have no chapters.
- **Paste Attributes:** Copy works on one selected clip (panels and texts only through the assistant operation); no live preview while the dialog is open.
- **Preview quality:** Auto only steps down (choose Full again or restart playback to go back up); the Proxy badge says some clip uses a proxy, not which.
- **Assistant:** it can set markers and project notes but cannot read them back.
- **In-app checks** were not run or not completed for several of these features (ripple/nudge, blade and select, Paste Attributes, notes, keyframe UI, Ken Burns); they are covered by unit and parity tests.
- Full list: "Unresolved issues" in `docs/HANDOFF.md`.
