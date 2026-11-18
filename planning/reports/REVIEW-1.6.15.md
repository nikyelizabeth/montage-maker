# REVIEW-1.6.15: full code + security review

Agent: claude-opus
Result: done
Date: 2026-11-18

## Journey status
No journey regressions found in code review. The changes on the default-on path are:
- Transport follower (`TRANSPORT_FOLLOW` on): Music Video picture follows the audio service.
- Record video monitor: header REC badge; Music Video scrub never relocates a recording.
- Music-video assists: suggested cuts, hits, takes. These are user-initiated only.

Combined export mix (`COMBINED_EXPORT_MIX = false`) and cache/freeze status are dark. **No critical or high findings.**

## Scope and method
I diffed `92b109b21~1..HEAD` (96 source files) with `git diff`. This covers:
- R13-transport (contract + drift)
- R13-transport-follower
- R13-record-video-monitor
- R13-combined-mix
- R13-CM-wave1 (CM-1/2/7)
- R13-CM-wave2 (CM-3 multicam takes, CM-4 hits)
- R13-cache-freeze
- FIX-splitClip-alts-shared
- lane B merges since 1.6.14: combined-actions registry, send-to, MIDI feature tests, MAP
- the 1.6.14 review fixes that landed in this range: note repeat, Capture MIDI host, preset/template protection, sealed music analysis

Who reviewed what:
- **claude-opus, directly:** main/preload/IPC, render + combined mix, security.
- **Two Sonnet sub-reviews, read-only:**
  1. Music-video assists, freeze status, clip-alts fix.
  2. Transport follower and record monitor.

Every medium finding below was re-verified by me in the source (line refs are HEAD `c6aecded9`). Low findings marked (v) were verified by me. The others are reviewer findings with file:line evidence; I did not re-verify them. This was a review only: no product code was changed and no tests were run.

## Security / safety checks (pass)

| Area | Result |
|---|---|
| Preload/IPC surface | New channels: `audio:noteRepeat:set` and `midi:retro`. Both validate a strict input shape in main, are behind `musicStudio`, and are editor-window only. `midi:retro` takes ids only; routes, inputs and tempo stay in main. `flags:get` now exposes `testHooks`, which is read-only and adds no power. |
| Audio service start | `noteRepeatSet` only publishes when `svc.status === 'ready'`. `RetrospectiveMidiHost` is status-only. `monitorRecord` only listens. `combinedMusicDecision` is `off` without a music section. Video-only projects never start the service. |
| RT thread | Follower and record monitor are renderer-side listeners; nothing makes the audio thread wait on IPC or the renderer. |
| Protected media | Sealed music analysis records are MMENC2 with the area key. File names hash the item id. No read or write while locked, and the record is not reloaded if a lock happens mid-read. The combined mix uses sealed scratch both ways; a lossy-without-`sealedLossyOk` plain `audio.*` matches the existing `mix.ts` policy. Track presets and mix templates: main's own protection signal is OR'd with the renderer flag (REVIEW-1.6.13 M2). A damaged plaintext file is sealed aside (L4). |
| Lock / quit hygiene | The Capture MIDI history rings are cleared synchronously on lock, project change, logout and quit (`disposeRetroMidiNow` in all four paths). |
| Project format | Additive only (new optional fields: take alternates `kind`, freeze records, visual modulation). The clip-alts deep copy fix is correct (split halves independent). |
| Patent rule | No auto-applied edits. Suggested cuts need Accept or Tab. Hits need Apply. Takes need Sync / Build angles / angle key. |
| Licensing/brand | No "ProRes", no "incognito", and no "Combined" in the new UI strings. Two older help pages still say "Combined studio" (L13). |
| Automation exposure | New commands: `library.analyseMusic`, `music.lowLatencyRecord`, `music.captureMidi`, `music.clipAnchor`, `music.transpose`. All are `needs: unlocked` + studio gates, and the focus-only commands run nothing from search. |

## Findings

### Critical / high
None. No 3902z1a+ FIX files were written.

### Medium

**M1 – the follower re-seeks the stopped picture every 250 ms** (`src/renderer/src/preview/follower.ts:115-119`)
- **Cause:** the guard `stopSeq === l.rep.seq` is meant to act on a stop once. But the native service sends a 4 Hz heartbeat while stopped, and each one carries a new `seq` (`native/audio-service/src/Main.cpp:3600,3614`). So `followTransport.ts:136-141` calls `followPause()` + `followSeek()` four times a second.
- **Effect:** `engine.ts:528` seeks the clock, cancels queued images and redraws, and any preview move not linked to the music is undone within 250 ms.
- **Failure:** Music Video with the service running and the transport stopped. Any frame step or move of the picture that does not locate the music snaps back. The picture also re-decodes and redraws at 4 Hz while idle.
- **Fix:** act on a stop only on a playing→stopped transition, or key on `samplePosition` instead of `seq`.

