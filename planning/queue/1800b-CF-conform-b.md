# Task

Status: queued
Id: CF-conform-b
Release: 1.8.2
Lane: A
Model: sonnet
Agents: claude
Size: large
Overlap-ok: yes
Depends: CF-conform
Owns: src/main/ingest/conform*.ts; renderer Media > Conform to originals dialog (new); commands conform.*; test/ingest-conform*.test.ts; planning/reports/CF-conform.md; planning/app/checks/ one harness; planning/app/shots/cf-conform-*
Must-not-touch: slow-mo src/shared/montage/conform.ts; docs/help (lane B); docs/automation/exposed-commands.json; stable data; runner; deleting source media
Tests: npm run typecheck; targeted ingest-conform tests; harness match, apply, mismatch report; full npm test + build before final
Patent: none

# Goal
Finish CF-conform on top of the committed pure matcher `src/shared/ingest/conform.ts`.

# Checkpoints
1. Main: scan a folder into `ConformCandidate[]` (name, size, sha256, probe reel/tc via `parseReelTc`); apply `ConformPlan.apply` as one undoable project transaction; protected projects stay encrypted. Done when a test with a temp folder shows apply + undo.
2. Dialog Media > Conform to originals + Ctrl K command `conform.*`; report lists reasons. Done when harness shows match, apply, mismatch report in Quick/Standard/Pro (screenshots).
3. Typecheck, targeted tests, full npm test + build, commit; close PF2-3 ledger gap.

# Manager decisions
- Matcher semantics are fixed (hash, reel+TC, name; refuse ambiguous/missing/mismatch). Never delete source media.
