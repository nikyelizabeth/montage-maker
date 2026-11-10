# 05 — Claude Ultra + Cursor Ultra division of labour (PROPOSAL)

## 1. What was inspected (not assumed)

- `planning/agents.json`:
  - Lane A order: claude → codex → cursor.
  - Lane B order: cursor → claude → antigravity → qwen → ollama → codex.
  - Claude runs `claude -p --permission-mode dontAsk` with explicit allow and deny lists. The deny list covers push, reset, checkout, switch, merge, rebase, tag, branch, rm, `dist:stable`, WebFetch and WebSearch.
  - Weekly cap is 0.94.
  - `claude-opus` is used only where a task names it.
- **Permission asymmetry (risk)**:
  - Codex runs with `sandbox_mode=danger-full-access`.
  - Cursor runs with `agent -p --force --trust`, with no deny list.
  - Antigravity runs with `--skip-permissions`.
  - Only Claude is technically prevented from pushing, tagging or deleting. For the others, the rules are text the model may or may not follow.
- **Usage pools are separate**:
  - 3.2-day window: lane A (Claude) had 0 usage-limit events.
  - Lane B had 22: Antigravity 19, Codex 2, Cursor 1.
  - `agents-state.json` tracks a per-agent cooldown. There is no shared pool.
  - Weekly limit percentages for Claude are not exposed in files beyond the cap setting, so **real headroom on either plan is unmeasured**. Recommendation: log each session's reported usage to `PILOT-METRICS.csv` (it already has the columns for result; add `usage_pct` where the CLI reports it).
- **Demonstrated strengths from logs**:
  - Claude: lane A delivered the integrated native real-time, DAW, security and UI-fidelity work.
  - Cursor: in its short lane-B tenure, finished 5 of 7 tasks (legal docs, FFmpeg build scripts, the 3514q report). Those stayed un-integrated for long periods because of the merge path, not because of quality.
  - Local models (qwen, ollama) are disabled; they cannot drive tools.

## 2. Division of responsibilities

| Work type | Primary | Model | Reviewer |
|---|---|---|---|
| Architecture/ADR, security, crypto/keyring, protected media, project format/migrations, updater/identity | Claude | Opus for the design, Sonnet for the implementation | `senior-engineer` (Sonnet) once per design |
| Native audio / real-time / audio service | Claude | Opus | Real-time soak evidence plus an Opus review |
| Integration review of every Cursor PR touching `src/main`, `src/shared` or `native` | Claude | Sonnet | — |
| Release QA gate (QA-*), REVIEW-* | Claude | Sonnet (the rule already says never Opus) | — |
| Well-scoped features inside an existing contract (renderer UI, panels, inspector) | **Cursor** | Cursor default | Claude Sonnet PR review; UIREVIEW for UI |
| UI fidelity/mockup matching | Claude Opus *or* Cursor, with UIREVIEW | — | UIREVIEW (Opus) |
| Tests, regression fixes, journey harness scripts, CI workflows, qa:ui sharding | **Cursor** | — | CI green is the review; Claude Haiku spot-check |
| Docs, help, tutorials, localization, string externalization | **Cursor** (or Claude Haiku) | — | Haiku |
| Research/planning | **Restricted**: only when a milestone needs it, and capped (09 §5) | Sonnet | Owner |

**Rule**: one subsystem has one active writer. Ownership comes from `docs/MAP.md` modules and a CODEOWNERS file (06). A task's `Owns:` must sit inside one module group, or carry explicit coordination by naming the other active task.

## 3. Shared task handoff specification (one format for Claude, Cursor and GitHub issues)

It is the existing queue-file header, made complete and machine-checkable. The same fields go into the GitHub issue form (06):

```
Id: <stable id, e.g. MM-3462i>        Milestone: M0..M6    Release: <public semver or internal 1.6.x>
Objective: <one sentence user-visible outcome>
Agent: claude|claude-opus|cursor       Model: haiku|sonnet|opus|cursor-default
Risk: low|medium|high|critical         Size: S|M|L (L must be split before start)
Owns: <paths/globs; must map to MAP modules>      Must-not-touch: <paths>
Contracts: <docs/MAP module READMEs, specs, ADRs to read — max 5 paths>
Depends: <ids>                          Blocks: <ids>
Acceptance: <numbered, each with a concrete "done when" command or artifact>
Tests: <exact commands>                 Evidence: <artifact paths: test logs, shots, journey json>
Deliverables: <files, PR>               Integration: <merge target, feature flag, migration notes>
Questions/Risks: <open items; "none">
```

- **Validator**: add `npm run task:lint` to reject queue files missing these fields. This is cheap and stops the main source of partials and rework.
- **Context budget**: `Contracts:` is capped at 5 paths. Agents read STATE and those paths only. CURRENT-RULES gets split into an always-read core of ≤60 lines plus topic files referenced by the task (09 §5).

## 4. Parallelism rules

- At most **2 concurrent writers** (lane A and lane B) on one PC until hosted CI carries the test load (07, 08). A 3rd lane only after CI runs on hosted runners and conflicts are below 5 per week.
- Parallel only when `Owns:` sets are disjoint **and** neither task touches the serialized areas (04 §3).
- **Cursor works on short-lived branches → PR → CI → merge**, instead of the long-lived `lane-b` squash branch. This removes the main conflict generator (06, 08).
- Real-time soaks and qa:ui full matrices are **machine-exclusive jobs** scheduled by the runner, not run inside agent sessions.

## 5. Model economy

| Use | Model |
|---|---|
| Mechanical (renames, help, baselines with a stated cause) | Haiku / Cursor default |
| Default build and review | Sonnet |
| Only native/RT, security design, hardest UI fidelity, programme-level planning | Opus |

- **No duplicate reviews**: `senior-engineer` before design *or* `qa-engineer` at stage end, never both (already a rule; keep it).
- **No research without a decision it feeds**: each RESEARCH/PLAN task must name the decision and its owner.

## 6. Benefit, cost, risk, impact

- **Benefit**: it removes about 70 % of lane-B waiting (PR flow instead of squash rebase). It stops planning sprawl. It closes the permission gap.
- **Cost**: about 1 week of workflow changes (06, 08, 09). Cursor/Codex permission wrappers.
- **Risk**: CI needs pushes to GitHub, and today the rule is no push. That is an owner decision (O-6), scoped to feature branches with no tag or release rights.
- **Impact on 1.0**: it is the main enabler of the delivery-speed gains in 00. It is not on the critical path itself.
