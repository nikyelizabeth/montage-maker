# CODEX-REPORT — TEST-windows-background-and-desktop2
Agent: claude-opus
Result: done

Journey status: no creator journey changed (test infrastructure only, behind test hooks).

Full report: planning/reports/TEST-windows-background-and-desktop2.md

Summary: quiet test modes no longer activate windows via maximize() (work-area bounds + showInactive) or first-run fullscreen; Page.bringToFront in checks only in foreground mode; new default MM_TEST_WINDOW_MODE=desktop moves each test window to another virtual desktop (lane A→2, B→3, other→4, MM_TEST_DESKTOP override, never the owner's current one, else background + Win+Ctrl+D hint) with the documented IVirtualDesktopManager in the main process (koffi, MIT, devDependency). Proof: test-window-desktop check pass (moved to Desktop 2, steal 0, 181 KB shot), qa:ui --only=1366x768@100 PASS 202/0 (moved 3, steal 0), unit 7/7, typecheck + build ok. Full npm test 4295/4299 pass, 1 fail = native rtEngine flood timing check (pre-existing, timer-resolution dependent, untouched code; follow-up for the manager in the report).

Manager: copy into CURRENT-RULES: "Never set MM_TEST_WINDOW_MODE=foreground by hand; only the real-input checks listed in docs/TESTING-WINDOWS.md (browser-real-clicks.mjs) use it. Default is `desktop` (lane A → Desktop 2, B → 3, other → 4; MM_TEST_DESKTOP=<n> overrides)."
