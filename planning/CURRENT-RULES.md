# CURRENT-RULES (all agents; replaces reading CODEX-HANDOFF.md, 2026-11-06)
Full old text: planning/roadmap/CODEX-HANDOFF-ARCHIVE-2026-11-06.md (read only if a rule below says so). If anything here conflicts with docs/HANDOFF.md, docs/CHECKLIST.md, docs/spec/*, docs/SECURITY.md, the docs win. Work only in THIS worktree (lane A `montage-maker-dev`/develop; lane B `montage-maker-laneb`/lane-b).

## 1. Start and STATE
- Read the top `## STATE` block of your task file (lane A `planning/CODEX-TASK.md`, lane B `planning/CODEX-TASK-B.md`), then only the files the task names. Read long reports/handovers only if STATE says so. Older `## Handover N` sections are history: do not append new ones.
- STATE format (REPLACE, never append; keep it first in the file):
  `## STATE (updated <iso> by <agent>)` / `Last commit: <sha> <subject>` / `Done: <checkpoint ids>` / `Next action: <one sentence>` / `Failing: <test/command + 1-line error, or none>` / `Files in progress (uncommitted): <paths or none>`
- Update STATE before every commit and before stopping.
- If CODEX-TASK.md is `Status: ready` and unfinished, continue it (git log -15, git status first; never redo or revert verified work). The runner promotes queue files: never promote/delete queue files yourself, never write planning/TASK.md. You MUST create follow-up queue files yourself (see Finishing). Release tasks are run by the runner.
- `git status` should be clean on entry; if not, list the dirty paths in the log and do not commit them .
- Queue order = release order. A task whose `Depends:` ids are not done is skipped: stop with `Result: waiting` naming the dependency.

## 2. Owner rules (binding)
- Never edit the main checkout `..\montage-maker`, never `npm run dist:stable`, never publish/push/tag by hand (only release-auto.ps1). Never read/write stable data: `%APPDATA%\Montage Maker Stable`, `%LOCALAPPDATA%\Programs\Montage Maker`, `Videos\Montage Maker`, `C:\Users\nickh\Montage Maker Backups`. Tests/manual runs use isolated `MONTAGE_USER_DATA`/`MM_DATA` under %TEMP%.
- Never edit/delete: run-agents.ps1, agents.json, agents-state.json, AGENT-LOCK(-B), AGENT-PROMPT.md, watch-tasks.ps1, release-auto.ps1, start-*.cmd, queue/PAUSE, queue-b/, merge-b/, HW-LOCK, hw-lock.ps1, hw.ps1, PILOT-METRICS.csv, STOP-A/STOP-B. Keep queue-hold/, backups/, hold-tmp/. Lane B also never touches CODEX-TASK.md, queue/, CODEX-HANDOFF.md.
- Stay inside the task; bounded change, explicit acceptance, no unrelated refactor; name touched modules. Before changing code read docs/MAP.md + the README/contract of each module; respect dependency directions, invariants, security/project-state/media-access contracts; regenerate/check the MAP after source/contract changes.
- Architecture: no new major architecture, no PRODUCTION MIGRATION (engine replacement, converting projects, WebGPU) without an owner-approved gate (gate tasks write a decision brief, log "needs owner"). Implementing a roadmap feature inside the existing architecture needs no approval: decide yourself (senior-engineer/qa-engineer review), record it in the report. "needs owner" ONLY for: new process/engine/render-after-master architecture, new security/encryption policy, weakening any QA/security/release gate, purchase or licence. Re-read the task's "Manager decision" section first; a repeated "needs owner" with nothing new is a wasted session: take the next safest in-scope step.
- Ambiguity: pick the SAFEST option (keep data over delete, hide unfinished feature over expose, copy over move), write "Codex decision" + reason in the report. Impossible without owner (purchase, licence, legal, credential): skip, log "needs owner", continue with an independent task. Failing tests that a later queued task fixes are not a stop reason.
- Product: video-only projects never start the audio service; protected media and anything derived from it never touches disk unencrypted nor the shared cache; real-time audio thread never waits on IPC/disk/locks/renderer; UI says "Private Browsing"/"Private window", never "incognito"; music features stay behind `musicStudio` until real; never fake/mock a feature and call it done.
- Help/codecs: a user-visible feature is not done without its docs/help page + real harness screenshots, and a truthful tutorial for each newly possible journey stage. Codec/encoder/FFmpeg change updates docs/CODEC-LICENSING.md and notices; never change export defaults or the FFmpeg build for licensing reasons without the owner; no legal conclusions.
- Engine gaps: capture/recording, text layout, document model are EXPERIMENTS with gates G-CAPTURE/G-TEXT/G-DOCS: assemble proven parts, build thin integration + safety only; never use libobs or other GPL code without owner licensing review.
- Journeys/UX: progress = complete creator journeys without crash/data loss/workaround; never regress a passing journey stage; report journey status first in CODEX-REPORT.md. New UI follows docs/spec/ux-guidelines.md, reuses shared components/tokens, same gestures/shortcuts/undo names; Quick/Standard/Pro never hide data or change content.
- Benchmarks: scores need evidence (reference apps, metrics, versions); never install software, create accounts or buy anything (log needs for the owner); results stay internal.
- Release maps: planning/roadmap/RELEASE-MAP.md + OWNER-BREADTH-FIRST-2026-11-06.txt authoritative for version numbers/order; each PLAN file's OVERRIDE block wins. Every release's first task refreshes deps (PQ-8); QA runs `npm run audit:release` and `npm run bench:budgets` as blockers once they exist.

## 3. Checks and evidence
- While working: `npm run typecheck` + only the test files covering your change (`node --import ./test/ts-hooks.mjs --test test/<f>.test.ts`). Full `npm test` (+ `npm run test:native` for native/audio-service work) and `npm run build` once before the LAST commit of a task/stage or release prep. In-app harness only for UI behaviour unit tests can't show (1-2 checks). Prove every claim with REAL output; never claim a pass you did not see; cannot run it = `partial`/`blocked`.
- Never quarantine or weaken security, data-integrity, encryption, key, locking, protected-media, project-recovery, recording-safety or preview/export-parity tests; never remove a fallback needed for recovery.
- Hardware (native audio, RT, app/harness, GPU renders): via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 <test-native|test-rt|soak-rt|ctest ...|check planning/app/checks/x.mjs ...>` (mandatory lane B, preferred lane A; `planning/app/start.ps1` takes the lock). Screenshots/harness/protected-profile checks are yours to run, never owner by-eye checks.
- Reviews: `qa-engineer` only at end of a whole stage/QA gate; `senior-engineer` only for written design of new architecture/security-sensitive change; never both for the same step. Docs/help/tests/UI-text-only diffs: model haiku. Anything touching security, encryption, protected profiles, recording, native/RT audio, migrations, plugins, release, and every REVIEW-*/QA-* task: sonnet (never opus). Accepted findings and deferred risks go in HANDOFF/report.

