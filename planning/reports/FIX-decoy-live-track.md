# FIX-decoy-live-track
Agent: Claude
Result: done

## What / why
`'live:track'` in `DECOY_REPLIES` (src/main/decoy.ts) pushed decoy-reachable channels to 28 (cap 27). Per manager decision a decoy session must not reach Live at all, so the entry is removed and default-deny applies (`live:track-stop` was never listed).

## Changes
- src/main/decoy.ts: removed `live:track` reply (comment explains).
- test/live-track-service.test.ts: the old test pinned "decoy answers null"; now asserts `decoyAllows('live:track'|'live:track-stop') === false`.
- Renderer: `liveTracker.ts` already `.catch`es a refused/rejected `track` call (holds null, no banner); `LiveWorkspace` already `.catch(() => {})` on trackStop. No change needed. Cap in test/decoy.test.ts untouched.

## Tests
- `npm run typecheck`: clean.
- Full suite (dot reporter, before the test edit): exactly one failure, the old live:track decoy test above.
- After edit: `test/live-track-service.test.ts test/decoy.test.ts` 12 pass, 0 fail.
