# UX-login-keypad-auto-unlock-setting

Agent: claude-opus
Result: (in progress)

## Coordination with lane B
- `git diff develop...lane-b --stat`: empty (lane B has nothing unmerged).
- `git log develop -- SecretPad.tsx pinEntry.ts`: last change 70c827b1 (parent task); auto-unlock not landed anywhere.
- So it is implemented here, once, in the shared `SecretPad`/`pinEntry`. Lane B 3481a13c only needs to verify the Browser card.

## Design note (checkpoint 1)
**Where the length is stored.** `vault.json` (main-process `VaultFile`, the file that already holds the PIN wraps, escrow and limiter counters) gets `pinLength?: number` (4..8). Never the PIN, no hash, no derived bytes.
- Set by `setPrimary(auth, 'pin', secret)` → `secret.length`; `setPrimary(.., 'password' | 'off')` removes it (off rebuilds an empty vault).
- Legacy vaults (no field): set inside `completeUnlock` only after a **successful** real `primary` unlock in PIN mode (covers the v1 `security.json` migration path too). A wrong try, a decoy hit, a master/recovery/questions unlock never set it.
- Decoy PIN: `setDecoy('primary', pin)` stores `decoyPinLength`; removing the decoy (or it being dropped for colliding) removes it. The status exposes `pinLength` only when there is no decoy PIN or the decoy PIN has the same length. Otherwise `undefined` (✓-only), so a decoy PIN of another length is never auto-submitted early (and never made un-enterable), and the screen does not show a length that would differ between the real and decoy PIN. An older decoy without a stored length → `undefined`.

**How it reaches SecretPad.** `SecurityState.pinLength?: number` (from `stateOf()`, same value in the decoy-session branch so a decoy session looks the same). The lock screen already receives the state and passes it to `SecretPad`; the Browser unlock card (BrowserView, not owned here) does not pass it, so `SecretPad` reads `window.api.security.get()` once on mount when no state is given.

**The setting.** `SecurityOptions.autoUnlockPin?: boolean` (undefined = ON, the owner default) stored in `vault.options` beside `lockOnMinimize`/`idleMinutes`: readable while locked (it is part of the status the lock screen gets), changed through the existing `security:setOptions` (refused while locked, like the other auto-lock options). One setting for the login and Browser pads. Switch row in Settings → Security → Lock tab (shown for PIN locks).

**Why the limiter is not weakened.** Auto-submit calls the same `submit(secret)` → `security.unlock('primary', pin)` (Browser: its existing unlock), exactly once per full-length entry, guarded by the same `busy` flag as Enter/✓ (an Enter right after the last digit does not make a second call). Wrong → shake + clear, counted by main exactly like Enter. No per-digit verification, no new IPC, nothing in `unwrapKey`/attempt counting/lockout/delay/password-due rules changes. A length is not a secret beyond what the dots already show; the owner chose iPhone-style behaviour.

## Senior review (senior-engineer, sonnet, once)
Verdict: **approve-with-changes**. One blocker, accepted and fixed:
- Resubmit risk: the auto-submit effect depended on `send` → `submit`; a parent re-render with a new function and a full-length entry still present (e.g. after a `lockedOut` reply) could call unlock again. Fixed: `submit` goes through a ref (stable `send`), and an `autoSent` ref allows one auto-submit per full-length entry (cleared as soon as the entry is shorter). Test: re-render with the full entry still there makes no second call.
Accepted recommendations:
- Stored length validated (integer 4..8) before it is exposed; a bad value → `undefined` (test).
- Stale length: every successful real primary PIN unlock records the length of the PIN that opened it, so it self-corrects; `setPrimary` sets/clears it; the v1 migration goes through `completeUnlock`.
Deferred / recorded risks:
- A reader of vault.json learns the 4-8 digit length (offline search space up to 10x smaller for 8-digit PINs; the wraps are also DPAPI-sealed). Accepted by the owner's iPhone-style decision. Proposal for docs/SECURITY.md (not in this task's Owns): add one line "vault.json stores the PIN's digit count for the auto-unlock keypad".
- Decoy side channel: when a decoy PIN of another length exists, the length is hidden (✓ only); someone who knows the feature could infer "lengths differ". The reviewer's alternative (refuse a decoy PIN of another length) changes decoy setup rules; not done here (safest: keep existing decoy behaviour). Candidate for a later decoy-UX task.
- Reviewer asked to confirm `security.get()` is not reachable from Browser web content. Not re-verified in this task (no preload/IPC change here; `security.get` already returned the full status before).