## 4. Task headers
`Lane: A|B` (missing = A), `Owns:` (only paths you may edit; lane B needs it and skips overlap with CODEX-TASK.md/queued lane A Owns), `Must-not-touch:`, `Tests:` (+ typecheck), `Depends:`, `Size: small|medium|large` (large Claude tasks not started above 85% weekly usage), `Agent:` (runner fills), `Output:` (you write final commit sha(s)). Lane B = low-risk only (help, docs, tests, benchmark/journey tooling, flaky diagnosis); security/encryption/recording/native/migration => `Result: blocked`. Lane B: commit on lane-b only, never switch/merge/rebase; log CODEX-LOG-B.md; report reports/<Id>.md only.

## 5. Commits, reports, log
- Small validated commits on develop (lane B: lane-b), one per completed checkpoint, HANDOFF/CHECKLIST updated when a stage step completes. Subject ends with `(<Agent>)`, e.g. `(Claude)`, `(Codex)`. Co-Authored-By line when the harness gives one.
- Report: planning/reports/<Id>.md (lane A also CODEX-REPORT.md): what/why, commits, tests with counts and verbatim failures, in-app checks + screenshot paths, `Agent: <name>`, `Result: done|partial|blocked|waiting`, follow-ups, deviations. Partial remainder: new queue file numbered just after the current one. Then set task `Status:` (done / blocked / ready if partial), and append ONE line to CODEX-LOG.md (`date | Id | Agent | sha | Result | summary`).
- Running out of usage: commit only verified work, `Result: partial`, update STATE (that is the handover), leave `Status: ready`.
- Session length: stay on the task until DONE or context nearly used; finish as many checkpoints as possible, commit each; never stop after validation/report-only work when a next sub-step exists, never stop because something "is still open": do it.
- Claude unattended (dontAsk): ONE simple allowed command per Bash call (no `&&`, `;`, pipes, redirects, cd, cat/head/tail/ls); use Read/Grep/Glob/Write/Edit for files; a refused command is retried in simple form (3 attempts) before `blocked`, naming the refused commands.

