# PLAN-full-replanning-program (3495z): Full development replanning

Agent: claude-opus
Lane: A (moved from lane B; `git log develop..lane-b` had no commits for this task)
Result: done (planning deliverables only; awaiting owner approval of 00-EXECUTIVE-SUMMARY.md)

## Journey status

No journey stage was touched; this was planning only.

Baseline recorded in 01:
- J1 stages 1–4 and 8 pass.
- J1 stage 5 and 3462i Combined E2E have not been run.
- J2–J7 have specs only.

## What and why

The owner brief (`planning/replan/BRIEF.md`) asked for 13 deliverables plus an executive summary. All are written in `planning/replan/`:

| File | Content |
|---|---|
| 00-EXECUTIVE-SUMMARY.md | Owner decisions O-1…O-10, the critical path, the throughput verdict, and the 3 recommended changes |
| 01-current-state-audit.md | Verified / built-unverified / planned classification of every studio and subsystem, with citations |
| 02-product-definition.md | 1.0 definition, the 5-class classification, and measurable acceptance criteria |
| 03-roadmap-and-versions.md | Versioning evidence and options A/B/C (recommends C), release types, milestones M0–M6, freeze/RC/go-no-go |
| 04-dependency-sequence.md | Critical path, parallel versus serialized streams, throughput and bottleneck evidence (§9) |
| 05-claude-cursor-strategy.md | Inspected capabilities and permissions, division of labour, handoff spec, model economy |
| 06-github-projects-design.md | Authoritative-state decision, Project fields and views, templates, branch protection, CODEOWNERS draft, agent token scopes |
| 07-cross-platform-hardware-qa.md | Hosted versus physical layers, OS / GPU / audio / display matrices, tester distribution, diagnostics bundle |
| 08-ci-cd-release-architecture.md | PR, nightly, hw-nightly and protected release workflows, signing, channels, staged rollout, minutes budget, transition |
| 09-governance-and-standards.md | Standards mapped to enforcement, Definition of Done, rules split, decision records, planning cap, release scorecard |
| 10-foundational-priorities.md | 3514q summary; before-1.0 versus later; Foundations moved after 1.0 (3514r still pending) |
| 11-risk-register.md | 22 risks with likelihood, impact, evidence, mitigation and owner |
| 12-first-execution-cycle.md | Part A (proceeds now under existing rules) and Part B (after approval), with agents, Owns and done-when |
| 13-cancel-defer-consolidate.md | Defer, cancel/replace, consolidate and move-earlier lists (archive, never delete) |

## Evidence method

- Four read-only Explore sub-agents gathered the evidence, covering versioning/updater, the product audit, roadmap/queue/legal, and throughput/bottlenecks.
- Every claim in the deliverables cites a file:line, a log or a metrics source.
- Limits on that evidence:
  - The sub-agents could not run `git tag`, `git remote` or `git branch`. Tags were read from packed-refs. The planning added on Nov 9 was dated from file times.
  - The throughput window is the 3.2 instrumented days (`PILOT-METRICS.csv`).

## Key findings

1. **Versioning**: an installed 1.6.x rejects 1.0.0. Two checks cause this: `allowDowngrade=false` (`src/main/updates.ts:25`) and the app's own compare (`src/shared/updates.ts:414`). The app's channel filters also reject alpha/beta/rc tags (`:341-345,388`). Projects use integer format versions and do not depend on the app version.
   - Recommendation: Option C, a separate "Montage Mirage" identity at 1.0.0.
2. **Critical path**: the owner and legal actions (lawyer, codec decisions, EULA, signing purchase) are the longest links, together with 3462i. ASIO, plugins and Foundations are not on the path.
3. **Bottleneck**: machine and test contention, cross-lane merging and planning overhead outweigh AI capacity.
   - Lane B merged 2 times against 150 conflicts and 37 failed checks.
   - 37 % of tasks ended partial.
   - About 45–55 % of agent time produced no integrated, tested work.
4. **Permission gap**: Codex runs with `danger-full-access`, and Cursor with `--force --trust`. Only Claude has deny lists (`planning/agents.json`).

## Commits

- `69532b6e`: cp1, files 01–04
- `8f8b2a4b`: cp2, files 05–08
- cp3: files 09–13, 00, this report, and the log (final commit; sha in CODEX-LOG)

## Tests

No product code was changed, so typecheck and npm test were not run (planning/docs-only diff).

## Deviations and decisions

- **Codex decision (no follow-up queue file)**: the task's Must-not-touch forbids queue files other than its own checkpoints. The brief also forbids structural changes until the owner approves 00. The follow-up work is already specified in 12-first-execution-cycle.md:
  - Part A is already queued.
  - Part B becomes queue files or issues only after approval.

  Creating queue files now would pre-empt that approval.
- **Pre-existing dirty paths on entry**, not mine and not committed: `.gitignore`, `docs/DAW-FEATURE-MATRIX.md`, `docs/MAP.md`, `docs/THIRD-PARTY-AUDIO.md`, `planning/CURRENT-RULES.md`, `planning/MANAGER-DECISIONS/G1-studio-framework.md`, `planning/adr/ADR-001-*`, `planning/app/checks/*`, `planning/app/shots/*`, and more.
  `planning/CODEX-TASK.md` was also dirty on entry (runner edits). It was committed together with my STATE updates.

## Not done / follow-ups (after owner approval)

- Owner decisions O-1…O-10 (00).
- Part B of 12 (B1–B10).
- 3514r audio-engine ownership report: lane B is still running it. Its result plugs into 10 §2.
- Measured usage headroom for Claude and Cursor is not available in files. 05 §1 proposes logging it.
