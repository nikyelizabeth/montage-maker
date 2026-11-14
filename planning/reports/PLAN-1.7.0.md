# PLAN-1.7.0 report

Agent: Claude
Result: done
Journey status: planning only; no app stage newly passing. Draft still targets J2 (screen+camera+mic recording -> Library -> Video) and J7 (document -> teleprompter -> local rehearsal). Public broadcast stays in 1.7.1.

## What and why
Task: write the 1.7.0 Live Studio task files (override range 4305-4340, gates 4345/4347/4348/4349).

Found: planning/roadmap/drafts/1.7.0/ already holds the full draft (36 tasks 4305-4340, review/QA/prep/release gates, source-acceptance, inventory-acceptance, task-index), written before the 2026-11-12 RELEASE-MAP renumbering. Per CURRENT-RULES (PLAN-*: refresh an existing draft instead of starting over), I refreshed it rather than rewriting it.

Stale references fixed (release numbers only; task scope and acceptance untouched):

| Predecessor | Old draft number | Current RELEASE-MAP |
|---|---|---|
| AI foundation | 1.6.13 | 1.6.16 |
| shared colour | 1.6.14 | 1.6.18 |
| shared effects / brand kit | 1.6.15 | 1.6.19 |
| shared compositing | 1.6.16 | 1.6.20 |
| capture core (G-CAPTURE/I06 writer) | 1.6.17 | 1.6.21 |
| Documents core | 1.6.18 | 1.6.22 |
| immediate predecessor QA | QA-1.6.18 | QA-1.6.22 |

Files changed: 00-overview.md (baseline line, authority line, predecessor list, task table), and Depends/body lines of 4305, 4307, 4309, 4311, 4312, 4313, 4315, 4320, 4326, 4327, 4330, 4333.

## Verification
`Grep 1\.6\.1[3-8]\b|QA-1\.6\.18` over 00-overview.md and 43xx task files returns only intentional hits: the Map-conflict note and the "was 1.6.13" marker in 4307 (see below). No other stale predecessor numbers remain in those files. Source-acceptance/inventory files quote the addenda and were not rewritten (the source text is hash-preserved).

## Conflicts for the manager (not decided here)
1. Shared data/operation contracts: the old draft cited 1.6.13. Current 1.6.13 is Pro DAW editing, and the contracts sit in the Foundations milestone, which is still awaiting owner yes. Marked as "Foundations milestone, awaiting owner" in 4307 and the overview. 1.7.0 cannot start its scene-model step until that is decided.
2. Gate timing rows in RELEASE-MAP.md were not renumbered: "G-TEXT before 1.6.15", "G-CAPTURE before 1.6.17", "G-DOCS before 1.6.18". Those release numbers now mean Music-video tools, Core editing workflow and Colour. The draft keeps each gate as a prerequisite of the release that uses it, and does not reschedule any gate.
3. Queue placement: I did NOT copy the 43xx files into planning/queue. The release order puts 1.7.0 after 1.6.22 (Documents core). Queued files would run before those foundations exist, which breaks "queue order = release order". The draft stays in roadmap/drafts until the manager promotes it, for example after QA-1.6.22 passes.

## Commits
See the commit line in CODEX-LOG (sha recorded there after commit).

## Tests
None run: no code or test changed (planning/markdown only), so npm run typecheck and npm test were not required and were not run.

## Not done / follow-ups
- Refresh of readiness claims against code: the draft's audit (no liveStudio/teleprompter entry point found) was not re-run this session. The release-numbering refresh is complete; a code-level audit belongs to the activation step of 4305 (PQ-8 refresh), per the draft.
- Dirty worktree: planning/CODEX-TASK.md and planning/CODEX-LOG.md have uncommitted changes from other sessions (168 and 6 lines). They were not committed by this task. My STATE/Status and log-line edits to those two files are in the working tree only; the manager should commit them with the owner's pending changes.

Agent: Claude
