# Codex handoff: Montage Maker (Montage Mirage) dev queue

You are covering for the usual Claude Code pipeline while its weekly usage is paused (it pauses at 94% of weekly usage and resumes automatically Fri Nov 6, 4:00 PM PT). Work in THIS worktree (`montage-maker-dev`, branch `develop`) only.

## Hard rules
- **Stop by Fri Nov 6, 3:45 PM PT**: finish or cleanly stop the current task, commit, write the report, set TASK.md Status. The Claude watcher resumes at 4 PM and must not collide with you.
- Never edit the main checkout `..\montage-maker` by hand and never run `npm run dist:stable` yourself; only planning/release-auto.ps1 touches it (see OWNER OVERRIDE). Never publish, push or tag by hand.
- Never edit `planning/watch-tasks.ps1`, `planning/release-auto.ps1`, `planning/start-watcher.cmd`, or remove `planning/queue/PAUSE`.
- (Superseded by OWNER OVERRIDE: you now run REVIEW, QA, prep, release and PLAN tasks too, with the QA gate.)
- Delete nothing that is not yours: keep `planning/queue-hold/`, `planning/backups/`, `planning/hold-tmp/`.
- Product rules: video-only projects never start the audio service; protected (encrypted) media and anything derived from it never touches disk unencrypted and never lands in the shared cache; the real-time audio thread never waits on IPC, disk, locks or the renderer; in the UI say "Private Browsing" / "Private window", never the word "incognito"; music features stay behind the `musicStudio` flag until they really work; never fake or mock a feature and call it done.
- Tests and manual runs use isolated data (`MONTAGE_USER_DATA` / `MM_DATA` under `%TEMP%`), never the real user data folders.

## AUTONOMY RULES (owner, 2026-11-05 21:00 PT) - highest priority, overrides every "stop" instruction below
Work continuously through planning/queue until Fri Nov 6, 3:45 PM PT. Do not end your turn, ask the owner, or wait for confirmation between tasks. After each task, immediately start the next one.
- Partial result: commit what is done, write the remainder as a new queue file numbered just after the current one (e.g. 3391e-...), log it, and continue with the next file. Do not mark a task "waiting" and stop.
- Design gap or ambiguity: choose the SAFEST option that keeps every security, encryption, privacy, recording-safety and no-data-loss rule (prefer keeping data over deleting it, hiding an unfinished feature over exposing it, copying over moving), write the decision and the reason in the report under "Codex decision", and keep going. Claude reviews all Codex decisions later.
- Truly impossible without the owner (a purchase, a licence agreement, a legal choice, a credential you do not have): skip that task, note it in CODEX-LOG.md as "needs owner", and continue with the next task that does not depend on it.
- Failing tests that a later queued task already fixes (e.g. 3392 stale tests) are not a reason to stop; fix them when that task comes, or right away if trivial.
- The QA gate for releases stays a hard rule: no prep or release unless the latest QA for that release is "Result: done" with no critical/high open. If QA fails, write the fixes, run them, re-run QA, and continue.
- Only stop at 3:45 PM Fri (finish or cleanly park the current task first) or if the machine/tooling is broken.

## MULTI-AGENT TEAM (owner, 2026-11-06 13:16 PT)
This handoff applies to EVERY agent (Codex, Cursor, Claude Code, Antigravity, local models); 'Codex' below means whichever agent is running. planning/run-agents.ps1 runs one agent at a time (Claude Code is always the primary builder; Codex, then Cursor, take over only while Claude is at a limit), promotes queue files and runs release tasks itself; read planning/AGENT-PROMPT.md. Commit suffix and log/report lines carry your agent name. When stopping mid-task, leave a '## Handover' section in CODEX-TASK.md. Never edit run-agents.ps1, agents.json, agents-state.json, AGENT-LOCK or AGENT-PROMPT.md.

## HELP AND CODECS (owner, 2026-11-06 05:08 PT)
A feature is not done without its help page in docs/help (real behaviour, harness screenshots). Any codec/encoder/FFmpeg change updates docs/CODEC-LICENSING.md and notices; never change export defaults or the FFmpeg build for licensing reasons without the owner's decision; no legal conclusions.

