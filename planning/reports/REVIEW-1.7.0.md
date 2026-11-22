# REVIEW-1.7.0 (Live Studio core first slice)

Agent: Claude (Sonnet 5.5)
Result: done
Scope: targeted, security-first read of the Live code on develop (HEAD 928522fd1) against the acceptance list. Not a line-by-line audit of every commit since 1.6.24; sampled the gates, IPC, network sink, privacy curtain, browser policy and virtual camera.

## Verdict: PASS, 0 critical / 0 high / 2 medium-low notes. No FIX task needed.

## Checked
| Item | Evidence | Result |
|---|---|---|
| Dark by default | `devLiveStudioFlag` = `testHooksOn && MM_FLAG_LIVE_STUDIO=1`; `testHooksOn` requires `!isPackaged`, `MM_TEST_HOOKS=1` and `MONTAGE_USER_DATA` (`src/shared/testHooks.ts:5,87`). Every handler in `src/main/liveIpc.ts` calls `gate()` first. `live:track` checks the flag in `src/main/index.ts:2572`. | OK |
| Explicit start | `live:program-start`, `live:scenes-save`, `live:broadcast-key-*`, `live:go-live` all require `userInitiated === true` (`liveIpc.ts:128-203`). Test "program start refuses without a user click and records nothing" passes. | OK |
| Curtain hides | Renderer composes the safe slate. Main also enforces it on Go Live frames (`live:go-live-frame`, `liveIpc.ts:166`): while the curtain is up the renderer's bytes are not read and only the slate is sent. Tests: leak, fail-closed on lock, Stop independent of curtain. | OK |
| Decoy / protected | `live:*` is absent from the decoy allowlist, so default deny (`decoy.ts:18`). Protected profile and protected media refuse browser authorise (test "protected refuses"). | OK |
| Browser sandbox | Only http(s) the user authorised. No file/data/javascript, no credentials in the URL, memory-only partition per profile+source, never `persist:`. Fixtures are test-only. | OK |
| Virtual camera | Null sink only. win32/darwin/linux report `unavailable` honestly; no driver, no purchase. 5/5 tests pass. | OK |
| Filters / blur / framing | Live-safe per-frame adapters, with timeout fallback and a tracker in its own worker. Models only download on an explicit button. | OK (sampled) |
| Capture extended, not forked | Program record goes through the shared `CaptureController` (`startLiveProgram`). | OK |
| No libobs / GPL | No libobs reference found in the Live sources (grep). OBS import (`obsImport.ts`) only parses JSON. | OK |
| Null-device CI paths | The Live tests above run with fakes and null sinks. Real-device steps were not run: `planning/OWNER-PRESENT` was not present and I did not create it. | Real-device: not done |
| Tests run | `node --import ./test/ts-hooks.mjs --test test/live-ipc.test.ts test/live-privacy.test.ts test/live-browser.test.ts test/live-virtual-cam.test.ts` -> tests 29, pass 29, fail 0. | |

## RTMP / network program send (acceptance item)
- Not clean for this cut by file content: the 1.7.1 Go Live code is already on develop (`src/main/liveNetworkSink.ts`, `rtmpPublisher.ts`, `liveIpc.ts` go-live channels, wired in `src/main/index.ts:2567`).
- It is unreachable in any shipped build: the same `liveStudio` flag gates it, and that flag cannot turn on in a packaged app. `docs/FLAGS.md:28` states this and notes that it supersedes the older "no network send" wording. Nothing connects without a click, a typed profile and a saved key, and there are no default endpoints.
- Patent line A-E: all Live actions are user-initiated; no DRM/anti-cheat bypass found.

## Notes (not blockers)
1. (medium-low) The Go Live code ships physically in 1.7.0 packaged bundles although it is unreachable. If the owner wants the 1.7.0 cut to contain no network-send code at all, it needs a build-time exclusion. Left for the manager to decide; I did not change it.
2. (low) `live:go-live-frame` trusts the renderer for frame bytes while the curtain is down. The size check in `pushFrame` drops wrong-length frames, so a wrong size cannot reach the encoder. Fine.

## Deferred items still dark (90-DEFERRED)
- Signed or kernel virtual-camera drivers (Windows/macOS) and any paid SDK: `unavailable`, owner decision.
- Segmentation (background removal model pack), only YuNet face tracking is wired.
- Real-device and owner-present Live checks.
- Go Live / RTMP (1.7.1), dark behind the flag.

## Follow-ups
None queued. No planning/queue file created.
