# BC-stream-core-b report
Agent: Claude
Result: done

Journeys: no journey stage regressed; Live Go Live only (dark behind `liveStudio`).

## What / why
Closed the gaps BC-stream-core left.
- cp1 RTMPS: `openRtmp` takes an optional `ca` (pinned test CA); verification is never disabled. `servername` is no longer sent for IP hosts. New `test/live-broadcast-tls.test.ts`: local TLS server with a throwaway openssl cert; handshake + connect + createStream + publish succeed with the pinned cert; the same server is refused without it.
- cp2 Audio: `buildSinkArgs` now adds a silent stereo AAC track (`anullsrc`, 128k, 48 kHz), maps `0:v:0` + `1:a:0`, drops `-an`. The sink already forwarded type 8 tags in FLV order. Loopback listener now logs `Audio: aac`.
- cp3 Backup: `BroadcastPanel` has an optional "Backup server address" box (validated, persisted in localStorage like the first), included in the profile; reconnect note shows "Trying the backup server." Unit test: 3 failed primary attempts then the 4th goes to the backup through `LiveNetworkSink` and goes live with `backup: true`.
- cp4 Record while streaming: `live-go-live-ui.mjs` starts Record program, Go Live, Stop broadcast, and asserts the recording badge stays on, then Stop recording ends cleanly.
- Help page updated (audio, backup, RTMPS-local wording).

## Commits
cd05d67e6 (cp1), 8499b96ff (cp2), final commit (cp3 + cp4 + docs + report) see git log.

## Tests (real output)
- `npm run typecheck`: clean.
- `test/live-broadcast.test.ts` + `test/live-broadcast-tls.test.ts`: 14/14 pass at cp2; 13/13 for live-broadcast.test.ts after the backup test (tls file 2/2 separately). Loopback test ran (not skipped) and asserted `Audio: aac`.
- Full `npm test`: tests 6788, pass 6776, fail 0, skipped 12.
- `npm run build`: ok.
- Harness `hw.ps1 check planning/app/checks/live-go-live-ui.mjs`: 23/23 passed (against a local loopback only). First run 21/23 because `out/` was stale; passed after `npm run build`.
- Shots: `planning/app/shots/live-go-live-backup-mirage-1366x768.png` (plus the existing off/live shots re-taken). Not compared against a board: the panel has no mockup and I changed one field.

## Deviations / decisions
- "Live mic feed when present": no mic feed reaches the sink yet, so audio is silence only. Deferred to the live-audio work.
- Openssl for the TLS test comes from PATH or Git for Windows; test skips if absent. It writes its own config because a stray `OPENSSL_CONF` on this machine pointed to a missing file.
- `docs/MAP.md`: no new modules or contracts (one optional field, one test file); no map script named `map:check` exists, so not regenerated.
- Real-service run: not done (no OWNER-PRESENT).

## Not done / follow-ups
- Mic audio into the broadcast; health numbers and connection test (already listed in help as planned).
- Manager: delete nothing.
