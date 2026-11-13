# CODEX-REPORT: UI-builtin-fx-editors-cp3
Agent: claude-opus
Result: done (cp1-cp4); shared popover/menu-focus defects + Edit-menu row + user preset rename/delete/export in follow-up planning/queue/3499uhc-FIX-popover-ui-scale-menu-focus-fx-menu.md

Journey status: Music Studio J1 mixing: built-in effect editors usable from the mixer (EQ curve, compressor, presets, A/B, bypass, automation lane); tutorial step "Add an EQ to a vocal". No passing journey stage regressed.

- cp1: InsertStrip mounted by MX5c with the project sampleRate; stale add-menu helpers removed; mounted-strip knob test (one gesture = one undo step).
- cp2: Ctrl K Open effect editor / Bypass effect / Save effect preset… / Compare A/B (fx/fxFocus.ts), command map, tiers, inventory.
- cp3: harness shots of the EQ + compressor editors in 7 themes at 1366x768 and 1440x900 (+150 %), keyboard walk, menus; EQ editor now one band per row.
- cp4: docs/help/music/effects.md + 2 real shots, links, presets.md corrected, tutorial step.
- Tests: full npm test 4685 tests, 4679 pass, 0 fail, 6 skipped; typecheck + build ok; boundaries ratchet ok; MAP regenerated.
- Found (shared, outside Owns): popovers misplaced under the 125/150 % UI scale (usePopoverPlace ignores the root zoom), keyboard-opened menus do not take focus -> 3499uhc.
Details: planning/reports/UI-builtin-fx-editors-cp3.md
Note: untracked `test/j2kProbe.scratch.test.ts` and the dirty planning files from entry are not mine; left alone.
