# CODEX-REPORT: FIX-UX-login-keypad-iphone-style-review

Agent: claude-opus
Result: done
Full report: planning/reports/FIX-UX-login-keypad-iphone-style-review.md

Journey: unlock (picker → profile click → keypad → wrong PIN → retry) passing, behaviour unchanged.
Fixed: wrong-PIN message between dots and keypad; dots focus ring only after Tab; "Other profiles" vs "Switch user / Home"; all 7 themes shot and readable; ✓ glyph size; keypad hover border.
Tests: typecheck clean; targeted 26/26; harness ux-login-keypad 25/25; full npm test 3641 tests, 3636 pass, 0 fail, 5 skipped; build ok; MAP regenerated.
Follow-ups: planning/queue/3495b1b-UIREVIEW-UX-login-keypad-iphone-style.md (last review, cap); planning/queue/3495b1c-UX-login-keypad-auto-unlock-setting.md (owner auto-unlock setting + PIN length metadata; coordinate with lane B 3481a13c).
