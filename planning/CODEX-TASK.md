## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (UX-player-studio-polish, Claude)
Done: checkpoints 1, 2, 3, 5; checkpoint 4 = MISSING (the player has no audio peaks)
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-player-studio-polish
Release: 1.6.8
Lane: A
Size: medium
Depends: none
Owns: Player studio UI (MediaPlayer.tsx, PlayerDock.tsx, player CSS), studio bar content for the Player page
Must-not-touch: playback engine, native/, project format

## Why
Manager review 03:46 PT of planning/reports/fidelity/player-mirage-2560x1440.png vs PlayerV3.png: transport is one row now, but: the studio bar shows the Video Quick toolbar (Save/Import/Text/Effects/Audio, Quick/Advanced, Export, Est. export) because Player is opened over Video; the counter is tiny (POSITION/DURATION ~9 px); info and playlist are two separate right columns; the header shows a raw hashed file name. Finish all in this session; no follow-up file; read big files with Grep + offset/limit.

## Checkpoints
1. Player has its own studio bar content: "â— Player studio â–¾" picker, title = the item's display name (project/export name or original file name, never a content hash) + Saved, right side: Compare A/B (only if compare exists â€” it does: "Compare" button), Share review link only if built (else MISSING). No Video edit actions on the Player page.
2. Bottom transport like PlayerV3: prev / play (pink) / next, the Mirage counter TIMECODE + DURATION in Share Tech Mono ~22 px pink/lavender, A-B loop pill, speed pill (1.0x), Subtitles pill, Frame step pill, volume slider on the right. In / Out / Norm / Fit / zoom / Compare / fullscreen / All / Queue toggles go into a compact "â‹¯" or icon group on the right â€” all still reachable (uiReachability).
3. Right column: ONE 320 px column = "Playlist N items Â· total" header with Shuffle / Repeat, rows with thumbnail, name, sub-line (type Â· resolution or format) and duration (derive from existing media metadata; if missing for an item show nothing, never fake). Info becomes a collapsible card at the bottom of that column.
4. Section / waveform scrub under the stage: show the audio waveform strip under the viewer if the player already has audio peaks (Music/Video have a peaks cache); chapter colours only if markers exist; else MISSING + task id.
5. Shots 1440x900 + 2560x1440, compose planning/reports/fidelity/player.png (app left, PlayerV3.png right), gate checklist (Player), typecheck, full npm test, build, git add -f planning files.