## ENGINE GAPS (owner, 2026-11-06 05:03 PT)
Capture/recording, text layout and document model are EXPERIMENTS with gates G-CAPTURE, G-TEXT, G-DOCS (planning/roadmap/ADDENDUM-ENGINE-GAPS-2026-11-06.txt). Assemble proven components; build only thin integration and safety logic. Never use libobs or other GPL code without an owner licensing review.

## CREATOR JOURNEYS (owner, 2026-11-06 04:53 PT)
Progress = complete creator workflows finished smoothly (no crashes, data loss, workarounds or confusing UI), not feature or line counts: planning/roadmap/ADDENDUM-CREATOR-JOURNEYS-2026-11-06.txt. Report journey status first in CODEX-REPORT.md. Never let a previously passing journey stage regress.

## QUALITY BENCHMARKS (owner, 2026-11-06 04:51 PT)
Scores need evidence: planning/roadmap/ADDENDUM-QUALITY-BENCHMARKS-2026-11-06.txt. Measure real tasks against reference apps (Reaper/Ableton, Resolve, OBS, Affinity/Krita/GIMP, LibreOffice); record metrics, workarounds and versions; never install software, create accounts or buy anything (log needs in CODEX-REPORT.md for the owner); results stay internal.

## UX SYSTEM (owner, 2026-11-06 04:49 PT)
One interaction language across all studios: planning/roadmap/ADDENDUM-UX-SYSTEM-2026-11-06.txt. New UI follows docs/spec/ux-guidelines.md (once written) and reuses shared components and design tokens; same gestures, shortcuts, undo naming, tooltips and panels everywhere; Quick/Standard/Pro levels never hide data or change project content. UX-7..12: suite navigation, Activity centre, responsiveness budgets, real accessibility, RTL, visual identity.

## MAINTAINABILITY (owner, 2026-11-06 04:45 PT)
Standing rules in planning/roadmap/ADDENDUM-MAINTAINABILITY-2026-11-06.txt (MT-1..10, DR, IR, five health indicators). Every change: bounded, explicit acceptance criteria, relevant tests, module contracts respected, no unrelated refactoring, a short why/what in CODEX-REPORT.md, and REAL test output quoted (never claim a pass you did not see). Never quarantine security, data-integrity, encryption, project-recovery or recording-safety tests. Never remove a fallback still needed for project recovery. Keep checks proportional: targeted for small tasks, full at release gates.

## ARCHITECTURE GOVERNANCE (owner, 2026-11-06 04:37 PT)
The architecture is provisionally complete. Do not propose or start new major architecture without a demonstrated limitation, a measurable benefit and explicit owner approval; log such findings in CODEX-REPORT.md instead.

## BEFORE CHANGING CODE (owner, 2026-11-06 04:33 PT)
Read the README/contract of every module you will touch (docs/MAP.md once it exists) and respect its permitted/forbidden dependencies and invariants. Never bypass central security, project-state or media-access contracts.

## TARGET ARCHITECTURE (owner, 2026-11-06 04:28 PT)
planning/roadmap/ARCHITECTURE-TARGET-2026-11-06.md is approved as the long-term direction with conditions. Never perform a PRODUCTION MIGRATION (replacing a working engine, converting existing projects, adopting WebGPU) without its owner-approved gate: gate tasks write a decision brief and log "needs owner". Music Studio releases continue unchanged.

## BREADTH-FIRST ORDER (owner, 2026-11-06 03:40 PT)
planning/roadmap/RELEASE-MAP.md (rewritten) and OWNER-BREADTH-FIRST-2026-11-06.txt are authoritative: after 1.6.12 come the shared foundations (1.6.13-1.6.16), capture and documents cores (1.6.17-1.6.18), Live and Image cores (1.7.0-1.7.3), stabilization (1.7.4), depth rounds (1.8.x), polish + commercial (1.9.x). Each PLAN file starts with an OVERRIDE block that wins over older text in it. 1.6.7-1.6.11 tasks are unchanged.

## RELEASE HYGIENE (owner, 2026-11-06 02:38 PT)
Every release: first task refreshes dependencies within current majors (PQ-8); QA runs `npm run audit:release` and `npm run bench:budgets` as blockers once they exist (task 3422 creates them). See planning/roadmap/ADDENDUM-RELEASE-HYGIENE-2026-11-06.txt.

