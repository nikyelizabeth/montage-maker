## STATE (updated 2026-11-21 by Claude)
Last commit: (cp1 commit, see git log) BC-stream-core-b cp1 RTMPS TLS loopback
Done: cp1 (cd05d67e6), cp2 (silent AAC via anullsrc in buildSinkArgs; loopback listener reports Audio: aac; 14/14 tests; live mic feed deferred, none exists in sink)
Next action: cp3 backup server box + Reconnect text in BroadcastPanel, unit test of failover after 3 failures through LiveNetworkSink with fake publisher, harness shot
Failing: none
Files in progress (uncommitted): none (unrelated dirty planning/app files pre-existed; do not commit)

# Task

Status: ready
Id: BC-stream-core-b
Release: 1.7.1
Lane: A
Model: sonnet
Agents: claude
Size: medium
Owner-present: yes (only for the optional real-service run)
Overlap-ok: yes
Depends: BC-stream-core
Owns: src/main/rtmpPublisher.ts; src/main/liveNetworkSink.ts; src/shared/live/broadcastProfile.ts; src/renderer/src/components/live/BroadcastPanel.tsx; docs/help/live/go-live.md; test/live-broadcast*.test.ts; planning/app/checks/live-go-live-ui.mjs
Must-not-touch: stable checkout/data; runner/release scripts; queues other than this file; OBS/libobs; purchases; paid services; docs/automation/exposed-commands.json; OWNER-PRESENT; QUIET; default public endpoints
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/live-broadcast.test.ts test/live-broadcast-ipc.test.ts; full npm test + build before the last commit
Patent: Aâ€“E user-initiated only

# Goal
Close the gaps BC-stream-core left (see planning/reports/BC-stream-core.md "Not done").

# Manager decisions (already made)
- The stream key is spoken only by main's own RTMP publisher (`rtmpPublisher.ts`); ffmpeg 9.0.2 has no way to take it outside argv (`-/rtmp_playpath` is not an option). Keep that design.
- RTMPS uses Node `tls` (no new dependency). Real-service evidence only with OWNER-PRESENT dated today; CI uses a local loopback only.

# Checkpoints
1. RTMPS against a LOCAL TLS loopback: run a throwaway TLS RTMP echo/accept server in the test (self-signed cert generated in the test, `rejectUnauthorized` stays true by default; the test passes the cert as `ca`). Add an optional `ca` to `OpenRtmpOptions` for that test only. Done when a test connects over TLS through `openRtmp` and the handshake + connect + publish exchange succeeds, and a bad certificate is refused.
2. Audio: add an AAC track (silence or the live mic feed when present) to `buildSinkArgs` and forward audio tags (type 8); keep the sequence header ordering. Done when the loopback listener reports an audio stream and the unit test for args passes.
3. Backup server field + Reconnect text in `BroadcastPanel` (uses existing `backupUrl`/`ingestForAttempt`), shown only as a second Server address box. Done when a harness shot shows it and a unit test proves the switch to the backup after 3 failures end to end through `LiveNetworkSink` with a fake publisher.
4. Record-while-streaming evidence: harness check starts Record program, then Go Live, then Stop broadcast, and asserts the recording indicator is still on and the recording stops cleanly. Done when the check passes with quoted output.
5. Final full npm test + build; report; HANDOFF/CHECKLIST note if a stage item changes.
