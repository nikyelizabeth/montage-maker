## STATE (updated 2026-11-10T23:55 by claude-opus)
Last commit: (this commit) UX-login-keypad-auto-unlock-setting cp1-4
Done: cp1 (design note + senior review approve-with-changes, accepted), cp2 (pinLength in vault.json + status), cp3 (autoUnlockPin in vault.options, Switch in Settings > Security > Lock), cp4 (SecretPad auto-submit gated, resubmit guard, ✓ always)
Next action: cp5 — help page text, extend planning/app/checks/ux-login-keypad.mjs with ON/OFF runs, full npm test + build, report/log, UIREVIEW file.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: UX-login-keypad-auto-unlock-setting
Release: next private build (owner decisions 2026-11-10 21:25 + 21:26)
Lane: A
Size: medium
Depends: FIX-UX-login-keypad-iphone-style-review
Owns: src/renderer/src/components/SecretPad.tsx, src/renderer/src/components/pinEntry.ts, src/renderer/src/components/LockScreen.tsx, the Preferences â†’ Security settings section (switch row only), src/shared/types.ts (SecurityState: optional pinLength / setting field only), src/main/security.ts (store/expose PIN length metadata only â€” never the PIN, never verification/limiter changes), src/shared/settings or the settings schema file that holds Security preferences, src/shared/helpTopics.ts, docs/help/settings/ (security/accessibility page text + images), test/pinEntry*.test.ts, test/a11yKeyboard.test.tsx, test/security*.test.ts (new cases only), planning/app/checks/ux-login-keypad.mjs, planning/app/shots/ux-login-keypad-*, planning/reports/UX-login-keypad-auto-unlock-setting.md, docs/MAP.md
Must-not-touch: PIN hashing/key wrapping, attempt counting, lockout/delay rules, hidden-profile rules, native/, any test/ui baseline, planning/reports/fidelity/SIGNOFF.md
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/a11yKeyboard.test.tsx test/lockSession.test.ts test/profilePrivacy.test.ts + the security/pinEntry tests you touch; full npm test before the last commit (CSS/settings change); keep every security/lockout test unchanged and green.

# Goal
Owner decisions 2026-11-10 21:25 + correction 21:26 (copied from the parent task FIX-UX-login-keypad-iphone-style-review, which was presentation-only and could not do this):
- The login keypad unlocks automatically once the full PIN length is entered, through the EXISTING unlock path (`window.api.security.unlock('primary', pin)`); wrong â†’ shake + clear, counted by the existing limiter; Enter still works.
- Auto-unlock is a **setting**: Preferences â†’ Security â†’ **"Unlock automatically when the PIN is complete"** (shared switch-row pattern; default ON). One setting applies to BOTH the login keypad and the Browser PIN pad.
- The **âœ“ button stays on screen regardless** of the setting (bottom-right of the keypad). With the setting OFF, the PIN is submitted only by âœ“ or Enter.
- PIN length is stored with the existing protected PIN metadata (never the PIN). Legacy PINs without a stored length keep âœ“-only until the next successful unlock stores the length.

## Coordination with lane B
Lane B has `planning/queue-b/3481a13c-UX-browser-pinpad-auto-unlock.md` (same owner request for the Browser pad). The Browser unlock card and the lock screen share `SecretPad.tsx`, so there must be ONE implementation. Before starting, check `git log develop --oneline -- src/renderer/src/components/SecretPad.tsx src/renderer/src/components/pinEntry.ts` and lane-b's diff (`git diff develop...lane-b --stat`):
- If lane B already landed it in SecretPad: only verify the login keypad (setting ON/OFF, âœ“ always present, legacy path), fill gaps, add the harness check; do not re-implement.
- If not: implement it in SecretPad/pinEntry (shared) so the Browser pad gets it too, and note in the report that 3481a13c only needs to verify the Browser card.

## Checkpoints
1. **Senior review of the design** (security-sensitive: new metadata exposed from main to the renderer): write a short design note in the report (where the length is stored, how it reaches SecretPad, why it does not weaken the limiter â€” one unlock call per full-length entry, same as Enter), consult `senior-engineer` (sonnet) once. Done when: the note + review verdict are in the report.
2. **PIN length metadata.** Store the length at PIN setup (`setPrimary` mode 'pin') and after a successful primary PIN unlock when missing; expose it as optional `pinLength` on the security status the lock screen already receives. Done when: a security test shows setPrimary â†’ status.pinLength === 4..8, legacy vault (no length) â†’ undefined until a successful unlock, wrong unlock never sets it, and existing lockout tests pass unchanged.
3. **Setting.** "Unlock automatically when the PIN is complete" switch row in Preferences â†’ Security (default ON), readable before unlock by the lock screen (non-secret preference; pick the store that is available while locked and record the choice). Done when: test shows default ON and the toggle persists.
4. **SecretPad.** `PIN_LENGTH` comes from the status; `shouldAutoSubmit` gated by the setting; âœ“ key always rendered. Done when: a11yKeyboard tests cover ON (4th digit of a 4-digit PIN â†’ exactly one unlock call), OFF (no call until âœ“/Enter), âœ“ present in both, legacy (no length â†’ no auto-submit), wrong â†’ shake + clear + one counted call.
5. **Evidence.** `npm run build`; extend `planning/app/checks/ux-login-keypad.mjs` with one auto-unlock run (setting ON: type the full PIN with mouse presses â†’ unlocked without âœ“) and one OFF run; help page text for the setting; report with commands and counts.

## Manager decisions (already made by the parent builder)
- Default ON (owner text). One shared setting for login + Browser pads.
- âœ“ stays visible in both modes (owner correction 21:26 supersedes "remove âœ“").
- No intermediate verify-per-digit for legacy PINs (would count as failed attempts): legacy keeps âœ“ until a successful unlock stores the length.
- The dots show the known length when available (pinDotCount already supports it).
