# Manager handoff (Claude chat -> new chat), written 2026-11-06 16:40 PT

Read this first in the new chat, then planning/CODEX-HANDOFF.md, roadmap/RELEASE-MAP.md, roadmap/ARCHITECTURE-TARGET-2026-11-06.md.

## Roles
- Claude (chat) = manager: plans queue, writes task files, reviews commits (security first), answers the owner, fixes the runner. Avoid heavy file work in chat (usage).
- Builders run on the owner's PC through planning/run-agents.ps1 (start-agents.cmd): ONE agent at a time, order in agents.json: claude (primary, Sonnet, 94% weekly cap) -> codex -> cursor (not installed yet) -> antigravity/ollama (docs only, disabled). Runner promotes queue -> CODEX-TASK.md, runs Kind: release tasks via release-auto.ps1, cools agents down on usage limits (state in agents-state.json, logs in logs/agents-*.log and logs/agent-<name>-*.log).
- Claude Code runs with dontAsk allow/deny lists (no push/reset/checkout/tag/merge/dist/rm). It must run ONE allowed command per call (AGENT-PROMPT.md section). First real run expected 16:40 PT Fri Nov 6.

## State (16:40 PT Fri Nov 6)
- 1.6.6 published 02:22 PT Nov 6. 1.6.7 (MIDI + synth) in progress: done D0-D3j, D4, D4a, D5, D8, D8a, D8b; current D8c (uncommitted dormant PolySynthSource.h work from Codex in the tree, needs build/test/commit). Queue next: 3417r D9 retry, 3418 CARRY-1, 3419 CARRY-2, 3420 PQ-1, 3421 PQ-2, 3422 PQ-8/9, 3423 RH-1, 3424 MT + v5/v6 harness fixes, 3424y GATE-MIDI-lock, 3425 REVIEW, 3426 QA, 3427 prep, 3428 release. Then 1.6.8 (3430-3448), 1.6.9 (3450-3499 incl. 3461 journeys, 3462 benchmark).
- Codex usage resets Fri 18:30 PT. Tests last: JS 2280 pass/1 skip, native 46/46.
- Known flaky (in 3424): WASAPI device-list native test; audioProtected JS test (never quarantine).

## Owner decisions pending
1. MIDI lock gap in protected profiles (docs/spec/2026-11-06-midi-lock-decision.md): A short save-before-lock (<=250 ms, recommended), B native encrypted buffer (architecture change), C no MIDI recording in protected profiles. Gate task 3424y.
2. Tester group, trademark check, code signing (Trusted Signing ~$10/mo, purchase list), new-feature intake rule, free vs paid (affects codec licensing CL-4).
3. Install for benchmarks: Reaper, Resolve, OBS, Krita, GIMP, LibreOffice, Affinity (needs Canva account), Ableton trial before 1.6.12.
4. Cursor CLI login; DeepSeek access type; multi-lane setup (see below).

## Standing rules (owner)
Autonomous, progress updates in detailed step view + checklist; Sonnet default, never Opus without asking; Claude primary builder; never ask by-eye checks; never publish with unresolved critical/high data-loss/security/rendering/recording-loss/plugin-security bugs; preserve all features; "Private Browsing" never "incognito"; never buy anything (list purchases); architecture changes need limitation + measurable benefit + owner approval.

## Planning added Nov 6 (all in roadmap/)
ADDENDUM-MAINTAINABILITY, -UX-SYSTEM (UX-1..12), -QUALITY-BENCHMARKS, -CREATOR-JOURNEYS, -ENGINE-GAPS (prototypes 3899y0 text, 4099y0 capture, 4199y0 docs), -HELP-AND-CODECS. Docs tasks 3412c-v all done.


