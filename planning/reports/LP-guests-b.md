# LP-guests-b report
Agent: claude
Result: done
Commit: e9b7d3c50

## What
- `src/main/live/guestService.ts` (new): wraps `GuestSessionModel` with `crypto.randomBytes` ids/tokens; guards flag, lock/decoy, hidden profile (`readPrivacy`), protected source; explicit `start(userInitiated)`; every call re-checks lock/flag and stops the session if closed; `stop()` idempotent.
- `src/main/liveIpc.ts`: 8 `live:guests-*` channels (snapshot, start, stop, invite, accept, decline, leave, ack-notice) through the existing guarded `handle` list (no change to DECOY_PASS/DECOY_REPLIES). Snapshots never carry a token; only the `invite` reply returns it once. `live:program-stop` and `live:go-live-stop` call `guests.stop()`.
- `src/main/index.ts`, `src/preload/index.ts`, `src/renderer/src/store/liveService.ts`: thin wiring (outside the Owns list, required for the bridge; Overlap-ok: yes).
- `GuestsPanel.tsx` (+ `GuestsSection` container) mounted in `LiveWorkspace`: GUESTS ON badge, one-click Stop, create/copy invite (code held in component state only, copied then cleared, never rendered), recording notice with acknowledge, per-guest Accept/Decline/Remove. Accept is disabled and the panel says "Guest video is not available in this build."

## Tests (real output)
- `npm run typecheck`: clean.
- live-guests*.test.ts + live-ipc.test.ts: 26 tests, 26 pass (6 service/IPC, 3 UI, 12 model, 5 live-ipc incl. dark-refuses-every-channel).
- UI gate (qaUi, shortcutSnapshot, automation*, uiSecurity*): 113 pass, 0 fail.
- Full `npm test`/build not run (not the last commit of a stage).
- Harness paused (NO-APP-HARNESS): no app screenshots.

## Notes / decisions
- No guest can redeem yet (no network/media), so peers never appear in practice; `media-unavailable` on accept is covered in the model test, the service test asserts `unknown-peer`.
- `isProtectedSource` is wired to `false`: Live sources (screen/window/browser) carry no protected media today; hook is in place for when they can.
- My commit also swept in an already-staged `planning/CODEX-TASK.md` edit (13+/26-) that was staged before I started.
- Media plane: deferred (licence not reviewed), per manager decision; no follow-up queue file created because nothing is buildable without an owner/licence decision.

## Deviations
None beyond the thin wiring files above.
