# Task

Status: done
Model: haiku
Id: CHORE-commit-stray-worktree-changes
Release: 1.6.9
Lane: A
Size: small
Depends: none
Owns: scripts/qa-ui/control-allowlist.json, any uncommitted non-planning file left by earlier Browser tasks (commit only; no edits)
Must-not-touch: everything else

# Goal
Manager 2026-11-09 01:00: lane-b integration (develop + lane B) fails `npm test` "controls: â€¦ src/renderer/src/components/BrowserSecurity.tsx: 4 raw controls, allowed 0", while this worktree's scripts/qa-ui/control-allowlist.json HAS "BrowserSecurity.tsx": 4. Likely the allowlist (or other files) were changed by a Browser task but never committed.
1. `git status` and `git diff --stat` (outside planning/). List every uncommitted non-planning file in the report.
2. For scripts/qa-ui/control-allowlist.json: if uncommitted, check with `git log -3 -- src/renderer/src/components/BrowserSecurity.tsx` that the 4 raw controls are the Browser task's intended ones (its report says why), then run `node --import ./test/ts-hooks.mjs --test test/ui/qaUi.test.ts` and commit the allowlist with "chore: commit Browser security control allowlist entry (Claude)".
3. Any OTHER uncommitted non-planning files: do NOT commit blindly â€” list them with `git diff` summaries in the report for the manager.
Report in planning/reports/.
