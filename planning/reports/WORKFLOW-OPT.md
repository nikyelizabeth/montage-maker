# WORKFLOW-OPT report
Task: WORKFLOW-OPT (planning/WORKFLOW-OPT.md) · Agent: Claude (workflow builder) · Result: partial (see Deviations)

## Files changed (planning/ only; nothing else touched, no runner started/stopped)
- NEW planning/CURRENT-RULES.md (about 10 KB, sections 1-6; target was <= 6 KB, see Deviations).
- NEW planning/roadmap/CODEX-HANDOFF-ARCHIVE-2026-11-06.md: full old CODEX-HANDOFF.md re-written verbatim (also serves as the backup of the old file).
- CHANGED planning/CODEX-HANDOFF.md: now a 7-line pointer.
- CHANGED planning/AGENT-PROMPT.md: about 1.8 KB; backup planning/AGENT-PROMPT.md.bak-wfopt (verbatim old content).
- CHANGED planning/PILOT-METRICS.md: "Baseline 2026-11-06" section + daily-summary recipe (PILOT-METRICS.csv untouched).
- NEW this report; one line in CODEX-LOG.md.
- Not changed: CODEX-TASK.md / CODEX-TASK-B.md (live, runner-owned): STATE block is defined in CURRENT-RULES section 1; the first agent session adds it to the top of each file. CLAUDE.md and .claude/commands/next.md are repo files (outside planning/), unchanged; their rules are mirrored in CURRENT-RULES.

## Rule mapping (old file -> where it lives now)
HANDOFF = old CODEX-HANDOFF.md, AP = old AGENT-PROMPT.md, CL = CLAUDE.md, NX = next.md. CR = CURRENT-RULES.md.
| Old rule | Now |
|---|---|
| HANDOFF Hard rules: stop by Fri 3:45 PM / watcher resumes 4 PM | Dropped: time window passed; pause/Codex-cover situation over |
| never edit main checkout, no dist:stable, no hand publish/push/tag | CR 2 |
| never edit watch-tasks/release-auto/start-watcher/PAUSE | CR 2 (merged with AP rule 7 list) |
| "superseded by OWNER OVERRIDE" bullet | Dropped (meta) |
| keep queue-hold, backups, hold-tmp | CR 2 |
| product rules (video-only, protected media, RT thread, Private Browsing wording, musicStudio flag, no fakes) | CR 2 "Product" |
| isolated data MONTAGE_USER_DATA/MM_DATA | CR 2 |
| AUTONOMY: keep working/no waiting between tasks | CR 5 session length (time-box dropped) |
| AUTONOMY: partial -> new queue file after current | CR 5 |
| AUTONOMY: safest option, "Codex decision" | CR 2 Ambiguity |
| AUTONOMY: impossible without owner -> log needs owner, continue | CR 2 Ambiguity |
| AUTONOMY: failing tests fixed by later task not a stop | CR 2 Ambiguity |
| AUTONOMY: QA gate hard rule | CR 6 |
| AUTONOMY: only stop at 3:45 PM or broken tooling | Dropped (time passed); broken tooling -> blocked rule CR 3 |
| MULTI-AGENT TEAM (runner, suffix, Handover section, never edit runner files) | CR 1, 2, 5; Handover section replaced by STATE (CR 1) |
| HELP AND CODECS | CR 2 Help/codecs |
| ENGINE GAPS (G-CAPTURE/TEXT/DOCS, no libobs/GPL) | CR 2 Engine gaps (addendum path in archive) |
| CREATOR JOURNEYS | CR 2 Journeys/UX |
| QUALITY BENCHMARKS | CR 2 Benchmarks |
| UX SYSTEM | CR 2 Journeys/UX (UX-7..12 list shortened, in archive + addendum) |
| MAINTAINABILITY (MT/DR/IR, quote real output, never quarantine, keep recovery fallbacks) | CR 2, 3 |
| ARCHITECTURE GOVERNANCE | CR 2 Architecture |
| BEFORE CHANGING CODE | CR 2 (read MAP/contracts) |
| TARGET ARCHITECTURE / production migration gate | CR 2 Architecture (path in archive) |
| BREADTH-FIRST ORDER, RELEASE MAP, RELEASE ORDER | CR 2 Release maps (specific version lists dropped; authoritative files named) |
| RELEASE HYGIENE (PQ-8, audit:release, bench:budgets) | CR 2 Release maps |
| OWNER OVERRIDE: run all task kinds; implementation tasks | CR 1, 5 |
| OVERRIDE: PLAN-* tasks (write task files per PLAN, read readiness+addenda, commit rule, numbering) | PARTIAL: only implied by CR 4 headers; not restated. The PLAN file itself says it; archive has the text |
| OVERRIDE: partial/blocked handling, save original to roadmap/tasks/<Id>-original.md, never weaken security | CR 2 (no weakening), CR 5 (remainder file); the `-original.md` copy step is archive-only |
| OVERRIDE: REVIEW-* | CR 6 |
| OVERRIDE: QA-* | CR 6 |
| OVERRIDE: QA GATE | CR 6 |
| OVERRIDE: prep-* tasks | CR 6 (gate) ; "as written" needs no rule |
| OVERRIDE: R-release-* via release-auto.ps1, log read, copy release-result.md to reports/<Id>.md | CR 6 (runner runs it); release-result copy step archive-only |
| OVERRIDE: never publish with critical/high bug | CR 6 |
| OVERRIDE: Model: lines ignored | Dropped (runner handles model routing) |
| IMPORTANT use CODEX-TASK.md, never TASK.md; reports to reports/<Id>.md | CR 1, 5 |
| Cleanup before 3390 (styles.css patch, .vscode) | Dropped: done 2026-11-05 |
| Current state (1.6.5/1.6.6 notes, 3390-3394, native 37/37, etc.) | Dropped: history |
| Read first (CLAUDE.md, next.md, addendum ARCH) | Dropped as a rule; CR header + AP point at CR; CL is loaded automatically |
| Task headers (Lane/Owns/Must-not-touch/Tests/Depends/Size/Agent/Output) + hw.ps1 | CR 4, 3 |
| Loop steps 1-7 | CR 1 (pick/continue), 5 (commits, report, status, log), 6 |
| If stuck -> Result: blocked | CR 3 (cannot run => blocked), CR 2 |
| AP 1 read HANDOFF | AP 1 now reads CR |
| AP 2 ONE task / continue ready / don't promote | CR 1, AP 3 |
| AP 3 commit suffix + Agent: name | CR 5, AP 4 |
| AP 4 prove claims | CR 3, AP 5 |
| AP 5 out of usage -> partial + Handover | CR 5 (STATE replaces Handover) |
| AP 6 stay in task; Claude/Codex never hand on; do own design review; weak agents may block | CR 2 (bounded, review rules). PARTIAL: "strongest agents never hand a task on" and "Cursor/Antigravity/local models may block as beyond them" are not restated; CR 4 lane B low-risk-only rule covers weak agents |
| AP 7 never-edit list | CR 2 |
| AP 8 task headers | CR 4 |
| AP 9 hardware rule | CR 3 |
| AP Claude Code unattended command rules | CR 5 (condensed; allowed-command examples dropped) |
| AP Lane B section | CR 4 + AP 6 (junction note, harness port 9478, haiku note dropped) |
| AP Decisions (17:45) | CR 2 Architecture |
| AP Session length (18:15) | CR 5; screenshots/harness are yours: CR 3 |
| AP Review cost (18:50) | CR 3 Reviews |
| CL Authority order (HANDOFF, CHECKLIST, specs, SECURITY, decisions doc) | CR header |
| CL never touch stable 1.2.0 + data folders | CR 2 |
| CL small validated commits, one per step, HANDOFF/CHECKLIST in the commit | CR 5 |
| CL keep usage low / don't start new Phase D | Dropped as redundant with CR 5/1 (no new work unless task); CL itself still loads |
| CL review agents rules (senior-engineer / qa-engineer) | CR 3 Reviews (once-per-design, tight brief dropped to CL) |
| CL Planning in Claude chat / TASK.md watcher | Dropped (replaced by CODEX-TASK flow) |
| CL Checks minimal | CR 3 |
| CL EN-2 (read MAP/contracts) | CR 2 |
| CL MT-5 AI change discipline | CR 2, 3, 5 |
| CL UX guidelines / HD-1/2 help+screenshots | CR 2 |
| NX read TASK.md ready; follow CLAUDE.md; stop on conflict | CR 1; (TASK.md flow dropped) |
| NX in-app checks yourself with isolated instance | CR 3 (planning/app/README path not restated) |
| NX report format (Task/Result/Changes/Commits/Checks/...) | CR 5 (shortened list; REPORT.md/TASK.md legacy flow dropped) |
| NX unattended single-command rules, refused command retry | CR 5 |