## Repo / resume facts (16:55 PT)
- Worktree C:\Users\nickh\Projects\montage-maker-dev (git worktree of ..\montage-maker, gitdir montage-maker/.git/worktrees/montage-maker-dev), branch develop. Latest commits include 515c23f (D8b) and 082bad9 (dormant PolySynthSource checkpoint). git cannot run from the chat VM; read planning/CODEX-LOG.md and reports/ instead, or ask an agent run for `git log`.
- Resume building: double-click planning\start-agents.cmd (Ctrl+C stops; it removes AGENT-LOCK on exit; if a stale AGENT-LOCK remains with no runner open, delete it). Watch planning\logs\agents-YYYYMMDD.log.
- Fixes made 16:30-16:55: runner finds claude.exe (C:\Users\nickh\.local\bin\claude.exe); AGENT-PROMPT tells Claude Code to run one allowed command per call; rule 6 now says Claude/Codex never pass a task to a 'stronger agent' and do required design reviews themselves (senior-engineer/qa-engineer subagents). Claude's cooldown was reset at 16:55. Verify the next claude run makes progress on DAW-D8c.
- Scheduled checks belong to the old chat; the new chat must create its own (every ~2 h + on demand).

## APPROVED: two-lane multi-agent pilot (owner "go" 2026-11-06 16:51 PT, after ChatGPT review)
Principles: Claude is BOTH primary builder and manager (owner has the largest Claude plan): maximise productive Claude coding; other agents add parallel capacity and cover Claude cooldowns; always return Claude to lead when usage is back. Never weaken architecture, QA, security or release gates for speed.
1. Lane B worktree: `git worktree add ..\montage-maker-laneb -b lane-b develop` (run by the owner or an agent run; not from chat). Own node_modules (npm ci), own native build output, own MONTAGE_USER_DATA under %TEMP%, own harness port (MM_CDP_PORT=9478; lane A 9477).
2. Shared hardware lock (planning\HW-LOCK, used by both lanes): app checks/harness, native audio tests (real WASAPI device), GPU-heavy render tests and packaging run one at a time; edits, typecheck, unit tests run in parallel. Ollama models unloaded (ollama stop / OLLAMA_KEEP_ALIVE=0) before GPU or native tests.
3. Task header fields (planner writes them from now on): Lane: A|B, Owns: <modules/paths>, Must-not-touch: <paths>, Tests: <required commands>, Depends: <ids>, Agent: (filled by runner), Output: <commit> (filled by agent). Lane B gets only tasks whose Owns do not overlap any queued/active Lane A task.
4. Runner v2: two runner instances (-Lane A / -Lane B) with separate CODEX-TASK files (CODEX-TASK.md / CODEX-TASK-B.md) and queues (queue/ / queue-b/), shared agents-state.json with per-agent 'busy' flag so one agent never runs in both lanes. Agent order: Lane A claude(sonnet/haiku per task) -> codex -> cursor; Lane B antigravity -> cursor -> codex -> claude-haiku (only when Claude weekly < 70%). When Claude is cooling down the strongest free agent serves Lane A first (critical path wins).
5. Quota rules: Claude stops new LARGE tasks above ~85% weekly (or five_hour status not allowed), keeps the last part for checkpoint/handover; hard stop 94% (existing). Never start a task likely to outrun the window without a recoverable checkpoint (handover section).
6. Integration: Lane B merges into develop only after automated checks (typecheck, targeted + full JS tests, MAP/boundary check) pass on lane-b rebased onto develop; diffs touching security/recording/native/encryption/migrations get a Claude review first. Merges done by a dedicated runner step (git merge is denied to agents), never during a Lane A release gate.
7. Pilot scope (2 weeks): Lane B only low-risk work first: help pages (HD), docs, test additions, benchmark/journey tooling, flaky-test diagnosis. Widen to normal features only if metrics justify.
8. Local AI: Ollama stays disabled until a coding model with >=32K context (e.g. a 14-20B coder model that fits 16 GB VRAM on the RTX 4080; set num_ctx/OLLAMA_CONTEXT_LENGTH) passes a small benchmark task via OpenCode or codex --oss. No DeepSeek API (owner: no API); DeepSeek only as a local model if useful. Ask the owner what 'DeepSeek' he installed.
9. Metrics (planning\PILOT-METRICS.md, per day): accepted tasks per lane, Claude usage used, rework/reverted commits, failed runs, merge conflicts, review overhead, elapsed time per task. Compare with the single-lane baseline (Nov 6: ~25 checkpoint commits/day). Expand concurrency only if accepted throughput rises without more rework.
10. Manager cost: chat check-ins every ~2 h plus on owner request; runner logs are the event source.
Build order for the new chat: (a) task-header fields in the planner/handoff, (b) HW-LOCK in run-agents.ps1, (c) lane parameter + per-lane task/queue files + busy flags, (d) worktree creation command for the owner, (e) move 3-5 low-risk tasks (e.g. help pages for D4/D5, flaky-test diagnosis 3424v5) to queue-b, (f) PILOT-METRICS.md.

