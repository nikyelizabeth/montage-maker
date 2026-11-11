## STATE (updated 2026-11-11 by Claude)
Last commit: (this commit) FIX-QA-1.6.9-qa-ui-source-blockers CP1-4
Done: CP1 (aria-label + CSS initial; axe rows gone), CP2 (top bar fits at 1366@100, 12 rows refreshed), CP3 (design:check 0 excess), CP4 (player reached via nav tab), full npm test 3863 tests / 0 fail
Next action: restore stray baselines (node planning/app/restore-baselines.mjs), run pr matrix without update (run_in_background + wait-qa-ui), fix any remaining row, write report, set Status
Failing: pr matrix earlier had 1 layout row (uiScale 150 needed Accessibility tab; now under Appearance, harness regex fixed, not yet re-run)
Files in progress (uncommitted): test/ui/baselines (stray rewrites from the full --update-baselines run)

# Task

Status: ready
Model: sonnet
Id: FIX-QA-1.6.9-qa-ui-source-blockers
Release: 1.6.9
Lane: A
Size: medium
Depends: FIX-QA-1.6.9-qa-ui-baselines (3497a)
Owns: src/renderer/src/components/AccountMenu.tsx, src/renderer/src/components/HubView.tsx, src/renderer/src/styles.css, src/renderer/src/components/Home*.tsx, scripts/qa-ui, test/ui/baselines, planning/app/checks/qa-ui-harness.mjs, planning/app/checks/lib/fresh.mjs, planning/reports, planning/CODEX-TASK.md
Must-not-touch: src/main, native, docs/SECURITY.md

## Goal
3497a fixed the @150 baselines (cause: OS window frame rounding of the content size; viewport now pinned in fresh.mjs shotNow) and refreshed the deliberate @100 rows. What still blocks QA-1.6.9b is real source work that 3497a could not do (outside its Owns). After this task `npm run qa:ui` (pr matrix) must be PASS with 0 blocking.

## Checkpoints
1. a11y: axe `label-content-name-mismatch` (serious) on `.home-avatar` in EVERY row (the account-menu button in src/renderer/src/components/AccountMenu.tsx: its aria-label does not contain the visible name text "Tester"). Make the accessible name start with / contain the visible label (e.g. "Tester, account menu"), keep the menu behaviour. Done when `npm run qa:ui -- --only=1366x768@100` shows no axe rows.
2. Home header overflow at 1366x768@100: the Home top bar (nav tabs + search + Customize + AI + bell + Help + Lock + avatar) is wider than the window, "Tester" is clipped at the right edge and a horizontal scrollbar appears at the bottom (home, dialog-command-search, settings, profile @1366 in all three themes; see planning/app/shots/qa-ui/home-mirage-1366x768@100.png). Fix the layout (shrink/collapse the search field, or move low-priority buttons into the existing overflow, per the priority-tier rule; never remove a feature). Then refresh ONLY those 12 rows (`home|dialog-command-search|settings|profile` x mirage|light|hc @1366x768@100) with --update-baselines after Reading old and new, and confirm 1920x1080 and @150 still pass.
3. design-tokens lint: `src/renderer/src/components/HubView.tsx` 4 raw colours, `styles.css` 1 raw colour + 3 raw fontSize (allowed 0). Replace with design tokens (do not raise the allowlist).
4. UNTESTED player rows ("surface player not reachable", 3 themes x 2 sizes x 2 scales): make the harness reach the Player page (the dirty working-tree harness already has CLOSE_PLAYER; check whether the palette entry 'Open Media Player' still matches) or record the exact reason.
5. Full `npm test` (CSS change), then the pr matrix: start `npm run qa:ui` with run_in_background and wait with `node planning/app/wait-qa-ui.mjs <ISO start>`; result must be PASS with 0 blocking. Commit.

## Manager decisions
- Deliberate-change rows were already refreshed in 3497a (studio pages, library, convert/split Media tools, jobs, browser, gallery, all @150); the header bell / Help / avatar / Undo-Redo changes are deliberate.
- Never refresh a row to hide an unexplained diff; review-loop cap applies (one UIREVIEW + one fix round).
- Observation for the manager (not a blocker here): every studio status bar now shows the long hint "Notification centre (bell) and Help (?) open as side panels over any studio Â· Esc closes"; CURRENT-RULES says hint lines belong behind "?" or hide after first use.