Items that are NOT fully restated (all remain in the archive or the files named): PLAN-task procedure, `roadmap/tasks/<Id>-original.md` copy, release-result.md copy, "strongest agents never hand on", UX-7..12 titles, version-number lists. Manager should confirm these are acceptable, or tell me to add one line each to CURRENT-RULES.

## Baseline (task 3)
In planning/PILOT-METRICS.md. Window only 17:27-18:49 on Nov 6; lane A 28 sessions / 22 commits / 7.1% no-progress / 2.16 min mean; lane B 12 sessions / 75% no-progress (all 8 qwen+ollama sessions fail). Hand-counted; no gains claimed.

## Parse-check
No .ps1 file was created or modified (planning/run-agents.ps1, release-auto.ps1, watch scripts untouched), so planning/parse-check.ps1 was not needed and not run.

## Deviations
- Shell (Bash) was refused in this session, so: no file sizes were measured (sizes above are estimates from content length), the archive was re-written via the Write tool instead of `Move-Item` (content copied from the Read output; please diff it against git history/backups if byte-identity matters), and PILOT metrics were counted by hand, not by script.
- CURRENT-RULES.md is larger than the 6 KB target (estimated about 10 KB, still about a quarter of the ~37 KB previously read). Cutting to 6 KB would drop binding rules; manager decides.
- Result is partial for those reasons; no rule was knowingly dropped except as listed above.
- Task 4 (critical path, Depends skip, Result: waiting) is in CR 1; no runner change made.
