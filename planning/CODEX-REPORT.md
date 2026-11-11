# CODEX-REPORT: UIREVIEW-UX-login-keypad-auto-unlock-setting

Agent: claude-opus
Result: done
Verdict: FAIL (2 medium, 3 low)
Full report: planning/reports/UIREVIEW-UX-login-keypad-auto-unlock-setting.md

Journey: unlock journey complete, no regression — `node planning/app/checks/ux-login-keypad.mjs`: RESULT: all 32 passed (28 existing + 4 new Security › Lock checks in Mirage/Light/HC, switch save round-trip OFF→ON).

Medium: (1) Security › Lock mixes a raw checkbox ("Lock when the window is minimized") with the new shared Switch (design-system README:49); (2) the new switch explains itself only via `title=` (README:50 asks for `Tooltip`).
Low: Switch OFF track faint in Mirage (shared component), vague legacy-PIN tooltip sentence, no help image of the settings row.
Fix task: planning/queue/3495b1c1a-FIX-UX-login-keypad-auto-unlock-setting-review.md. No product code changed.
