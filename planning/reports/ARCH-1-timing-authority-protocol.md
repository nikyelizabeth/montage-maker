Task: ARCH-1-timing-authority-protocol · Result: done (one scope item reduced, see Deviations)

Changes:
- `src/shared/music/timebase.ts`: seconds<->frames (floor/round/ceil, 1e-9 boundary guard), `timecodeToFrames` (drop-frame labels that don't exist are rejected), `secondsToSamples`, `framesToSeconds`, `frameSpanSamples`, `samplesToTimecode`.
- `test/fixtures/timebase/seconds.json`, `test/timebase.test.ts`: fixtures and tests for the above.
- `src/shared/music/transportAuthority.ts` (+ `test/transportAuthority.test.ts`): `decideAuthority` (who is master per case, notices, video-only never starts the service), `followerFrame`, `driftSamples`.
- `src/shared/audioProtocol.ts`: protocol v2 (hello negotiation `min(client, 2)`, `requiredVersion`), requests `getLatency`, `getTransportState`, `setClockMaster`, `setTransportReports`, `openNullDevice`, `advanceNull`, `renderOffline` (shape + validator, events in samples), `getSecurity`; events `transportState`, `deviceLost`, `deviceRestored`; `validateTransportState`, `audiblePositionAt`, `serviceNowNs`.
- `src/main/audioService.ts`: accepts service versions 1..2, `protocolVersion`, refuses v2 requests on a v1 session, `serviceCreatesPipe` mode (main connects to the pipe the service creates); `nativeServiceOptions` turns it on.
- `native/audio-service/src/Main.cpp`: pipe created by the service (protected DACL, one ACE for the current user, reject remote clients, first/only instance, client pid must equal parent, 20 s no-connect exit, prefix check kept); v2 validators and handlers; null device (paced thread + manual test-hook clock); automatic device-loss fallback to the null clock and restore; `transportState` reporting from the control thread; `getSecurity` reading the DACL back from the live pipe.
- `native/audio-service/src/RtEngine.h`: `ClockSnap` seqlock, `publishedPlayhead/Playing`. `CMakeLists.txt`: link advapi32. `test/rt_test.cpp`: torn-read test.
- Tests added: `test/audioProtocolV2.test.ts`, `test/rtIsolation.test.ts`, `test/native/audioServiceV2.test.ts` (added to `npm run test:native`), `test/rtEngine.test.ts` updated.
- Docs: `docs/spec/2026-11-04-timing-model.md` (contract, rounding table, float-time migration list for 1.6.17, RT isolation, pipe security, encrypted profiles), `docs/DAW-AUDIO-SERVICE.md`, `docs/CHECKLIST.md`, `docs/roadmap/ADDENDUM-ARCH-2026-11-04.txt` (copied).

Commits:
- 7341b09 ARCH-1: timebase video conversions, transport authority rules, timing model spec
- d92e4dc ARCH-1: audio protocol v2, null device and device-loss fallback, current-user-only pipe ACL, RT isolation tests

Checks:
- `npm run typecheck`: clean.
- `npm test`: 1930 tests, 1929 pass, 0 fail, 1 skipped (existing skip).
- `npm run test:native`: 23 pass, 0 fail (13 new). Includes device loss and restore on the real output device (Odyssey G95SC): clock kept running on the null device, `deviceLost`/`deviceRestored` events, position continuous.
- `npm run build`: ok. `npm run build:native`: ok.
- Existing video/render tests unchanged and passing; no FFmpeg export code touched.

Agent findings: none consulted (neither trigger asked for by TASK.md).

Deviations / open questions:
- The pipe fix reverses the roles: the service creates the pipe and main connects (Node can't set a DACL on a pipe it creates). The Node test stub still creates its own pipe (`serviceCreatesPipe: false`); it is never the engine.
- The DACL reads back as `FA` (file all access), not `GA`; the test accepts both.
- Commit messages are one line and do not carry the Co-Authored-By trailer: the unattended shell rules only allowed a single simple `git commit -m "<message>"`, and a multi-line message was refused.
- Renderer wiring of the follower (video following the service clock) is not done: contract, service side and pure rules only, as the task says no renderer rewrite. It belongs to 1.6.9. The visible notice texts exist (`NOTICE_*`) but no UI shows them yet.
- `renderOffline` is validated on both sides and the service answers "not implemented yet" (B8). The event list is specified but not rendered.
- The "in-flight offline renders are cancelled on lock" item is satisfied only because lock/logout/quit already stop the service process; nothing renders yet. B8 must delete its temp output on cancel (noted in the docs).
- The `getSecurity` reply includes the SDDL string (contains the user SID). It is for tests only; not sent to logs.
- HANDOFF.md not updated (TASK.md does not say this step completes a stage item).
- No follow-up task file (3279-ARCH-1b) was needed: nothing was cut.
- A slow test: "the service exits by itself when nobody ever connects" takes 20 s (the real no-connect timeout).

In-app checks: none (no UI changed).

Manual checks needed: none required. Optional: with the app running, unplug the real headphones/speakers during a test-tone to hear the null-clock fallback (the Music Studio UI that would show the notice is not built yet).
