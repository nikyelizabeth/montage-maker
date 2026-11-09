# UX-pin-pad-classic-look-and-auto-enter
Agent: claude-opus
Result: done

Journey status: unlock journey (PIN profile) passing; wrong PIN refused, counted once, entry cleared; password profiles unchanged.

Full report: planning/reports/UX-pin-pad-classic-look-and-auto-enter.md
- PIN profiles: dots that fill per digit (hidden labelled input for keyboard and screen readers, live "n of 4 to 8 digits entered"), opaque token keypad 1-9 / ⌫ / 0 / ✓, no separate Unlock button (old design). Wrong PIN shakes, clears, "Wrong PIN.".
- Auto-enter: not active. The old code never knew the PIN length and the security status does not expose it; per the task, no secret-derived data was added. The rule and tests exist (`pinEntry.ts`); exposing the length is a manager/owner security decision (recommendation: keep Enter/✓).
- npm test 2969 tests, 2968 pass, 0 fail, 1 skipped; build ok; harness ux-login-profile-chooser all PASS; 18 new shots in planning/app/shots/fixtures/login-pin-*.
- UI review queued: planning/queue/3451yh1-UIREVIEW-UX-pin-pad-classic-look-and-auto-enter.md (a file with that name already existed and was overwritten; see report).
