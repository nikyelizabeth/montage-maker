# R13-record-video-monitor — video monitor while recording; workspace lifecycle never stops record

Agent: claude-opus
Result: done
Release: 1.6.15 (lane A, develop)

## What and why
The recorder panel (`RecordInputs`) lives in the Music Studio mixer and unmounts on a workspace switch. The take itself runs in main + the audio service and already survived a switch, but nothing outside Music Studio showed it, and in the Music Video studio a scrub of the linked playhead sent a `locate` to the transport **during a take** (main and the native service do not refuse it), which would move the take's audio away from where it is placed.

- `src/renderer/src/store/monitorRecord.ts` (new): window-level recording state, started once per editor window in `App.tsx` next to `startMonitorFeed`. Listens only to `audio:rec:status` / transport reports (never sends a request, so it never creates the audio session; video-only stays service-free). Exposes `useRecordMonitor`, `linkLocateAllowed`, pure `recordElapsedSeconds` / `recordIndicatorText` / `recordMonitorFrom`.
- `src/renderer/src/components/music/MonitorRecordIndicator.tsx` (new): header badge `● REC m:ss` (shared `Badge`, tone error, text + dot, title names armed inputs and where to stop). Mounted in `Header.tsx` before Ctrl K. Read-only.
- `src/renderer/src/store/combinedPlayheadLink.ts`: `videoSeekedLinked` returns early while a take records; the picture still scrubs and the transport follower (unchanged) returns it to the take position.
- Help: `docs/help/music/recording.md` "Watch the picture while you record" + harness screenshot; COVERAGE row; offline help regenerated.

Wiring outside the literal `Owns:` globs (decision, safest in-scope): one import + call each in `App.tsx` and `Header.tsx`, and the 2-line guard in `combinedPlayheadLink.ts`. The task's goal (lifecycle hooks, monitor during record) cannot be wired otherwise; no behaviour other than the guard changes.

## Commits
- 3910546a2 cp1+cp2 code (store, indicator, link guard, unit tests)
- (final commit) harness check + shots, help page, COVERAGE, offline help, report

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/recordVideoMonitor.test.ts test/combinedPlayheadLink.test.ts test/previewFollowTransport.test.ts` -> tests 10, pass 10, fail 0.
- `npm run typecheck` -> clean (tsc --noEmit, no output), after cp1 and at the end.
- Full `npm test` once before the last commit -> tests 5895, pass 5885, fail 0, skipped 10.
- `npm run build` -> ok (rebuilt after offline help regeneration).

## Harness `planning/app/checks/r13-record-video-monitor.mjs` (isolated data, realtime null device, 1366x768) — 10/10 ALL PASS
```
PASS audio service on the realtime null device {"ok":true}
PASS a master-mix strip configured and armed {"ok":true}
PASS Record button ready in the Music Studio mixer ""
PASS Record: header badge appears (none before) {"noBadgeBefore":null,"b1":"● REC 0:00"}
PASS Music Video studio open with the preview during the take ""
PASS switch to Music Video: the take keeps recording and the badge stays {"s2":{"recording":true,"frames":159840},"b2":"● REC 0:03"}
PASS Music Video during the take: the picture plays and follows (within 50 ms after 1 s), frames keep coming (max gap <= 100 ms) {"frames":360,"maxGapMs":8.6,"playing":true,"maxDiffMs":40.06,"picFrom":3.363,"picTo":6.367}
PASS switch to Video Studio: still recording, recorded frames grow, badge stays {"f0":420960,"s3":{"recording":true,"frames":470880},"b3":"● REC 0:09"}
PASS back in Music Studio the recorder shows Stop recording (the panel picked the running take up again) ""
PASS Stop recording: the take is added as clips (no loss across the switches) and the badge goes away {"note":"Added 1 recorded clip.","b4":true}
```
Non-blocking: 360 frames in 3 s, largest frame gap 8.6 ms while recording. maxDiffMs 40 ms uses raw report arrival (up to ~50 ms IPC jitter, see R13-transport-follower); the follower's own drift fixtures are unchanged. The realtime null clock has no recordable input channels, so the take records the master mix (Print the mix strip); physical input untested.

Failure drills (from the run): switch Music -> Music Video -> Video during a take: recording stays true and recorded frames keep growing; the remounted recorder shows Stop; Stop adds the take ("Added 1 recorded clip."). Scrub during a take: unit test proves no locate reaches the engine and the music playhead stays; after Stop the link is two-way again.

Shots: planning/app/shots/r13-recvideo-{combined,video,stopped}-mirage-1366x768.png, r13-record-video-monitor.json; help copy docs/help/music/images/record-video-monitor.png.

## UI self-review
| Area | Expected | Seen | Diff |
|---|---|---|---|
| Header badge | compact, shared component, not colour-only | `● REC 0:07` pill (shared Badge, error tone) left of Ctrl K, Mirage theme | none |
| Visible from every studio | Video, Music, Music Video | present in Music Video and Video shots; gone after Stop | none |
| Music Video monitor | picture follows the take | preview playing, playhead moving (picFrom 3.36 -> 6.37 s) | none |
Only Mirage at 1366x768 was shot; other themes use the same Badge tokens (no new CSS).

## Follow-ups / notes
- Main/native do not refuse a transport `locate` during a take (any caller, e.g. Music transport ruler click). The renderer guard covers the Music Video link only. Recommend a main-side guard in `audio:transport` (refuse or defer locate while `rec.takeRunning`) as a separate recording-safety task (lane A; touches src/main/audioPlaybackIpc.ts). Not created as a queue file here (Must-not-touch planning/queue); manager to place.
- Real-interface lip-sync while recording untested (no hardware run).
- docs/MAP.md: `docs:map:check` reports stale (this task adds 2 renderer files + 1 test). Not committed: the worktree also holds unrelated untracked scratch tests (test/j2kProbe.scratch.test.ts, test/tmpMeasureFrameDrift.test.ts, not mine) and missing test/foundations + test/web files, which a regeneration here would bake into the map. Runner/manager: regenerate after cleaning those.
- Manager: delete test/j2kProbe.scratch.test.ts and test/tmpMeasureFrameDrift.test.ts if nobody owns them (untracked, not from this task).
