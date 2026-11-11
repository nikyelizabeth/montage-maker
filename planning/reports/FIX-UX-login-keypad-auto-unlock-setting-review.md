# FIX-UX-login-keypad-auto-unlock-setting-review

Agent: claude-opus
Result: done

Journey: no journey stage changed or regressed. Settings › Security › Lock now uses one control type; the keypad and lock behave exactly as before (setting, default ON and storage unchanged).

## What / why
Fixes the two medium findings and the low findings from planning/reports/UIREVIEW-UX-login-keypad-auto-unlock-setting.md.
Touched modules: renderer components (SecurityDialog.tsx LockTab only), help docs (settings/accessibility.md + image), tests (a11yKeyboard), harness (ux-login-keypad.mjs), docs/MAP.md (regenerated).

- cp1: "Lock when the window is minimized" is now the shared `Switch` (ui/Toggle.tsx) with `testId="lock-on-minimize"`, same label, still saves through `setToggle({ lockOnMinimize })`. No new `window.api` use (the architectureScaffolding ratchet passes).
- cp2: Both switches are wrapped in the shared `Tooltip` (ui/Popup.tsx). No `title=` is left on these rows. The tooltip opens on hover and on keyboard focus and closes on blur/Esc. Its text lives in exported constants `LOCK_ON_MINIMIZE_TIP` / `AUTO_UNLOCK_PIN_TIP`.
- cp3: The shared Switch is not restyled (Must-not-touch). The OFF track is still faint in Mirage, Studio, Hardware and Gray, so I wrote `planning/queue-hold/UI-switch-off-contrast.md`.
- cp4: The tooltip now reads "… A PIN set by an older version needs ✓ once; after that it unlocks automatically." This is checked by a unit test and by the harness.
- cp5: The new Mirage shot was copied to `docs/help/settings/images/security-lock-pin-keypad.png` (`npm run help:shot`) and is referenced in docs/help/settings/accessibility.md after the auto-unlock text, with one sentence about the two switches. There is no separate security help page under docs/help/settings.
- cp6: The Lock tab was shot in all 7 themes. I read every shot (see table).

## Tests (real output)
- `npm run typecheck`: ok (no errors).
- `node --import ./test/ts-hooks.mjs --test test/a11yKeyboard.test.tsx test/browserLock.test.tsx test/architectureScaffolding.test.ts`: tests 27, pass 27, fail 0. New test: "Security › Lock: both immediate settings are switches; their explanation is a tooltip shown on keyboard focus".
- `test/help.test.ts`: 6/6 pass.
- Full `npm test`: tests 3687, pass 3684, fail 0, skipped 3.
- `npm run build`: ok.
- `node planning/app/checks/ux-login-keypad.mjs`: **RESULT: all 39 passed** (was 32). New lines:
  - both rows are role=switch, class ui-switch, no title=, no checkbox
  - the minimize switch saves lockOnMinimize true, then false
  - real Tab key focus on the PIN-keypad switch shows the tooltip with the new wording, inside the window
  - Lock-tab shots in pink, gray, studio and hardware
- `npm run docs:map`: regenerated (1 line).

## In-app shots (all read)
planning/app/shots/ux-login-keypad-security-lock-switch-{mirage,light,hc,pink,gray,studio,hardware}-1366.png, ux-login-keypad-security-lock-switch-off-mirage-1366.png, ux-login-keypad-security-lock-tooltip-focus-mirage-1366.png.

Side by side (old vs new Mirage): the old shot had a square checkbox above a pink pill switch. The new shot has two switches of the same size and style, with labels aligned at the same x.

| element | review | now | fixed |
|---|---|---|---|
| "Lock when minimized" control (#1, medium) | raw checkbox beside the new Switch | shared Switch, same style as "PIN keypad", label aligned | fixed |
| Switch explanation (#2, medium) | `title=` only, not on keyboard focus | shared Tooltip on hover + keyboard focus (focus ring + tooltip in the shot), no title= | fixed |
| OFF track contrast (#3, low) | faint in dark themes | unchanged (shared component); faint in Mirage/Studio/Hardware/Gray, fine in Light/HC | queue-hold/UI-switch-off-contrast.md |
| Legacy wording (#4, low) | "…works this way after its next unlock" | "…needs ✓ once; after that it unlocks automatically." | fixed |
| Help image (#5, low) | none for the setting | security-lock-pin-keypad.png in accessibility.md | fixed |
| All themes | Mirage/Light/HC only | 7 themes shot and readable; tooltip stays inside the window at 1366 | fixed |

## Deviations / notes
- Tooltip text sits in exported constants in SecurityDialog.tsx so the test can check the exact text.
- No second UIREVIEW (review-loop cap). The remaining polish (Switch OFF contrast) is in queue-hold.
- I did not commit planning files that were already dirty before this session (harness scripts, shots of other tasks).
