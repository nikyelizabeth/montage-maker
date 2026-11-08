Task: PLAN-1.6.4 · Result: done

## Changes
Planning files only (`planning/` is gitignored). 13 files in `planning/queue/`. No product code touched.

Audit of what 1.6.2 (MP1/MP2) already shipped, so tasks add only what is missing:
- Already there: unified player (docked/detached), queue basics (`queueFrom`, `playerQueueOf`, `parsePlayerQueue`, next/previous, item counter), speed, volume/mute, Loop, fullscreen, fit/fill/zoom/pan, info, step back/forward keys, Mark In/Out, and the MP2 actions.
- Missing (confirmed by MP1 report and code): A/B repeat, queue management UI, exact frame stepping, audio/subtitle track selection, normalization, comparison, send-range-to-Timeline, saved bounds (`playerWindow.ts` opens at a fixed 900x600), new sources, and the QA items.

| File | Covers |
|---|---|
| `3110-MP3a-playlist-queue.md` | Playlists / playback queue |
| `3120-MP3b-ab-repeat.md` | A/B repeat |
| `3130-MP3c-frame-step.md` | Frame-by-frame where supported |
| `3140-MP3d-subtitle-audio-tracks.md` | Subtitle and audio track selection |
| `3150-MP3e-audio-normalization.md` | Optional audio normalization |
| `3160-MP3f-comparison-view.md` | Side by side and wipe comparison |
| `3170-MP3g-send-range-to-timeline.md` | Send selected range to Timeline |
| `3175-MP3h-window-bounds-per-profile.md` | Saved size/position per profile, multi-monitor |
| `3180-MP3i-new-sources.md` | Completed exports, Jobs output, Browser downloads |
| `3190-MP3j-player-qa-tests.md` | QA items from the addendum |
| `3197-QA-1.6.4.md` | QA gate |
| `3198-prep-1.6.4.md` | Version + release notes |
| `3199-R-release-1.6.4.md` | Release (Kind: release, Version 1.6.4) |

## Commits
none

## Checks
Not applicable (planning only).

## Deviations / open questions
- 10 feature/QA tasks plus 3 gates: at the ~10 limit. 3140 and 3160 are riskiest; split if they return partial.
- 3198 models on the 1.6.3 prep commit `c985e09` / `T-prep-1.6.3.md`; gates modelled on `planning/roadmap/new-queue-copy-20261104`.
- Commit prefix `Player 1.6.4: <id>` (1.6.2 used `UI 1.6.2:`).
- Left as proposals: named saved playlists; normalization method during an export.

## In-app checks
none

## Manual checks needed
none