### Pilot build status (PILOT-BUILD, 2026-11-06)
Runner v2 (`run-agents.ps1 -Lane A|B`), `start-agents-b.cmd`, queue-b, merge-b, PILOT-METRICS.* built; see `planning/reports/PILOT-BUILD.md` for owner steps. The runner creates the lane B worktree itself; manual fallback (run in montage-maker-dev): `git worktree add ..\montage-maker-laneb -b lane-b develop` (omit `-b lane-b` if the branch already exists), then `cmd /c mklink /J ..\montage-maker-laneb\planning planning` and `npm ci` in montage-maker-laneb.

## Local models available (owner 16:53 PT)
- Ollama on the owner's PC has Llama 3.1 8B (general model, not a coding model; supports long context but Ollama's default context is small, so set num_ctx/OLLAMA_CONTEXT_LENGTH e.g. 16-32K when used). Use it for log/report summaries, flaky-test triage notes, commit-message and help-text drafts. Not for autonomous repo edits. It is not reachable from the chat VM (owner's localhost); it is used by runner/agent harnesses on the PC.
- A coding model (14-20B coder) is still recommended before any local code-editing pilot.

## Status 18:05 PT Fri Nov 6 (written by the old manager chat)
- Runner v2 is live: lane A (start-agents.cmd, AGENT-LOCK "v2 lane A") with Claude building DAW-D8c (checkpoint commits incl. 9781071; reports/DAW-D8c.md); lane B (start-agents-b.cmd) started 17:58 but idle: its tasks (queue-b 1001-1004) only list claude/codex, Claude is busy in lane A and Codex cools until ~18:32. Enable antigravity/cursor in agents.json once tested to give lane B its own worker.
- PILOT-BUILD report: planning/reports/PILOT-BUILD.md (deferred risks: no per-iteration try/catch, rebase livelock risk, laneb planning junction/.git/info/exclude).
- The old chat has one scheduled check at ~19:00 PT that stands down if a new manager chat is doing check-ins. The new manager chat must create its own recurring check-ins (every ~2 h, plus alerts) with send_later/scheduled tasks; nothing from the old chat transfers.

## Manager notes 19:00 PT Nov 6 (new manager chat)
- Owner 18:39/18:48: maximum progress. Claude+Codex run in both lanes (concurrent=true), no lane B throttle; 94% weekly hard stop only. Lane B runs real independent release work with Claude (RH-1, MT moved to queue-b as 0901/0902; originals in planning/moved-to-lane-b/); docs/help go to Antigravity/local models.
- Release boundaries (owner-approved #6): while lane A is in REVIEW/QA/prep/release, the manager queues safe next-release groundwork in queue-b (help, fixtures, plan refresh); lane B commits wait on lane-b (the lane A merge step skips release gates).
- Reviews: haiku subagents for docs/tests/UI-text-only diffs, sonnet for sensitive areas and all gates (AGENT-PROMPT "Review cost").
- Owner put runner shortcuts in the Windows Startup folder. GitHub Actions paused until Nov 7 (owner). Cursor re-test after Nov 18.


## Lane B halted (2026-11-07 09:57 PT)
Lane B runner is stopped with HALT-B. Before restarting: reset the lane-b branch to develop (its 104 commits are planning-only and already present via the shared planning folder), delete planning/merge-b CONFLICT-*/FAILED-* files, and change run-agents.ps1 integration to skip rebase when lane-b changes only planning/ (a rebase in the lane B worktree rewrites the shared planning folder).