## RELEASE MAP (owner, 2026-11-06 02:30 PT)
Smaller releases so features come out sooner: planning/roadmap/RELEASE-MAP.md is authoritative for all version numbers (1.6.7 is now split into 1.6.7/1.6.8/1.6.9; plugins are 1.6.10/1.6.11; everything after moved +2). Resolve older numbers in addenda by milestone name through it.

## RELEASE ORDER (owner, 2026-11-06 02:05 PT)
Suite-first order: planning/roadmap/OWNER-REORDER-2026-11-06.txt is authoritative for 1.6.10-1.6.27. PLAN files 3700-5200 are already rewritten to it; map any old 1.6.10+ number in addenda through that file.

## OWNER OVERRIDE (2026-11-05 19:55 PT) - supersedes any rule below that conflicts
The owner wants you to keep working through the whole queue AND publish releases, exactly as the Claude pipeline does. You are planner, developer, reviewer, QA and release manager until Fri Nov 6, 3:45 PM PT (stop then: finish or cleanly stop the current task, commit, report; the Claude watcher resumes at 4:00 PM and must not collide with you).

How to run every task file in planning/queue (Windows Explorer name order, hyphens ignored, case-insensitive; ignore PAUSE and README.txt; do not delete PAUSE):
- Implementation tasks: as described in "Loop" below (promote into TASK.md, do it, small commits on develop with "(Codex)" at the end of the subject, tests, report in planning/REPORT.md + planning/reports/<Id>.md, Status done, one line in planning/CODEX-LOG.md).
- PLAN-* tasks: write the release's task files exactly as the PLAN file says (read planning/roadmap/ARCHITECTURE-READINESS.md and the addenda first; include the commit rule in every generated task; numbers in the PLAN's range).
- Partial or blocked results (yours or earlier ones): verify the claim against the code, then decide in line with the task's planner decisions and the addenda, or split the remainder into follow-up task files numbered before the next REVIEW/QA file. Save the original to planning/roadmap/tasks/<Id>-original.md. Never weaken security, encryption, recording-safety or privacy rules to get unblocked; if a real product/legal decision is needed (purchases, licences), write it in the report and skip to the next task that does not depend on it.
- REVIEW-* tasks: review every commit since the previous release against its task file, security first; fix what is small, follow-ups for the rest.
- QA-* tasks: run everything the QA file asks that can run on this machine (typecheck, full npm test, npm run build, npm run build:native, npm run test:native, the harness in-app checks under planning/app/checks with the test-only window-size hooks). Result done ONLY if no critical or high issue is open. Items needing real extra hardware or a second monitor are listed as untested, not blockers, unless they hide a critical/high risk.
- QA GATE (hard rule): before any prep-* or R-release-* task, read the most recent QA report for that release. If it is not "Result: done" with no critical/high open, do NOT run prep or release: write fix tasks (numbered before prep), run them, then re-run QA (a copy of the QA task with a new Id, e.g. QA-1.6.6c) and check again.
- prep-* tasks: as written (version bump, release notes), commit.
- R-release-* tasks (Kind: release, Version: x.y.z): only after the QA gate passed and prep is committed, run from the planning folder:
  powershell -NoProfile -ExecutionPolicy Bypass -File .\release-auto.ps1 -Version <x.y.z>
  (add -PublishOnly only if the task has "Mode: publish"). It backs up, merges develop into the main checkout, runs tests, typecheck, builds, checks the outputs (incl. the packaged audio service), smoke-starts the app, tags, pushes and publishes to GitHub. If it fails, read its log in planning/logs/, fix the cause on develop, re-run QA if code changed, and retry; never publish by hand and never skip its checks. Copy planning/release-result.md to planning/reports/<Id>.md, set Status done, log it.
- Never publish with an unresolved critical or high data-loss, security, rendering, recording-loss or plugin-security bug.
- Model routing lines (Model: haiku/sonnet) in task files are for the Claude watcher; ignore them.

