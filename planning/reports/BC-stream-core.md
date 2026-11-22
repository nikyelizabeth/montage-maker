# BC-stream-core — Live broadcasting Stage 2 core (LS-2 + PF2-6 broadcast side)

Agent: Claude
Release: 1.7.1
Result: partial (checkpoints 1-3 done; named gaps moved to BC-stream-core-b; one unrelated flaky test left open)
Date: 2026-11-21

## Journey status
J2 stage 5 (stream with scenes): a typed RTMP address + saved key + Go Live/Stop now works end to end in the real app against a LOCAL loopback listener. Not verified against any real service. J7 (live class + recording): unchanged, still unverified. Everything stays dark behind `liveStudio`.

## What was built (and why)
- `src/shared/live/broadcastProfile.ts` — pure profile model, address/key validation (user-typed rtmp/rtmps only, no credentials in the address, no default endpoints), ffmpeg args, backoff (1,2,4…30 s), backup-ingest choice, `safeSinkText` redaction.
- `src/main/liveCredentials.ts` — stream keys sealed with the OS seam (`platform.sealText`), own file in the profile `live` folder, refuses when the OS cannot seal, serialised writes.
- `src/main/rtmpPublisher.ts` — own small RTMP/RTMPS publisher (Node `net`/`tls`, no dependency) + FLV demuxer. **Codex decision:** the FFmpeg RTMP path cannot keep the key out of argv: the bundled ffmpeg 9.0.2 rejects `-/rtmp_playpath` ("Unrecognized option", observed). So ffmpeg only encodes to FLV on stdout and main speaks RTMP; neither the key nor the server address is ever in any child's argv. Memory bounded (socket queue > 2 MiB closes the connection).
- `src/main/liveNetworkSink.ts` — encoder (x264, zerolatency) + publisher, reconnect with backoff, optional backup ingest after 3 failures, bounded frame backlog, `start()` refuses without `userInitiated`. Never touches `CaptureController`.
- `src/main/liveIpc.ts` — `live:go-live`, `live:go-live-frame`, `live:go-live-stop`, `live:go-live-status`, `live:broadcast-key-has/set/remove`. The privacy curtain is enforced in main: while it is up the renderer's bytes are not read and only the slate is sent. `index.ts` and `preload/index.ts` wired; `liveService.ts` extended.
- `src/renderer/src/components/live/BroadcastPanel.tsx` (shared `Section`/`TextField`/`Select`/`Badge`/`Button`), mounted in `LiveWorkspace`: address, write-only key box, Size, Go Live, distinct **● LIVE** badge, **Stop broadcast**.
- Help: `docs/help/live/go-live.md` (+ README links, 2 real harness shots in `docs/help/live/images/`). `docs/FLAGS.md` note. `docs/MAP.md` regenerated.

## Commits
- `1b0b9c59b` — cp2 core (profile, credentials, publisher, sink, IPC, tests). It also carried an already-staged `planning/reports/FIX-decoy-live-track.md` from the previous task (not mine, harmless).
- (this commit) — cp3: panel, help, harness check, credential-dir fix, boundary-parser fix, FLAGS/MAP, report.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/live-broadcast.test.ts test/live-broadcast-ipc.test.ts test/architectureScaffolding.test.ts` → `tests 21 / pass 21 / fail 0` (includes the loopback test: our publisher → real `ffmpeg -rtmp_listen 1` listener decodes frames, ~6.7 s).
- Live regression: `live-ipc`, `live-record`, `live-privacy`, `live-track-service` → `tests 28 / pass 28`.
- Full suite run 1: `tests 6785 / pass 6772 / fail 1 / skipped 12`; the one failure, `architectureScaffolding › repository UI layer allowlist`, was caused by my `liveCredentials.ts` (a generic arrow `<T>(…) =>` that the boundary checker's JSX parser rejects). Fixed (function declaration).
- Full suite run 2 (after the fix): `tests 6785 / pass 6772 / fail 1 / skipped 12`; `architectureScaffolding` passes, but `profilePrivacy › no trace of a hidden profile in the picker, command line, handoff, registry or file names` failed once ("bytes of …\reg\profiles.bin … true !== false"). Re-run alone twice: `tests 8 / pass 8 / fail 0` both times. Not touched by this change; looks like a probabilistic/concurrency-sensitive test (random sealed bytes vs a short name). **Unresolved risk, not fixed here:** per the QA rule this is a flaky security-adjacent test and should be investigated (bug to fix, never quarantined); it needs an entry in docs/FLAKY.md by whoever owns it (an untracked `docs/FLAKY.md.add` already exists).
- `npm run typecheck` → clean. `npm run docs:map:check` → "docs/MAP.md is current." after `npm run docs:map`. `npm run build` → succeeded (before the credentials-dir fix; the harness run below used the rebuilt output).
- Harness (`hw.ps1 check planning/app/checks/live-go-live-ui.mjs`, real app, isolated data, loopback listener only): `15/15 passed`. It found a real bug first (key could not be saved on a fresh profile because `userData/live` did not exist) — fixed in `liveCredentials.ts` and covered by the credential unit test.
- Shots: `planning/app/shots/live-go-live-off-mirage-1366x768.png`, `…-live-mirage-1366x768.png` (copied to `docs/help/live/images/`). Mirage theme only; other themes not shot.

## Credential scan
Unit tests assert the key and server address are absent from argv, status, errors and the sealed file; the harness asserts the page text never contains the key and the key box is cleared after Save.

## Difference table vs a board
No board exists for this panel (new, dark-flagged). It uses shared components only; `Select` instead of a raw select.

## Not done (→ planning/queue/1300a05b-BC-stream-core-b.md)
- RTMPS (TLS) is implemented with Node `tls` but **untested** (no TLS loopback yet, no real service). Do not claim it works.
- No audio track in the stream.
- Backup server has model + sink logic + unit coverage of the choice, but no UI field.
- Record-while-streaming is proven at IPC level (Stop broadcast leaves the CaptureController recording running); no harness run of Record + Go Live + Stop yet.
- Stream resolution is the 320×180 preview scaled up; real full-size program compose is later.
- No real-platform run (needs OWNER-PRESENT dated today; none exists, agents never create it).
- Other themes/scales not screenshot-reviewed (all-themes gate applies to the UIREVIEW task 1300b20).

## Deviations
- Own RTMP publisher instead of ffmpeg's RTMP output (reason above). Licence: our own code, Node built-ins only.
- `planning/queue` follow-up numbered `1300a05b` (source queue number was not visible to me).
- Pre-existing dirty files (`docs/benchmarks/coldstart-latest.json`, `docs/journeys/results/*`, `docs/FLAKY.md.add`, `test/monitorDeviceSoak.test.ts`, many planning shots) were not touched or committed by me.
