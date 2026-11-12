# 12 — First execution cycle (about 2 weeks; PROPOSAL)

**Rules for this cycle**:
- Part A needs no structural change and can proceed now under existing rules.
- Part B starts only after the owner approves 00 (or individual decisions O-n).
- No new PLAN or RESEARCH tasks are opened during the cycle, except where a row below names one.

## Part A — proceeds now (existing queue, re-ordered by critical path)

| # | Task | Agent / model | Owns (summary) | Done when |
|---|---|---|---|---|
| A1 | **3462i Combined end-to-end journey** (moved to the front) | claude, Sonnet (Opus if it is native) | `planning/app/checks/*combined*`, fixes in Combined modules | The harness JSON shows pass, or a ranked list of P0 defects exists as issues/queue files |
| A2 | Merge lane-B legal work into develop (3495f1/f2/f3, `docs/legal/*`) | runner (lane-B check) | — | `docs/legal/LEGAL-REVIEW-PACKET.md` exists on develop |
| A3 | Ready 1.6.9 tasks: 3490a–h + 3490z, 3465c/e/f, 3485b, 3495f4 | claude / cursor as queued | as queued | Each task done with evidence |
| A4 | Move 3463, 3464, 3465 and 3465b out of 1.6.9 (3464 autosave/crash recovery becomes M1 P0) | manager | queue | 1.6.9 scope = ready tasks only |
| A5 | 3496 → 3497 → 3498 → 3499: 1.6.9 internal draft | claude Sonnet / runner | as queued | Draft release with the FFmpeg source asset |
| A6 | Owner actions: **O-2** engage a lawyer with the packet; **O-3** start signing procurement | owner | — | Lawyer engaged; signing account requested |

## Part B — after owner approval of 00

| # | Task (new queue file or issue) | Agent / model | Owns | Depends | Done when |
|---|---|---|---|---|---|
| B1 | **CI first run**: enable `ci.yml` for `agent/*` branches; fix failures until Windows and Ubuntu are green | cursor | `.github/workflows/*`, test fixes only | O-6 | Two consecutive green runs on GitHub; run URLs in the report |
| B2 | qa:ui sharding (×4, each ≤ 5 min) usable locally and in CI | cursor | `scripts/qa-ui/*` | — | `npm run qa:ui -- --shard=1/4` … 4/4 in sum equal the full pr matrix's check count (730) |
| B3 | Runner stops committing shared planning files to `lane-b`; screenshots out of the rebase path | claude Sonnet (runner is manager-owned, so this is a manager-approved edit) | `planning/run-agents.ps1` (manager approval) | — | 0 conflicts on `CODEX-TASK.md` or PNGs over 3 days (merge-b logs) |
| B4 | `task:lint` script plus the handoff spec fields (05 §3) | cursor | `scripts/task-lint.mjs`, `package.json` | — | Lint passes on new files and flags 3 known-incomplete samples |
| B5 | RULES-CORE split plus `docs/decisions/` (09 §3), with a mapping table proving no rule was lost | claude Sonnet | `planning/RULES-CORE.md`, `planning/rules/*`, `docs/decisions/*` | — | Mapping table: every CURRENT-RULES line → destination |
| B6 | Updater pre-release filter and same-version compare fix (`src/shared/updates.ts:327,341-345,388`) plus tests | claude Sonnet, senior review | `src/shared/updates.ts`, `test/updates*.test.ts` | O-1 | Tests cover alpha < beta < rc < release on all channels; the existing channels behave the same |
| B7 | Option C identity design doc and `senior-engineer` review (appId, paths, feed, importer, keyring hand-off) | claude Opus | `docs/spec/<date>-mirage-identity.md` | O-1 | Reviewed spec with acceptance tests listed |
| B8 | M1 defect batch 1: transparent-still parity, assistant-chat migration on encryption, `.part` cleanup | claude Sonnet | per defect | — | Regression tests added; issues closed |
| B9 | Archive version-slot PLAN files (13) to `planning/queue-archive/` (copy plus a list for the manager to move) | claude Haiku | `planning/queue-archive/` | owner approval of 13 | Queue holds only M0–M2 tasks |
| B10 | GitHub Project and templates (06) as files plus a settings checklist for the owner | cursor | `.github/ISSUE_TEMPLATE/*`, `.github/pull_request_template.md`, `CODEOWNERS` | O-7 | Files merged; owner checklist in the report |

## Capacity and parallelism

- **Lane A (Claude)**: A1 → A5 → B6/B7/B8, serialized where they touch security or updates.
- **Lane B (Cursor)**: A3 (UX items with Cursor in the Agents line) → B1, B2, B4, B10.
- B3 and B5 are manager-gated.
- **Machine-exclusive**: the 3462i harness and the 1.6.9 QA soak run in quiet windows only.

## Cycle exit (measured)

- 3462i result known.
- 1.6.9 draft released.
- CI green on GitHub twice.
- Lane-B merges ≥ 1 per day with ≤ 5 conflicts per week.
- Legal engaged.
- Signing procurement started.
- Partial rate < 25 % (from 37 %).