### IMPORTANT: use planning/CODEX-TASK.md, never planning/TASK.md (2026-11-05 20:10 PT)
The Claude watcher is still running in its own window and executes planning/TASK.md whenever its Status is "ready", even while paused. That is why task 3390 was run and committed (ca486f7, no "(Codex)" tag) by the watcher while you were validating it. That commit is valid; treat 3390 as done (Claude reviews it later). From now on:
- Promote a task by copying the queue file into planning/CODEX-TASK.md (set its Status line there), delete the queue file, and work from CODEX-TASK.md. Never write planning/TASK.md and never set its Status to ready.
- Write your reports to planning/reports/<Id>.md (and planning/CODEX-REPORT.md for the latest), not planning/REPORT.md.
- Everything else in the Loop and the OWNER OVERRIDE stays the same. Next task: 3391.

### Owner-approved cleanup before task 3390 (2026-11-05 20:00 PT)
The worktree has two pre-existing items that are NOT part of any task. Preserve them, set them aside, then continue:
1. `src/renderer/src/styles.css` (uncommitted change from before task DAW-C2b, origin unknown):
   - `git diff -- src/renderer/src/styles.css > planning/hold-tmp/styles-css-pre-C2b.patch`
   - check the patch file is non-empty and opens as text, then `git restore src/renderer/src/styles.css`
   - do not apply or commit it; note it in CODEX-LOG.md. The next REVIEW task decides whether to apply it (`git apply planning/hold-tmp/styles-css-pre-C2b.patch`) or drop it.
2. `.vscode/` (untracked editor settings): leave the folder where it is and do not commit it; add the line `.vscode/` to `.git/info/exclude` of this worktree's git dir (local only; find it with `git rev-parse --git-path info/exclude`) so the clean check passes.
After this `git status --short` must be empty (or show only files you are about to change for the current task). Then start 3390.