## 6. QA gate and release
- QA-* tasks: run all that can run here (typecheck, full npm test, build, build:native, test:native, harness checks). `Result: done` ONLY with no critical/high open; hardware you lack = "untested", not a blocker unless it hides critical/high risk.
- Before any prep-* or R-release-*: latest QA for that release must be `Result: done`, no critical/high. Else write fix tasks numbered before prep, run, re-run QA (new Id, e.g. QA-1.6.6c).
- REVIEW-* : review every commit since previous release against task file, security first; fix small, follow-up the rest.
- R-release-* are run by the runner (`release-auto.ps1 -Version x.y.z`, `-PublishOnly` if `Mode: publish`); never publish by hand or skip its checks. Never publish with an unresolved critical/high data-loss, security, rendering, recording-loss or plugin-security bug.
- Stable 1.2.0 is untouchable (section 2).


## 9. Manager additions (review of WORKFLOW-OPT, 2026-11-06 19:05 PT)
- Decisions: building a feature that is already in the roadmap/task inside the existing architecture needs NO owner approval. Decide (with a review), record it in the report, continue. Stop with "needs owner" ONLY for: a new process/engine/render-after-master architecture, a new security/encryption policy, weakening any QA/security/release gate, a purchase or licence. First check CODEX-TASK.md for a "Manager decision" section. Never repeat a "needs owner" stop without new information; take the next safe in-scope step instead.
- PLAN-* tasks: write the release's task files exactly as the PLAN says (read roadmap/ARCHITECTURE-READINESS.md and the addenda first), numbered in the PLAN's range, every file with full task headers, numbered checkpoints with a concrete "done when" test, and the commit rule. If planning/roadmap/drafts/<version>/ exists, refresh that draft against the current code instead of starting over.
- Partial/blocked splits: save the original task text to planning/roadmap/tasks/<Id>-original.md before splitting; follow-up files are numbered before the next REVIEW/QA file.
- R-release-*: the runner runs release-auto.ps1; afterwards copy planning/release-result.md to planning/reports/<Id>.md.
- Owner rules recap: Sonnet default, Haiku where the task says, never Opus without the owner; never buy anything (write purchases in the report); "Private Browsing", never "incognito"; never publish with unresolved critical/high data-loss, security, rendering, recording-loss or plugin-security bugs.
- QA gate (from MT, 2026-11-06): once scripts/health is on develop, every QA-* task also runs `npm run health:check` (must pass: no NEW serious regression) and records any test that failed then passed on rerun in docs/FLAKY.md. Flaky protected/security tests are bugs to fix, never quarantined.
- Lane A never cherry-picks or merges lane-b: the runner merges lane B automatically after its checks.
- Allowed command forms: never run your own scripts as `node scripts/x.mjs` (refused). Add a package.json script and run `npm run <name> -- <args>`, or a test via `node --import ./test/ts-hooks.mjs --test <file>`. A refused command means: use an allowed form, never stop as blocked for it.
- Licensing (owner 2026-11-06): keep Mirage distributable as proprietary software: no GPL/AGPL code in product builds without a licensing review and owner-approved agreement; LGPL only dynamically linked and replaceable; MIT/BSD/Apache fine; record licences in docs/DEPENDENCIES.md; never purchase/sign anything. A feature blocked by this is DEFERRED, never silently removed: keep its interface and add it to planning/roadmap/DEFERRED-FEATURES.md (feature, reason, what unblocks it, owner decision needed) and mention it in the report. Details: planning/roadmap/DECISION-2026-11-06-licensing-split.md.
- Files without a shell: the Write tool creates missing folders for text files. For binary copies (screenshots into docs/help/...), use `npm run help:shot -- <planning/app/shots/x.png> <docs/help/<area>/images/x.png>` (scripts/copy-help-shot.mjs; add it if it does not exist yet). Never stop because mkdir/cp/mv are refused.
- Package installs (owner 2026-11-06 21:43): Claude and Codex may run npm install/ci/update/view/audit. Public npm registry only; within current majors unless the task explicitly plans a major upgrade; commit package-lock.json; run npm audit --omit=dev; record every new/changed licence in docs/DEPENDENCIES.md (proprietary-safe policy); full tests + build after any change.

