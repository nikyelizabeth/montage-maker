# Task

## STATE (updated 2026-11-21 by claude)
Last commit: c2f8e762a 1.7.1 broadcast: BC-stream-core-b cp3-5 (cd05d67e6 cp1, 8499b96ff cp2)
Done: cp1 RTMPS TLS loopback, cp2 AAC audio, cp3 backup field, cp4 record+stream harness 23/23; cp5 stream resolution documented/deferred in report
Next action: none (re-verified on HEAD: live-broadcast, -tls, -ipc tests 18/18 pass)
Failing: none
Files in progress (uncommitted): none of mine

Status: done
Output: cd05d67e6, 8499b96ff, c2f8e762a
Overlap-ok: yes
Id: BC-stream-core-b
Release: 1.7.1
Lane: A
Model: opus
Agents: claude-opus,claude
Size: medium
Depends: BC-stream-core
Owns: src/main/rtmpPublisher.ts, src/main/liveNetworkSink.ts, src/shared/live/broadcastProfile.ts, src/renderer/src/components/live/BroadcastPanel.tsx, test/live-broadcast*.test.ts, docs/help/live/*
Must-not-touch: docs/automation/exposed-commands.json, package.json (no new deps), CaptureController internals, installer files

# Goal
Finish the named gaps from planning/reports/BC-stream-core.md "Not done":
1. RTMPS: add a local TLS loopback test (self-signed cert generated in-test) proving the handshake + publish; until then do not claim RTMPS works.
2. Audio track in the stream (AAC via the existing encoder path) with loopback test.
3. Backup server UI field (optional, user-typed, same validation).
4. Harness run: Record + Go Live + Stop broadcast leaves recording running; quote output.
5. Stream resolution from the real program compose (not the 320x180 preview) within the large-frame budget; if too big for this cut, document and defer.
Rules: network only after userInitiated Go Live to a user-typed rtmp/rtmps URL; stream keys sealed via platform.sealText only, never in argv/logs/project/diagnostics; decoy cannot reach any live:go-live*/broadcast-key* channel (add/verify a test); privacy curtain enforced in main; null/loopback servers only â€” real services only with planning/OWNER-PRESENT dated today (agents never create it).

# Done when
- Loopback RTMP + RTMPS + audio tests pass with quoted output; decoy test passes (cap unchanged); typecheck clean; full npm test once at end 0 fail; help updated; report planning/reports/BC-stream-core-b.md.
