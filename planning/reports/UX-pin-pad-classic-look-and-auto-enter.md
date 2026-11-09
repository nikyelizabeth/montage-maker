# UX-pin-pad-classic-look-and-auto-enter (1.6.9)

Agent: claude-opus
Result: done

## Journey status
Unlock journey (lock screen → PIN profile → unlock): unchanged and passing. Wrong PIN refused and counted once, entry cleared; password profiles unchanged (field + Unlock button). No stage regressed.

## What / why
Owner 2026-11-08 15:48 PT: the PIN pad should look like it used to: an opaque keypad with dots that fill per digit, and auto-enter.
Old version read with `git show cf9c6545^:src/renderer/src/components/LockScreen.tsx`: `.pin-dots` (max(4, typed) outline dots, filled per digit), 3x4 keypad 1-9 / ⌫ / 0 / ✓, no Unlock button for PINs, window-level key handler, **no auto-enter**.

Touched modules: renderer `components/LockScreen.tsx` (PrimaryUnlock PIN entry only), new `components/pinEntry.ts` (pure rules), `styles.css` (PIN dots / keypad block + short-window override), `test/a11yKeyboard.test.tsx`, new `test/pinEntry.test.ts`, harness `planning/app/checks/ux-login-profile-chooser.mjs`, help `docs/help/settings/accessibility.md` + image, `docs/MAP.md` (regenerated). Not touched: `security.unlock` call, attempt counting/lockout/back-off, crypto, src/main, password profiles, backup methods.

1. **Dots instead of the visible field.** `#login-secret` stays (type=password, labelled "PIN", autofocus) but is `.sr-only`; it receives physical keyboard digits (letters dropped by `cleanPin`), Backspace and Enter (form submit). A row of `.pin-dots` (aria-hidden, click focuses the input) shows max(4, typed) outline dots that fill with the accent; the dot row gets the focus ring while the hidden input has focus. An aria-live (polite) `#login-pin-progress`, referenced by `aria-describedby`, reads "n of 4 to 8 digits entered". Wrong PIN: existing shake (0.35 s) + clear + "Wrong PIN." alert.
2. **Opaque keypad.** Keys use `--panel-2` background, `--border` border, `--text` (tokens only), rounded `--radius-lg`, 48 px (44 px on windows ≤ 800 px high), hover border `--accent-2`, pressed state `--accent` fill. ✓ keeps the brand-gradient primary styling. The gradient Unlock button is gone for PIN profiles (old design had none, ✓ submits); password profiles keep it.
3. **Auto-enter: where the PIN length comes from.** Nowhere: the old code did not know the length (it drew max(4, typed) dots; comment "the length is never shown"), and `SecurityState` has no PIN length (Grep `pinLength|pinLen|secretLength` over src: no matches). Per the task text ("auto-submit only when the security status exposes the length already; do NOT add new secret-derived data"), auto-enter is implemented as a rule (`shouldAutoSubmit(entered, knownLength)` in `pinEntry.ts`, wired through a `useEffect` that calls the same single `submit`) but `PIN_LENGTH` is `undefined`, so it never fires. If the length is exposed later, a wrong auto-submitted PIN goes through the same one `security.unlock('primary', pin)` call as Enter = one failed attempt.

Codex decision (safest option): do not store/expose the PIN length. It narrows a 4-8 digit PIN search space for anyone at the lock screen; that is a new security policy and belongs to the manager/owner, not this UI task. See "Needs manager decision".

## Board vs app (planning/designs/concept/Login.png vs login-pin-two-mirage-1440x900.png; both images Read)
| element | board | app | status |
|---|---|---|---|
| PIN entry | single "PIN or password" field with masked dots | label "Enter your PIN" + 4 outline dots that fill per digit | deviation by owner decision 14:44/15:48 PT (PIN pad stays, classic look) |
| keypad | none | opaque 3x4 keypad 1-9 / ⌫ / 0 / ✓ | owner decision (PIN pad stays) |
| Unlock button | gradient Unlock button | none for PIN; ✓ key in brand gradient; password profiles keep the button | task: follow the old design |
| card, tiles, logo, footer | as board | unchanged from 3451yb | unchanged |
| Forgot PIN? / Use password instead | links | "Sign in a different way" only when >1 method (not set up in this fixture) | unchanged, out of scope |
| Private Browsing / + Add profile buttons | shown | omitted | owner decision 14:15 PT (no Private Browsing before unlock); out of scope |
Old-look comparison: no pre-rebuild keypad shot exists in planning/app/shots (`fixtures/lockscreen.png` is the field version that replaced it); compared with the old code instead.

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/a11yKeyboard.test.tsx test/pinEntry.test.ts`: tests 14, pass 14, fail 0 (new: "PIN dots: each digit fills a dot, delete empties it, live text counts, typing works, no auto-submit without a known length"; wrong PIN clears + shakes + "Wrong PIN"; pinEntry rules incl. "auto-enter: only at exactly the known length, never when the length is unknown").
- `npm run design:check`: OK (0 allowlisted raw literal lines).
- `node --import ./test/ts-hooks.mjs --test test/help.test.ts`: 6 pass 0 fail.
- `npm test`: tests 2969, pass 2968, fail 0, skipped 1.
- `npm run build`: ✓ built in 760ms (after the last source change).
- `npm run docs:map` then `npm run docs:map:check`: "docs/MAP.md is current."
- Harness `planning/hw.ps1 check planning/app/checks/ux-login-profile-chooser.mjs`: all PASS (0 FAIL), incl. `PIN dots: 4 dots, 1 filled after 7-3-delete, live text, input hidden, no Unlock button`, `PIN keys are opaque (alpha 1) "rgb(30, 34, 43)"`, `no auto-submit at 4 digits (PIN length is not exposed)`, `wrong PIN at 1440x900 / 1366x768: entry cleared, error shown ("Wrong PIN.")`, `login fits without scrolling at 1440x900 / 1366x768`, `Esc returns focus to own tile`, `PIN keypad: 12 keys >= 44 px`. (First run had 1 FAIL: the hidden input kept the card input padding; fixed with `.login-form.pin-entry input.sr-only` and re-run.)

## Shots (planning/app/shots/fixtures/)
login-pin-{empty,two,error}-{mirage,light,hc}-{1440x900,1366x768}.png (18). The mirage error shots are the shake frame (card offset ~4 px); light/hc error shots show the cleared dots + "Wrong PIN.". Also refreshed login-keypad-*, login-centering-*. Help image: docs/help/settings/images/unlock-pin-keypad.png.

## Needs manager decision (not queued: security policy)
Auto-enter needs the UI to know the PIN length. Options: (a) keep as is (Enter/✓ submits; current); (b) store the PIN length in the non-secret security status at setPrimary time and expose it (reveals the length at the lock screen; an existing PIN's length is unknown until it is next set). Recommendation: (a) unless the owner accepts the length disclosure; if (b), it is a small task in src/main security status + `PIN_LENGTH` in LockScreen (the rule and tests already exist).

## Follow-ups
- planning/queue/3451yh1-UIREVIEW-UX-pin-pad-classic-look-and-auto-enter.md (UI reviewer step). Note for the manager: a file with this exact name already existed in planning/queue (untracked, probably the manager's pre-queued review); my Write replaced it before I noticed and the original text cannot be recovered. The new file follows planning/templates/UIREVIEW-TEMPLATE.md; please re-check it against what you had queued.

## Deviations
- No auto-enter in practice (see above), as the task's own fallback prescribes.
- Short-window key height raised from 40 to 44 px to meet the ≥ 44 px rule; still fits 1366x768 without scrolling (harness).
