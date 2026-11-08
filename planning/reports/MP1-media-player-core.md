Task: MP1-media-player-core · Result: partial

See planning/REPORT.md at the time of writing; summary:

- Commit 44418c5 "UI 1.6.2: MP1-media-player-core Unified source-media player (docked and detached), double-click in Library and Project Media".
- Built: shared/player.ts rules, MediaPlayer (video/audio/GIF/WebP/stills, full basic controls, keys via COMMANDS), PlayerDock (docked, closes on lock), detached `player` window role with minimal IPC (destroyed by closeViews on lock), Library and Project Media double-click plays (Reveal kept in the Library menu), `player.openFile` command (no project needed), fps in probe info.
- Checks: typecheck clean; focused tests pass; full suite had one stale assertion (monitors.test.ts), fixed and re-run; build ok; in-app mp1-run.mjs 13/13 pass.
- Not done / manual: A/B, playlist UI, track selection, saved window position, editing actions (MP-2/MP-3); audio, animated alpha WebP, GIF, protected-then-lock, missing file, playback during export, Library double-click, light theme, 1280x720/1920x1080/DPR 1.5 screenshots were not exercised.