**M2 – the REC badge and the locate block can stick after a service crash** (`src/renderer/src/store/monitorRecord.ts:67-87`)
- **Cause:** `recording` clears only on a `recStatus` event with `recording:false`. Main forwards only service events (`audioIpc.ts:280` ← `audioRecording.ts:158-162`) and sends no synthetic idle status when the service exits.
- **Failure:** the service crashes mid-take. The header shows REC forever, and `linkLocateAllowed()` stays false, so Music Video scrubs never move the music again until a new status arrives (only while a strip is armed on the restarted service) or the window reloads.
- **Fix:** main broadcasts an idle `audio:rec:status` when the service stops or exits, or the monitor clears on a transport report gap / service-down event.

**M3 – Apply on hits ignores lane locks** (`src/renderer/src/store/musicVideo/cmWave2.ts:161-182`)
- **Cause:** `applyHitEffects` splits and sets transitions on every non-mirror panel without checking `p.locked`. `anglePanel` in `cmWave2Takes.ts:188` does respect it.
- **Failure:** the user locks a B-roll lane and clicks Apply on 40 hits. The locked lane is split and gets Zoom/Flash transitions. It is undoable, but it breaks the lock contract (`model.ts` "a locked lane refuses inserts, trims, moves, deletes").
- **Fix:** skip `p.locked === true`, and count those hits as skipped.

**M4 – the music-video assists are not in the command registry** (CM-1/2/3/4/7 in `components/musicVideo/*`)
- **Cause:** there are no `combined.assist.*` / take / hit commands in `src/shared/commands.ts`. This goes against the UI/UX directive (Ctrl K + shortcuts through the shared registry). The builder reports deferred it (R13-CM-wave1 report l.63/72, wave2 l.47/90), but no queue file exists.
- **Fix:** add the commands. Toggles: energy, cuts, coverage, hits. Actions: next / accept / dismiss suggestion, Apply hits, Sync takes, Build angles, Switch angle 1-9. Update the command map, inventory and shortcut snapshot. Do not expose them to automation.

### Low

| # | File:line | Finding |
|---|---|---|
| L1 | `follower.ts:113,127-132` | During pre-roll with a positive `videoOffsetSamples`, `masterSample < offset` but `masterSec` is clamped to 0. Drift is then ≥ 80 ms, so the follower seeks to 0 every frame. It should hold at 0 without re-seeking. |
| L2 | `followTransport.ts` / `engine.ts` | While the user shuttles (J/L, 2x or reverse) in linked view during music playback, the drift path seeks almost every frame, so shuttle is unusable until the music stops. It should yield (or release) while a user speed ≠ 1 is active. |
| L3 | `follower.ts:94-103` | One stale gap (more than 250 ms) resets `masterWasPlaying`. A picture the user deliberately paused while the music plays is then restarted and seeked on the next fresh report. |
| L4 (v) | `cmWave2Takes.ts:201` | `stackTakes` removes every alternate whose `sourceId` is a take, including ones the user stacked by hand. It should also require `alt.kind === 'take'`. |
| L5 | `alternates.ts:80` via `cmWave2Takes.ts:318` | After switching angle, the displaced original shot is labelled `kind:'take'`. This is cosmetic. |
| L6 | `cmWave2Takes.ts:242` | `buildAngles` sets `p.clips = []` on an all-filler panel, so per-filler fields (titles, transitions) are lost. It is undoable. |
| L7 | `cmWave1.ts:246,261` | `suggestCuts` has no guard for `beatsPerBar <= 0`. The current caller clamps it, but the function should guard itself, as `detectHits` does. |
| L8 (v) | `MusicVideoAssists.tsx:102` | `peaksOf(...).then` has no `.catch`. A failed peaks fetch is an unhandled rejection, and the energy curve stays empty with no note. |
| L9 | `visualModulation.ts:196` | NaN is not filtered in `groupValue`, so a NaN result propagates. The feature is dark. Clamp with `Number.isFinite`. |
| L10 (v) | `freezeStatus.ts:175-183` | Insert-named sources (for example a convolution IR) are not in `usedSources`, so relinking or replacing the IR under the same id leaves the cache `fresh`. The feature is dark; fix before it is wired. |
| L11 | `freezeStatus.ts:206` | Stem scope sets `other = {}`, so section-level audible keys such as `spaces` do not invalidate stems. The feature is dark. |
| L12 | `cmWave2.ts:166-168,182` | Apply hits replaces an existing user transition on a cut within half a frame, and the "N hits" note does not say so. It is user-initiated and undoable. The note should report the replaced transitions. |
| L13 (v) | `docs/help/music/burn-audio-cd.md:3`, `cd-master.md:3` | Both say "Combined studio". The owner's name is "Music Video". |

## Follow-ups written
- `planning/queue-hold/3902z1m-FIX-REVIEW-1.6.15-ml.md`: M1-M4 + L1-L13, for the manager to move. It is UI-touching (M4), so per the UIREVIEW rule the manager should queue `3902z1m1-UIREVIEW-FIX-REVIEW-1.6.15-ml` after it if the Ctrl K entries change visible UI.

## Deviations
- The task file had no `## STATE` block; I added one.
- `git status` on entry was not clean: `planning/CODEX-TASK.md` (this task, promoted by the runner, committed here) and many modified `planning/app/shots/fx-editors-cp3-*.png` files from an earlier session. I left the PNGs out of this commit.
