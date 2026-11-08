Task: T42-24-ui-build-step-24 (S2 final) · Result: done

Changes:
- `src/renderer/src/App.tsx`: Command Search state resets when the app locks (senior-engineer finding).
- `docs/HANDOFF.md`, `docs/CHECKLIST.md`: S2 recorded; next step returns to AI Enhance.
- `planning/app/checks/t42-24-final.mjs`: performance and visual check script (gitignored).

Commits: "UI: plan task 24: final verification and review (S2)".

Checks: typecheck clean (also after the fix). `npm test` 1520 tests, 1519 pass, 0 fail, 1 skipped (before the small App.tsx fix; `uiSecurity.test.ts` 9/9 after). `npm run build` OK.

Agent findings: senior-engineer: no blockers; applied Command Search closes on lock; deferred Browser host title follows page title, `windows.json` not atomic, preset names plaintext. qa-engineer (thin read): no blockers; gaps: multi-monitor/mixed DPI, 125/150/200 % header scaling, redock state for non-Timeline panels, no test for the lock fix, macOS/Linux.

Deviations / open questions: header 57 px at 1920 (target <= 56) and 85 px at 1280/1100 (known from H10). Lock fix has no unit test or in-app check.

In-app checks (`t42-24-final.mjs`): header heights PASS (shots `planning/app/shots/t42-24-header-*.png`); 13 menus open PASS (`t42-24-menu-file.png`); Command Search 10 ms PASS (`t42-24-command-search.png`); 20 pop-out/dock cycles no DOM/canvas/page growth PASS (`t42-24-after-cycles.png`). Looked at by eye: header-1920, header-1280, command-search, after-cycles.

Manual checks needed: real second monitor / mixed DPI, 125/150/200 % scaling, first-run fullscreen on a new profile, redock keeping zoom/scroll for non-Timeline panels, lock/unlock keeps Command Search closed.