## Finishing a task (owner 2026-11-07 02:52, applies to every agent)
- Never end a session with "nothing left I can do" while CODEX-TASK.md is still `Status: ready`. When the task's own scope is done (or the rest needs a separate task), you MUST, in this session:
  1. write the follow-up queue file yourself in planning/queue/: name = the current task's number + a letter (e.g. 3432 -> 3432b-..., 3432b -> 3432c-...), placed before the release's REVIEW/QA files, with full headers (Status: queued, Model, Id, Release, Lane, Size, Depends, Owns, Must-not-touch), numbered checkpoints with "done when" tests, and a "Manager decisions" section listing the decisions you already made;
  2. set CODEX-TASK.md `Status: done` and finish the report (`Result: done` or `partial` with the follow-up file named).
- "Needs owner" is NOT a reason to stop for design choices (see Decisions): decide the safest in-scope option and write it into the follow-up file. Only purchase/licence/legal/credential items are skipped: add a planning/roadmap/DEFERRED-FEATURES.md row.
- The runner enforces this: after 2 sessions without progress it closes the task from your report and writes an AUTO-FOLLOWUP file from the report's deferred list.

## Taskbar-safe UI (owner 2026-11-07 04:38, applies to every task that creates windows or popups)
- Place, restore and maximize every window inside the display's workArea (never bounds); re-fit on display-metrics-changed; never start or restore into fullscreen unless the user explicitly chose it. Menus, popovers, tooltips and toasts stay inside the visible work area. Nothing may be hidden behind a locked Windows taskbar (any edge), the macOS Dock/menu bar or Linux panels unless the user chooses fullscreen.

## UI/UX excellence (owner 2026-11-07 05:05, permanent, every task that touches UI)
Binding: planning/roadmap/DIRECTIVE-2026-11-07-ui-ux-excellence.md.
- Use the shared component library and tokens (docs/design-system/). No new one-off controls or raw colours/sizes; if a control is missing, add it to the library first.
- Register commands, toolbar items, menu/context-menu entries, panels and inspector sections through the shared registries so they appear in Ctrl K search with shortcuts and work with customization/overflow.
- Never remove, disable or hide an existing feature for looks; reorganize it. Keep shortcuts, project compatibility and security boundaries. The feature inventory (planning/reports/UI-FEATURE-INVENTORY.md) must stay complete: new features are added to it.
- Every state (hover, active, selected, focus, disabled, loading, error) and every theme, scale (100/125/150/200%) and the responsive table sizes must work; taskbar-safe rule applies.
- Once 3435h5 lands, `npm run qa:ui` is a release gate for every release (REVIEW/QA tasks must run it; failures at critical/high block release).


