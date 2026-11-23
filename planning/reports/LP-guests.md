# LP-guests report

Agent: Claude
Result: partial (shared model done; main adapter + panel in follow-up 2250a14b)
Commit: 22596dcae

## Journey status
J2 streaming-with-scenes / J7 live class stay unavailable in packaged builds (`liveStudio` dark). No journey changed.

## Checkpoint 1: go/no-go (WebRTC media plane)
- `package.json` has no WebRTC/data-channel stack (grep for wrtc, node-datachannel, werift, simple-peer, peerjs: none).
- No candidate was licence-reviewed (DEPENDENCIES row, patent note) in this session, and nothing may be added unreviewed.
- **Decision: NO-GO for the media plane in this task.** Ship the session/invite model with the plane `unavailable` (honest stub, no plaintext fallback). Media plane is deferred to 1.8.6b (spec 90-DEFERRED). Accepting a guest while the plane is unavailable returns `media-unavailable`.
- Patent note (WebRTC/signalling): not assessed; owner/legal packet item before any public build. Private OK.
- No DEPENDENCIES.md change (nothing added).

## What changed
- `src/shared/live/guests.ts` (new, pure, no I/O/timers/Electron): `GuestSessionModel`, `guestStartRefusal`, name/ttl helpers.
- `test/live-guests.test.ts` (12 tests).

Contract properties covered by tests: explicit start only; refusals for disabled / hidden profile / locked / protected; indicator on while any session exists; tokens returned once, single-use, never in snapshot/invite; invite expiry drops secret; per-guest accept; accept refused without encrypted plane; recording notice required before program recording includes a guest; one-click Stop clears everything and is idempotent; invite cap.

## Tests
- `node --import ./test/ts-hooks.mjs --test test/live-guests.test.ts`: tests 12, pass 12, fail 0.
- `npm run typecheck`: clean (tsc --noEmit, no output).
- Full `npm test`/build: not run (not the last A feature of the stage; no UI/commands touched, so the qaUi gate in AGENT-PROMPT item 8 does not apply yet).
- Harness paused (planning/NO-APP-HARNESS), no screenshots.

## Not done (moved to 2250a14b)
- `src/main/live/guestService.ts`: wires the model to ports (signalling, lock/hidden/protected guards, `liveStudio`), never `pickerRole.startGuestSession`, never `liveCredentials`; no live:* in DECOY_PASS.
- Guests panel (renderer, live/ guests panel) with LIVE/guest indicator, Stop, accept/decline, recording notice.
- Real-network guest calls: OWNER-PRESENT only.

## Codex decision
Split rather than wire IPC/UI in the same session: IPC and panel touch shared registration files (preload, liveIpc, LiveWorkspace) that need a separate bounded change.

## Deviations
Worktree was already dirty on entry (UI baselines, styles.css, nodeEdit.ts, planning shots); none committed by me.