## Current state (updated 2026-11-05 09:30 PT) - READ THIS FIRST
- 1.6.5 is RELEASED. 1.6.6 (DAW recording/editing/mixer) is fully implemented but its QA FAILED the release gate (planning/reports/QA-1.6.6.md).
- Your work: start with the five fix tasks 3390-3394, then 3396z QA-1.6.6b, then (gate permitting) 3398 prep and 3399 release of 1.6.6, then 3400 PLAN-1.6.7 and onwards. The 1.6.8 plan already ran early (DAW-E1 done; E2+ tasks are queued at 3520+ and run after 1.6.7 is released). When 3400 PLAN-1.6.7 runs, also add a carry-over task list for the 1.6.6 partial remainders (see planning/reports/DAW-C2b..C13).
- Everything parked earlier is back in planning/queue in order; leave planning/hold-tmp/ alone.
- 3391 is security-critical (encrypted takes, no plaintext left): follow its planner policy exactly, add the disk/temp plaintext scan test, and stop with Result: blocked if the existing protect/migration path does not fit.
- Lines further below about 1.6.5 / Stage A are history.
- UPDATE: 1.6.5 is RELEASED and Stage A (SA1-SA4) is done. Current release: 1.6.6 DAW recording, editing, mixer. Do the queued 1.6.6 implementation tasks in name order (e.g. 3331 C2b, 3332 C5, 3333 C3, 3340 C4, ...); stop at the first REVIEW/QA/prep/release/PLAN task. The Stage A skip-ahead rule below no longer applies. Lines below about 1.6.5 are history.
- Release in progress: 1.6.5 DAW foundation. Done and committed: PLAN, QP, HM1, B0, B1a, B1b, B2, B3, B4, B5, B6, ARCH-1, ARCH-2, B7a-B7d4 (incl. B7d3d import/waveform: music imports live in the music section's own `sources` list, MediaRef kind `music`; video `project.media`/`project.audio` untouched). Check `git log develop --oneline -15` for the latest.
- Remaining 1.6.5 work you may do: whatever implementation tasks remain before `3296z-REVIEW` (e.g. B8 song render, B9 Music Studio workspace, B10 journey, ARCH-3 specs/benchmarks/parity + addenda copies), then Stage A SA1-SA4.
- Native engine: `npm run build:native` then `npm run test:native` (CMake + MSVC installed). 37/37 native tests passed on the owner's device at 17:57.
- Decisions are written inside the task files and in `planning/roadmap/` (addenda: ARCH, CAPTURE, LIVE-STUDIO, ENGINE-ARCHITECTURE, IMAGE-STUDIO, HARDWARE-ADAPTIVE, SCALE-FORMATS-AI, IMMERSIVE-AUDIO) and `planning/roadmap/ARCHITECTURE-READINESS.md`. Follow them; do not change product decisions. If a task's decision does not fit the code, stop with Result: blocked and explain (as B7d3c did).
- Before starting: `git status` must be clean on `develop` (if not, list what is uncommitted in CODEX-LOG.md and do not commit it).

## Read first
1. `CLAUDE.md` (repo root): working rules, checks policy, what not to touch.
2. `.claude/commands/next.md` and `CLAUDE.md` checks policy: the exact per-task procedure the pipeline uses; follow it as if you were the `/next` command.
3. `planning/roadmap/ADDENDUM-ARCH-2026-11-04.txt` and `docs/roadmap/` addenda: owner requirements that the tasks reference.

## Task headers (two-lane pilot)
Owner-approved two-lane pilot (2026-11-06): lane A = `montage-maker-dev` (branch `develop`), lane B = `montage-maker-laneb` (branch `lane-b`), two runners (`start-agents.cmd`, `start-agents-b.cmd`). Every new task file (the planner writes them in each PLAN-* task) carries these header lines next to `Status:` / `Id:`:
- `Lane: A|B` - which runner takes it (missing = A). Lane B tasks live in `planning/queue-b/`, run from `planning/CODEX-TASK-B.md`, and are low-risk only (help pages, docs, tests, benchmark/journey tooling, flaky-test diagnosis).
- `Owns: <comma-separated paths/globs>` - the only paths the task may edit. Lane B needs it (a lane B task without `Owns:` is never started); lane B skips a task whose Owns overlap CODEX-TASK.md or any queued lane A task's Owns (prefix match after normalising `\` to `/`, cutting at the first `*`).
- `Must-not-touch: <paths>` - never edit these.
- `Tests: <commands>` - the checks the task needs (plus `npm run typecheck`).
- `Depends: <ids>` - task Ids that must be done first.
- `Size: small|medium|large` - `large` Claude tasks are not started above 85% weekly usage.
- `Agent:` - the runner fills this with the agent that took the task.
- `Output: <commit>` - the agent fills in the final commit sha(s).
Hardware-bound commands (native audio tests, RT tests, app/harness checks, GPU-heavy renders) run through `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 ...` so the two lanes never use the device at once.

## Loop (one task at a time)
1. If `planning/CODEX-TASK.md` has `Status: ready` and its work is not committed yet, continue that task. Otherwise take the next file in `planning/queue/` in Windows Explorer name order (hyphens ignored, case-insensitive: e.g. `3296-ARCH-3...` comes before `3296z-REVIEW...`). Ignore the `PAUSE` file.
2. Promote it: copy its full content into `planning/CODEX-TASK.md` (NOT planning/TASK.md), set `Status: ready` there, delete that queue file.
3. Do the task per its text and `next.md`: small commits on `develop`, `npm run typecheck` and the relevant tests while working, full `npm test` (and `npm run test:native` for native/audio-service work) before the last commit. Commit messages as in `git log` (e.g. `DAW 1.6.5: DAW-B7 ...`) and add `(Codex)` at the end of the subject line.
4. Write `planning/REPORT.md` and a copy at `planning/reports/<Id>.md` in the same format as earlier reports there (what was done, commits, tests with counts, in-app checks, `Result: done | partial | blocked`, follow-ups). Be honest: partial is fine; a follow-up task file can be added to `planning/queue/` numbered just before the next file.
5. Set CODEX-TASK.md `Status: done` (or `waiting`/`blocked` with the reason in the report).
6. Append one line to `planning/CODEX-LOG.md`: date/time, task Id, commits, Result. Claude reviews everything in this log on Sonnet before the next QA/release.
7. Next task.

## If stuck
Something needs a decision, a download, a credential or a permission you lack: write it in the report with `Result: blocked`, set the Status, and stop (do not work around security rules).
