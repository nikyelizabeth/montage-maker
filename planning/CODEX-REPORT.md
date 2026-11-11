# CODEX-REPORT: FIX-UX-login-keypad-auto-unlock-setting-review

Agent: claude-opus
Result: done
Full report: planning/reports/FIX-UX-login-keypad-auto-unlock-setting-review.md

Journey: no journey stage changed. Settings › Security › Lock uses one control type, and the keypad and lock behaviour are unchanged. Harness 39/39. Full npm test: 3687 tests, 3684 pass, 0 fail, 3 skipped. Build OK.

- cp1 "Lock when the window is minimized" is now the shared Switch (testId lock-on-minimize); it saves true, then false (harness)
- cp2 both switches are explained by the shared Tooltip on hover and keyboard focus; no title= (unit test + focus shot)
- cp3 Switch OFF track contrast -> planning/queue-hold/UI-switch-off-contrast.md (shared component not restyled)
- cp4 new legacy-PIN wording in the tooltip
- cp5 help image security-lock-pin-keypad.png in settings/accessibility.md
- cp6 Lock tab shot and read in all 7 themes