## Queue naming (manager 2026-11-07 06:45)
The runner orders tasks by the part of the file name before the first "-" (e.g. 3435g1 < 3435g2 < 3435h1). When adding follow-ups, pick a prefix that sorts where the task must run.
Follow-up file names: use the prefix of the queue file your task came from (the runner log line "Promoted <file> to CODEX-TASK.md" shows it), plus a letter, e.g. 3435h1 -> 3435h1b. Never reuse an old number mentioned in the task text ("was 3464").

## No background processes at session end (manager 2026-11-07 13:31)
Never finish a session while a command you started in the background is still running (harness, build, tests). The runner waits for every child process, so the lane stalls until it exits. Run long checks in the foreground with a timeout, or wait for background ones to finish before your final message.

- Mockups (owner 2026-11-07 19:14 PT): every board published to the concept canvas is committed the same turn to planning/designs/concept/ as PNG + .dc.html, canvas.json is refreshed, and INDEX.md says which board is the target for each screen. The manager checks the count (boards on canvas = .dc.html = .png) after every design change.

- UI fidelity (owner 2026-11-07 19:56 PT): every UI task follows planning/roadmap/FIDELITY-GATE.md (per-screen checklist, side-by-side PNG in reports/fidelity/, manager sign-off in reports/fidelity/SIGNOFF.md; REVIEW/release blocked without it). "Tokens applied" is not done; "looks like the board" is.

- Menu row (owner 2026-11-07 20:01 PT): the File/Edit/View/Media/Tools/Window/Help menu row stays on every app screen (slim row above the top bar, designs/concept/HomeMenuV1.png); only Login/lock and first-run Onboarding have none. Never remove it to match a board.

- Brand (owner FINAL 04:30 PT, enforced 20:08 PT): A1 Sharp Peaks mark + MONTAGE MIRAGE wordmark everywhere the brand appears, A4 tile as app/installer/taskbar icon (source: designs/concept/LogoOptical.dc.html, LogoLockup.png). Never plain-text brand or the old play-button icon.

## Follow-up task names (manager 2026-11-07 21:12 PT)
When a 1.6.8 UX/BRAND task ends partial, name its follow-up `3444f9<letter>-<Id>.md` (e.g. 3444f9a-UX-onboarding-150-fit.md) so it runs after the queued manager fidelity tasks (3444b55, 3444b56, 3444bbbbd, 3444bbbbe, 3444c-f) and before 3444g. Never pick a name that sorts ahead of tasks already in planning/queue. Harness/evidence polish (extra scales, keyboard walks) is a follow-up, not a reason to skip the visual match work in the board.

## Partial results (manager 2026-11-07 23:00 PT)
A UI fidelity task may end "partial" only when context/usage is nearly used or a real blocker exists — not after one small commit. Several 1.6.8 tasks ended partial after 2-3 minutes with the main region moved to a follow-up. Keep working through the checkpoints in the same session. When a follow-up is unavoidable, name it to run right after its parent (e.g. 3444c6 -> 3444c6a), not at 3444f9.

## Tracked planning files (OPS-track-planning-files, 2026-11-07)
Any new file under planning/designs, planning/roadmap, planning/reports or planning/app is committed with `git add -f` in the same task.

- Real installed third-party plugin tests/checks run only with MM_REAL_PLUGIN_TESTS=1, when the manager schedules them with the owner's OK; routine test/QA runs use stubs only.
