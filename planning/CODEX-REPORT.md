# CODEX-REPORT: UX-login-keypad-iphone-style

Agent: claude-opus
Result: done
Full report: planning/reports/UX-login-keypad-iphone-style.md

Journey: login (launch picker → profile → unlock) passes in the real app, 10/10 checks (`node planning/app/checks/ux-login-keypad.mjs`).
- Launch picker: tiles only + "Sign in with username and password" pill (existing hidden-profile route); picker window 820×620 so it is visible.
- After a profile click: avatar + name, PIN dots, round semi-opaque keypad with no card, pill buttons. In-session lock: tiles first, keypad after the own tile.
- Tests: typecheck clean; new/targeted tests pass; full suite 1 unrelated failure (encoderGolden after b1b07edb AV1, queued in lane B 3481a00c); build OK.
- Follow-up: planning/queue/3495b1-UIREVIEW-UX-login-keypad-iphone-style.md.
