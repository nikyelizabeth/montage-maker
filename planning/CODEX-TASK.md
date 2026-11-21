## STATE (updated 2026-11-20 by claude)
Last commit: (this commit) PLAN-1.8.7b queue files for slices B, C, D
Done: checkpoints 1-5 (slice B 5099a-r, slice C 5100a-o, slice D 5101a-n incl. AE-2 g1-g3; REPORT.md coverage; numbering and Depends checks)
Next action: none for PLAN-1.8.7b. Planner: assign R-release-B/C/D versions, move REVIEW/QA gates if wanted, write release gates 5113-5117.
Failing: none
Files in progress (uncommitted): planning/CODEX-LOG.md (other agents' 4 lines are uncommitted; not committed by this task)

# Task: PLAN 1.8.7 follow-up - write queue files for slices B, C, D (PLAN-1.8.7 remainder)

Status: done
Model: haiku
Id: PLAN-1.8.7b
Release: 1.8.7
Lane: A
Size: medium
Depends: none
Owns: planning/queue/ (new task files only), planning/queue-hold/ (new gate files only), planning/reports/, planning/REPORT.md
Must-not-touch: product code, src/, native/, test/, docs/ (planning only), stable checkout/data, runner/release scripts, agents.json, queue files that already exist (do not rename or delete), queue/PAUSE
Tests: none (planning-only task; no product tests required by the PLAN)
Output: list of new task files, REPORT.md coverage table, updated report

Preservation: source of the remaining scope: planning/roadmap/drafts/1.8.7/508019-... through 508064-... plus 00-overview.md, source-ledger.md, validation.txt, task-index.json.

## Context
Slice A was written by PLAN-1.8.7 (planning/reports/PLAN-1.8.7.md): queue files 5082-5096 (feature + hygiene + review + QA) and queue-hold 5097-prep-A, 5098-R-release-A. Read that report first. Slices B-D still need queue files. The slice split is in planning/roadmap/drafts/1.8.7/00-overview.md ('Proposed split').

## Numbered checkpoints
1. Slice B (instruments + launcher, drafts 508018-508028 plus 508029/30/31/32/33/34/35 hygiene and gates). Write queue files numbered 5099 onward with letters where needed (e.g. 5099a) so they sort after slice A's 5098 and before the 1.8.8 PLAN at 5120. Use the same header format as planning/queue/5084-delay-reverb.md (Status: queued, Model, Id, Release: 1.8.7, Lane, Size, Depends, Owns, Must-not-touch, Tests, Output, numbered checkpoints with done-when, Manager decisions). Gate files for slice B go to planning/queue-hold/. Done when each draft in slice B has a queue file and the Depends chain links to slice A's last ids.
2. Slice C (vocal + scoring + tempo ramps; drafts 508036-508050). Same rules. Done when every slice C draft has a queue file.
3. Slice D (DAW import + AE-2 conditional; drafts 508051-508064). AE-2 tasks: write the decision/classify/preprocess files, but mark any file whose GO evidence is missing as `Status: queued` with a first checkpoint "record explicit deferral" (planning/reports/PROTO-adaptive-audio-scheduling.md is absent at this baseline). Do not invent a GO. Done when every slice D draft has a queue file or an explicit deferral line.
4. Write planning/REPORT.md: one table of every queue file for 1.8.7 and the feature-inventory rows it covers (MS-1..MS-12, SW-5, AE-2, I04, T03). Done when every MS row and SW-5 has at least one task.
5. Check numbering: no duplicate prefixes against planning/queue/ and planning/queue-hold/ (use a grep for the prefix). Done when the check output is quoted in the report.

## Manager decisions
- Do not promote anything: write queue files only with Status: queued; the runner promotes.
- Model rules: sonnet for native/RT, security, encryption, migrations and release gates; haiku for docs/help/mechanical tasks; never opus.
- Keep every draft's binding acceptance by pointing to its draft file lines, as slice A does.
- Owner rules apply: no purchases, no GPL product dependency, no public release, no Stable 1.2.0 touch, tests never read planning/.
- No "Manager stop" section exists in planning/CODEX-TASK.md at the time of writing, so follow-up queue files are allowed.
