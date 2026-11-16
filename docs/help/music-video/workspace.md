# Music Video workspace

The Music Video studio (internal id `combined`) is the place to work with song and picture in one project. Tabs stay Video | Music | Music Video. One project can move between creative workspaces without losing work.

## Use it
1. Unlock a profile and open or create a project.
2. Use the left studio pill and choose **Music Video** (or the matching page in Command Search).
3. Switching studios or applying a workspace layout does not stop exports, recordings or plugin state.

## Music Video Production layout
When Music Studio is available, **View › Workspace presets** (and **Window › Manage presets…**) offer the built-in **Music Video Production** layout:

- Library, inspector and timeline stay open (library a little wider for media and song assets).
- The mixer is shown so you can balance song and picture without leaving the studio.
- On two monitors the picture **Preview** fills the other display; on one monitor that window is placed automatically and a short note explains it.
- Properties sections favour clips, lengths and sound first.

Save your own layout with **Window › Save workspace layout…**. Custom layouts are profile-owned (encrypted with your profile data). Rename or delete them from **Window › Manage presets…**. Built-in names stay reserved.

## Shortcuts
- Studio / page switching: Command Search (Ctrl+K) and the left studio pill.
- Workspace layouts: **View › Workspace presets**, **Window › Save workspace layout…**, **Window › Manage presets…**.
- Help: F1 or **? Help**.

## Music band under the timeline
When the project has music, Music Video shows the same arrangement tracks (waveforms, clips, section ruler) in a band under the picture timeline. It is not a second copy of the song. A project with no music shows the empty state with **Add audio**.

This band does **not** add separate energy-curve, cut-marker, or pulse overlay lanes. Beat / cut-to-beat and related R14 analysis tools stay on their own stub pages until those features ship ([Beat and tempo analysis](beat-tempo-analysis.md), [Cut to beat](cut-to-beat.md)).

## Limits and troubleshooting
- Other R14 tools (beat tools, lyrics, loop browser, stem exchange, and so on) ship on their own help pages as they land.
- Music features remain behind Music Studio availability; video-only projects do not start the audio service.
- To attach music to a video project or add picture to a song without losing work, use the lifecycle commands in [Music and video in one project](combined-actions.md).
- Independent per-timeline zoom, snap, selection and undo scopes are not part of this layout yet.

## Interface levels
Quick / Standard / Pro follow the shared mode rules; unfinished R14 tools stay dark or absent until built.

## Evidence
- Built-in preset and custom save/load: `test/workspacePreset.test.ts` (R14 Music Video Production).
- Studio naming and pill behaviour: earlier Music Video rename / nav work.
- Music band honesty (arrangement only; no energy/cuts/pulse teaser): REACH-29 — `test/reach29CombinedMusicLanesHonesty.test.ts`, harness `planning/app/checks/reach-29-combined-music-lanes.mjs`.
- Further R14 polish screenshots land with each feature.
