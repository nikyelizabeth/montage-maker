# QA-1.7.4 (Stabilization 1.7.4 gate)

Agent: Claude
Result: partial (no critical/high app defect open; one high qa:ui driver row is environment-blocked by a Bitdefender toast, re-run queued as 1600z2b)

## Commands (all run in lane A worktree, develop @ d52db520f + this task's edits)
| Check | Result (verbatim) |
|---|---|
| `npm run typecheck` | `tsc --noEmit`, no errors (also re-run after the fix below: clean) |
| `npm test` | `ℹ tests 6952 / ℹ pass 6940 / ℹ fail 0 / ℹ cancelled 0 / ℹ skipped 12` |
| `npm run build` | `✓ built in 800ms` (main), `✓ built in 27ms` (preload), `✓ built in 1.37s` (renderer); only the two known INEFFECTIVE_DYNAMIC_IMPORT warnings |
| `npm run health:check` | `11 cycles (baseline 11), 2 boundary violations (baseline 2), 50 high-complexity functions (baseline 56), duplication 0.93% (baseline 0.77%). Health check OK: no new serious regression` |
| `npm run audit:release` | `OK: no high/critical production advisories`; npm audit `{"info":0,"low":1,"moderate":0,"high":0,"critical":0,"total":1}` (the known katex low, deferred to 5225) |
| `npm run bench:budgets` | `25 metrics, 5 unmeasured, 0 warning (warn-only profile), 0 failing` (benches stay unmeasured, as before) |
| `npm run journeys` | `45/45 passed`, `22/22 passed`, `58/58 checks passed`; J1 Musician 5 passing / 5 possible / 8 total (stages 1-4, 8 pass; 5-7 not-yet-available) |
| `npm run docs:map:check` | first run: `docs/MAP.md is stale`; after `npm run docs:map` (5 lines): `docs/MAP.md is current.` |
| `npm run design:check` | first (inside qa:ui): 2 raw colours; after fix: `OK (0 allowlisted raw literal lines in 0 files, none above the allowlist)` |
| `npm run qa:ui` (pr matrix) | `Checks: 731 \| pass 724 \| fail 2 \| untested 5 \| blocking 2` (report planning/reports/qa-ui-1.7.3.md) |
| build:native / test:native | not run: no native source touched since 1.7.3 (git log 6df284307..HEAD shows only TS/UI/docs/planning changes) |

## Findings
1. **FIXED (high, lint)** `design-tokens`: `imageFiltersUi.tsx:48` and `imageRetouchUi.tsx:172` used `var(--border, #444)` (raw colour fallback). Changed to `var(--border)`; `design:check` now OK. Visual effect none (token is always defined).
2. **FIXED (gate hygiene)** `docs/MAP.md` stale; regenerated.
3. **OPEN, environment-blocked (high row, not an app defect)** `driver: browser real OS clicks`. Reproduced standalone (`node planning/app/checks/browser-real-clicks.mjs`, exit 1). All top-level flags true (menusOk, helpOk, pageOk, accountOk, allBmOk, parkedProof, videoOk, comparesOk, shotsOk); only `bookmarkMenus.onBar` is false: the real OS click on "Add to bookmarks bar" misses. Screenshot `planning/app/shots/browser-real-clicks/mirage-1366x768-all-bookmarks-context-menu.png` shows a persistent Bitdefender "Most protection layers are off" toast covering the menu (x949-1350, y285-750). Same cause as FIX-QA-1.6.11-ui-gate / FIX-QA-1.6.12. Owner action: dismiss the toast, then re-run; follow-up 1600z2b queued. It passed in qa-ui-1.7.1 when no toast was present.
4. **Untested (medium)** harness rows login / live / capture / image / documents: "not present in this build" (no command/window/flag), unchanged behaviour.

## Explicit confirmations
- No SW-4 / SW-6 feature landings: `git log 6df284307..HEAD` is STAB-* residue/complexity splits, UIREVIEW reports, lane-b docs/harness; no feature commits.
- `docs/automation/exposed-commands.json`: no change since 1.7.3 (`git diff --stat 6df284307..HEAD`: empty); no growth.
- Decoy deny / no-plaintext tests: included in the green `npm test` (0 fail); nothing quarantined, no gate weakened.
- Baselines: `test/ui/baselines` unchanged since 1.7.3 (empty diff); no baseline refresh in this task.
- FLAKY.md: no fail-then-pass observed (npm test 0 failures; journeys all first-run pass), so no entry added.

## Commits
See CODEX-LOG line; files changed: planning/reports/QA-1.7.4.md, docs/MAP.md, the two image UI tsx files (token fallback), planning/queue/1600z2b-QA-1.7.4-rerun-browser-clicks.md.

## Follow-ups
- 1600z2b: re-run `browser real OS clicks` after the toast is dismissed; PREP-1.7.4 (1600z3) should wait for it.
- Uncommitted pre-existing dirty planning/ files (shots, checks, CODEX-TASK) were not committed by me except this task's own files.
