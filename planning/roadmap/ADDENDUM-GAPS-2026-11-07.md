# Gap fill (owner-approved 2026-11-07 19:37 PT: "yes")
Source: manager gap analysis of roadmap + queue + concept boards (19:34 PT). Boards: planning/designs/concept/*V1.png listed below (see INDEX.md).

## A. Screens that had no mockup (boards added)
| Screen | Board | Built in |
|---|---|---|
| Library / media browser | LibraryV1.png | 1.6.10 (3554m) |
| Settings + audio/MIDI/DMX/camera setup | SettingsV1.png | 1.6.10 (3554l) |
| Export + render queue (Video/Music/Combined) | ExportV1.png | 1.6.10 (3554m) |
| Full Mix view (Music) | MixerV1.png | 1.6.10 (3554n) |
| Plug-in manager | PluginsV1.png | 1.6.10 (3554n) |
| Notification centre + Help panel | NotifyHelpV1.png | 1.6.10 (3554c / 3554d, existing tasks) |
| Phone companion / remote | CompanionV1.png | 1.7.x (plan) |

## B. Features thin or missing in the plan
| Feature | Release |
|---|---|
| MIDI file import/export (.mid, type 0/1, tempo map, markers) | already planned: 1.6.9 task 3451 DAW-D15 |
| Stem export (per track / per bus / per section, WAV/FLAC, aligned starts) | already planned: 1.6.9 task 3453 DAW-D17 |
| Track freeze / unfreeze (render in place, plug-ins unloaded, CPU saved) | already planned: 1.6.9 task 3452 DAW-D16 |
| Hardware setup wizard (audio interface, MIDI controllers, DMX interface, cameras) with test steps | 1.6.10 (3554l) |
| Automatic beat + tempo detection on import (beat grid for non-musicians) | 1.6.12 |
| Direct publish to platforms (YouTube, TikTok, SoundCloud; Spotify via distributor only) with OAuth tokens in the encrypted store, never stored in logs | 1.6.12 (plan; network + security review) |
| Client review links with time-stamped comments that sync back into the project | 1.6.12 (plan) |
| Show templates per mode (Concert, Theatre, DJ stream...) | 1.7.0 |
| One undo history across studios (operation log, per-studio filters) | 1.6.13 data engine (spec in 3554j) |
| Rehearse / Perform lock for live modes (no accidental edits during a show) | 1.7.0 (spec in 3554j) |
| On-device content search ("beach at sunset", "takes where I sing the chorus") with a licence-compatible local model | 1.6.14+ (EXPERIMENT first) |
| Background / network rendering on another of the user's PCs (encrypted, same permissions as CLI PL-1) | 1.6.16+ (EXPERIMENT) |
| Duplicate finder + storage clean-up (never deletes without confirmation; never touches originals silently) | 1.6.12 |
| Font manager (missing fonts in a project, install, substitute, licence note) | 1.6.12 |
| Backup + sync across the user's own computers (encrypted, conflict rules from data engine) | 1.6.13+ |
| Phone companion app / remote (transport, GO, camera switch, lighting faders, DJ cues) over local network, paired + encrypted | 1.7.x (own plan, security review) |


## Round 2 of the gap screens (owner 2026-11-07 19:44 PT: "improve all visually and feature wise"); boards *V2.png / HomeV7.png
| Screen | Added | Release |
|---|---|---|
| Media tools | smart split suggestions (scene change, silence, chapters, music start); captions .srt from speech; YouTube chapters file; keep metadata; per-part size/time/disk check | 1.6.10 (3554i) except speech captions (with transcription work) |
| Modes | make your own mode (pick studios + master clock); mode switcher in the top bar; Perform lock badge | 1.7.0 |
| Home | mode badge on each recent project; storage card with safe clean-up (sizes, confirm, never originals) | 1.6.10 (3554h) |
| Library | content search box (on-device experiment); duplicates panel; hover-scrub on thumbnails; "where" map from location metadata | search 1.6.14 exp; duplicates 1.6.12; hover-scrub 1.6.10 (3554e); map 1.6.12 |
| Settings | latency test (round trip) with buffer advice; device profiles that switch when the device is plugged in; wizard check list | 1.6.10 (3554l) |
| Export | export several shapes at once with smart reframe (16:9, 9:16, 1:1, Canvas, master); publish after export (connect accounts); when-finished actions (notify PC/phone, open folder, shut down) | batch + when-finished 1.6.10 (3554m); reframe 1.6.12; publish 1.6.12 |
| Mix view | per-channel gain reduction, stereo width and phase meters; reference match readout | 1.6.10 (3554n) meters; reference match with mastering 1.6.12 |
| Plug-in manager | insert-chain presets; "where it is used" across projects; CPU per instance | 1.6.10 (3554n) |
| Help | "Show me" guided highlight that walks through a task step by step | 1.6.10 (3554c) |
| Phone companion | DJ cues screen (decks, hot cues, next-up suggestion) | 1.7.x |

Correction 19:52 PT: 3554k was a duplicate of 3451/3452/3453 (1.6.9) and is moved to planning/queue-superseded/.
