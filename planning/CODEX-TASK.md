## STATE (updated 2026-11-08T21:30 by claude-opus)
Last commit: 3bca9a91 (this task's commit follows: PIN dots + opaque keypad + auto-enter rule)
Done: 1, 2 (auto-enter rule + tests; inactive because the PIN length is not exposed), 3
Next action: none; UI review 3451yh1 queued; manager decides whether to expose the PIN length (see report)
Failing: none
Files in progress (uncommitted): none of this task's (pre-existing dirty planning/app shots/checks belong to other sessions)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UX-pin-pad-classic-look-and-auto-enter
Release: 1.6.9
Lane: A
Size: small
Depends: UX-login-fit-and-estimate-shots
Owns: src/renderer/src/components/LockScreen.tsx (PIN entry UI only), the .keypad / PIN-dots CSS block, tests
Must-not-touch: PIN verification, attempt counting / lockout / back-off rules, crypto, src/main security, password profiles

# Goal
Owner 2026-11-08 15:48 PT: "The PIN pad should look like it used to â€” like a keypad, opaque, and dots that fill when a key is entered, and automatic enter when it is filled in correctly."
Restore the earlier PIN entry (before UX-login-onboarding-fidelity-rebuild cf9c6545 replaced it): read the old version with `git show cf9c6545^:src/renderer/src/components/LockScreen.tsx` and the old `.keypad` CSS (styles.css ~2092 and git history) and bring back its look and behaviour inside the new Unlock card:
1. A row of PIN dots instead of the visible text field: one dot per expected digit (or per entered digit if the length is not known to the UI), empty outline dots that FILL (accent) as each digit is entered, a short shake + clear on a wrong PIN (as before). Keep a visually-hidden input for screen readers and physical keyboard typing (digits, Backspace, Enter), with an aria-live "n of m digits entered".
2. Opaque keypad: solid key backgrounds (token surface colour, not translucent), rounded square keys â‰¥ 44 px, 1-9 / âŒ« / 0 / âœ“, pressed state, same as the old one but in the new card's width; the gradient Unlock button may go (âœ“ submits) if the old design had none â€” follow the old design.
3. Auto-enter: submit automatically as soon as the entered digit count equals the PIN length, exactly as the old version did (find how it knew the length â€” e.g. a stored pinLength in the non-secret security status). If the old code did not know the length, auto-submit only when the security status exposes the length already; do NOT add new secret-derived data and do NOT try partial PINs. A wrong auto-submitted PIN counts as ONE failed attempt (same as pressing Enter) â€” no extra attempts, existing back-off unchanged.
Keep: Esc returns to own tile, keypad only for PIN profiles, password profiles keep the field, the 1440x900/1366x768 fit from 3451yb.

Reading rule: Grep plus offset/limit; never Read styles.css whole. Tokens only.

## Checkpoints
1. Dots + opaque keypad + tests (digit fills dot; âŒ« empties; aria-live text; physical keyboard works).
2. Auto-enter + tests (submits once at length; wrong PIN = one failed attempt + shake + clear; no submit before length; no auto-submit when length unknown).
3. Shots mirage/light/hc at 1440x900 + 1366x768 (empty, 2 digits entered, error shake frame) via planning/app/checks/ux-login-profile-chooser.mjs; compare with an old shot if one exists in planning/app/shots (Grep "keypad"); `npm test`, `npm run build`; commit; report planning/reports/UX-pin-pad-classic-look-and-auto-enter.md (state where the PIN length comes from).
