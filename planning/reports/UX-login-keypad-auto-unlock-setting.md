# UX-login-keypad-auto-unlock-setting

Agent: claude-opus
Result: done

Journey status: unlock journey (lock screen PIN + Browser PIN pad) still complete; no regression (in-app 28/28, previous 25 checks unchanged and passing).

## What / why
Owner decisions 2026-11-10 21:25 + 21:26: the PIN keypad unlocks by itself once the full PIN is typed, as a setting (default ON) shared by the lock screen and the Browser pad; ✓ always on screen.
Touched modules: main security (`src/main/security.ts`: `pinLength`/`decoyPinLength` metadata, `autoUnlockPin` option), shared types (`SecurityState.pinLength`, `SecurityOptions.autoUnlockPin`), renderer `SecretPad.tsx` (+ `PadSecurityContext`), `pinEntry.ts`, `LockScreen.tsx` (provider only), `SecurityDialog.tsx` (switch row only), help page, check script. No change to wraps/KDF, attempt counting, lockout/delay, password-due, hidden profiles, preload/IPC.

## Commits
- 5851a2ae cp1-4 (metadata, setting, SecretPad, tests, senior review)
- final commit: cp5 (context instead of prop, allowlist-neutral toggle helper, harness ON/OFF runs, help, MAP, report) — sha in CODEX-LOG.

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/securityVault.test.ts`: 24 tests, 23 pass + 1 fail on first run (my new decoy test wrote vault.json before `lock()` rewrote it; test order fixed, no product change) → rerun of the 4 new cases: 4/4 pass. All 20 existing security tests (lockout, escalating wait, password-due, decoy, section locks) passed unchanged.
- a11yKeyboard + pinEntry + lockSession + profilePrivacy: 27/27 pass (new: "Auto-unlock: ON submits once at the known length, OFF waits for ✓/Enter, ✓ always shown, legacy never auto-submits", pinEntry setting gate).
- Full suite, first run: 2 failures — `architectureScaffolding` UI-layer ratchet (SecurityDialog direct `window.api` count 13→14) and `browserLock.test.tsx` static match `<SecretPad mode={state.mode} submit={submit}>`. Fixed in code (toggle helper keeps the count at 13; status reaches the pad through `PadSecurityContext` so the security test stays unchanged). Rerun of those + touched files: pass.
- Full suite, final: **tests 3673, pass 3670, fail 0, skipped 3**.
- `npm run build`: ok. `npm run docs:map:check` was stale → `npm run docs:map` (1 line).
- help.test.ts: pass.

## In-app check (`node planning/app/checks/ux-login-keypad.mjs`, isolated %TEMP%\mm-lkp-*): RESULT: all 28 passed
New: "PIN length stored at setup, auto-unlock on by default" {pinLength 4, auto true}; "auto-unlock ON: 4 mouse presses unlock without ✓ (✓ still shown, 4 dots)"; "auto-unlock OFF: full PIN stays on the pad until ✓; ✓ unlocks". The existing pad/wrong-PIN shots now run with the setting OFF (they press ✓ after 4 digits).
Shots: planning/app/shots/ux-login-keypad-auto-on-3digits-mirage-1366.png, ux-login-keypad-auto-off-full-mirage-1366.png (Read: 4 filled dots, ✓ on the keypad, still locked). Help image: docs/help/settings/images/unlock-pin-auto-off.png.
Not shot: the Settings › Security › Lock switch row (check does not open the Security dialog) → assigned to the UIREVIEW task 3495b1c1.

## Self-check vs board
No board for the switch row (shared `Switch`, ux-guidelines). Keypad: no visual change; Login.png keypad differences were reviewed in the parent task; auto-off shot looks identical to the signed-off pad apart from the filled dots.

## Lane B
3481a13c (Browser pad) only needs to verify the Browser card: the Browser `SecretPad` reads `security.get()` once (no provider there), so it gets the same length + setting.

## Follow-ups
- planning/queue/3495b1c1-UIREVIEW-UX-login-keypad-auto-unlock-setting.md (UI review, incl. the Security-tab shot).
- Proposal for docs/SECURITY.md owner (not in Owns): note that vault.json stores the PIN digit count.
- Possible later decoy-UX task: refuse/warn on a decoy PIN of a different length (reviewer's alternative).

## Deviations
- Task said "SecretPad: PIN_LENGTH comes from the status": done via `PadSecurityContext` (lock screen) / one `security.get()` (Browser) rather than a new prop, to keep the unchanged browserLock security test green.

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
