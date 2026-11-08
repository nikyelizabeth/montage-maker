# PILOT-BUILD report

Agent: Claude | no commit (planning/ is gitignored) | Result: done (not run end to end: no runner was started, per instructions)

## Files changed / created (all under planning/)
- `run-agents.ps1` rewritten as v2 (-Lane A|B, mutex-guarded shared state, busy flags, lane waiting, per-lane files, lane B setup, integration, lane A merge step, STOP-A/B, metrics). `run-agents-v1.ps1` untouched.
- `agents.json`: `lanes`, claude `laneBMaxWeekly` 0.70, `largeTaskWeeklyCap` 0.85, `hw.ps1` allowed.
- `start-agents.cmd` (comments on STOP-A), new `start-agents-b.cmd`.
- `AGENT-PROMPT.md` (rules 7-9, new Lane B section), `CODEX-HANDOFF.md` (section "Task headers (two-lane pilot)"), `MANAGER-HANDOFF.md` (manual worktree fallback).
- `queue-b/`: 1001 HELP-D4-browser-workspace, 1002 HELP-D5-remembered-sessions-and-passwords, 1003 TEST-benchmark-fixtures-selftest, 1004 DOCS-scripts-readme-complete. 3424v5 stays in queue/ (needs the app harness and may touch central autosave).
- `PILOT-METRICS.md` (CSV `PILOT-METRICS.csv` is created by the runner).

## Parse-check output
run-agents.ps1, hw-lock.ps1, hw.ps1, app/start.ps1, app/stop.ps1, parse-check.ps1: all `OK`. Source is ASCII only.

## Deviation from spec
Item B.6 says to append the lane B tools after the `--disallowedTools` list; that would deny them. The runner inserts them before `--disallowedTools` (allowed list).

## Senior-engineer review: findings and fixes
Fixed: approved-then-failed check loop (FAILED file now stops re-run); `Invoke-Logged` 45 min timeout with taskkill and quoted log path; empty/invalid state file no longer crashes; mutex timeout now throws instead of writing unlocked; stale weekly utilisation ignored after its reset time; sensitive-path regex widened (scripts/, .github, planning, package*.json, lint/boundaries, vault/keyring/preload/ipc/session/staging) and re-checked at merge time together with: lane A on develop, READY sha inside lane-b; lane A tasks without `Owns:` count as overlapping everything; `start.ps1 *` pattern.
Deferred (owner/manager to decide):
- No iteration-level try/catch: an unexpected throw ends the runner (lock is removed in `finally`; restart it).
- When lane B holds claude, lane A falls to codex for that time (v1 never did). Lane B uses claude only below 70% weekly and lane B lists it last.
- Rebase/check cycle can restart if develop moves during checks (livelock risk while lane A commits every few minutes); watch `merge-b/` and the `PILOT-METRICS.csv` rows.
- Untested: whether git treats the `planning` junction in laneb as ignored (.gitignore has `planning/`). If lane B logs "tree is dirty" forever, add `planning` to `.git/info/exclude` of the worktree.
- A stale busy flag with a reused PID is possible but unlikely.

## Owner steps
1. Let the current lane A session finish, or create `planning\STOP-A` (v1 ignores it: press Ctrl+C in the runner window; delete `planning\AGENT-LOCK` if it remains).
2. Double-click `planning\start-agents.cmd` (now v2, lane A).
3. Double-click `planning\start-agents-b.cmd` (creates `..\montage-maker-laneb` worktree, junction, `npm ci`, then runs lane B). Manual fallback is in MANAGER-HANDOFF.md.
Stop gracefully with `planning\STOP-A` / `STOP-B`. Metrics: `planning\PILOT-METRICS.csv`.
