## STATE (updated 2026-11-11 by claude-opus)
Last commit: (this commit) FIX-UX-login-keypad-auto-unlock-setting-review cp1-6
Done: cp1, cp2, cp3, cp4, cp5, cp6
Next action: none — task done; Switch OFF contrast parked in planning/queue-hold/UI-switch-off-contrast.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Output: see the commit with subject "FIX-UX-login-keypad-auto-unlock-setting-review" (claude-opus)
Model: opus
Agents: claude-opus
Id: FIX-UX-login-keypad-auto-unlock-setting-review
Release: next private build
Lane: A
Size: small
Depends: UIREVIEW-UX-login-keypad-auto-unlock-setting
Owns: src/renderer/src/components/SecretPad.tsx, src/renderer/src/components/pinEntry.ts, src/renderer/src/components/LockScreen.tsx, the Preferences â†’ Security settings section (Lock tab: the "Lock when the window is minimized" row and the "PIN keypad" switch row only â€” src/renderer/src/components/SecurityDialog.tsx), src/shared/types.ts (SecurityState: optional pinLength / setting field only), src/main/security.ts (store/expose PIN length metadata only â€” never the PIN, never verification/limiter changes), src/shared/helpTopics.ts, docs/help/settings/ (security/accessibility page text + images), test/pinEntry*.test.ts, test/a11yKeyboard.test.tsx, test/security*.test.ts (new cases only), planning/app/checks/ux-login-keypad.mjs, planning/app/shots/ux-login-keypad-*, planning/reports/FIX-UX-login-keypad-auto-unlock-setting-review.md, docs/MAP.md
Must-not-touch: PIN hashing/key wrapping, attempt counting, lockout/delay rules, hidden-profile rules, native/, the shared ui/Toggle.tsx Switch visuals (see item 3), any test/ui baseline, planning/reports/fidelity/SIGNOFF.md
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/a11yKeyboard.test.tsx test/browserLock.test.tsx test/architectureScaffolding.test.ts + any test you touch; full npm test before the last commit (settings UI change); `npm run build` then `node planning/app/checks/ux-login-keypad.mjs` (must stay all passed).

# Goal
Fix the two medium differences from planning/reports/UIREVIEW-UX-login-keypad-auto-unlock-setting.md in Settings â€º Security â€º Lock, plus the cheap low items. No behaviour change of the keypad or the lock.

## Checkpoints
1. **One control type for immediate settings (medium, review #1).** Replace the raw checkbox "Lock when the window is minimized" (SecurityDialog.tsx LockTab) with the shared `Switch` from `ui/Toggle.tsx`, same label, same saved option (`setToggle({ lockOnMinimize })`), add `testId="lock-on-minimize"`. Keep the UI-layer `window.api` ratchet count unchanged (architectureScaffolding test). Done when: the harness shot `ux-login-keypad-security-lock-switch-mirage-1366.png` shows two switches in the same style; a harness line asserts both rows are `role=switch`, and clicking the minimize switch saves `lockOnMinimize` true then false; Read the new shot and the old one side by side.
2. **Tooltip component, not `title=` alone (medium, review #2).** Both switch rows explain themselves through the shared `Tooltip` (ui/Popup.tsx) or the `hint` prop of `Switch` if a tooltip cannot wrap it cleanly â€” never `title=` alone; text visible on keyboard focus. Done when: a11yKeyboard (or a small new test) shows the explanation is reachable on focus; harness shot with keyboard focus on the PIN-keypad switch shows the tooltip in Mirage (Read it).
3. **OFF state contrast (low, review #3).** Do NOT restyle the shared Switch here (shared component; Must-not-touch). If the OFF track is still faint in the new Mirage OFF shot, write a one-line queue-hold note `planning/queue-hold/UI-switch-off-contrast.md` (shared Switch OFF track contrast in dark themes) instead. Done when: either the note exists or the report says why not needed.
4. **Tooltip wording (low, review #4).** Change the legacy sentence to: "A PIN set by an older version needs âœ“ once; after that it unlocks automatically." Done when: harness/test reads the new text.
5. **Help image (low, review #5).** Copy the new Security â€º Lock shot into help with `npm run help:shot -- planning/app/shots/ux-login-keypad-security-lock-switch-mirage-1366.png docs/help/settings/images/security-lock-pin-keypad.png` and reference it next to the auto-unlock text in docs/help/settings/accessibility.md (and the security help page if one exists). Done when: help.test.ts passes and the image is referenced.
6. Re-shoot Mirage, Light, High contrast (and every other theme for the Lock tab: pink, gray, studio, hardware â€” all-themes gate), Read every new shot, report table element | review | now | fixed. Status done; no second UIREVIEW (review-loop cap) â€” remaining polish goes to queue-hold.

## Manager decisions (reviewer, already made)
- Switch (not Checkbox) for both rows: design-system README:49 says immediate settings use Switch.
- Shared Switch visuals are not changed in this task (shared component used everywhere; separate queue-hold item if needed).
- No change to where the setting is stored, its default (ON), or the keypad behaviour; âœ“ stays visible in both modes.
