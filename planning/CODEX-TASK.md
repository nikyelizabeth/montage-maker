## STATE (updated 2026-11-12 by Claude)
Last commit: (this commit) Architecture: GATE-DATA decision brief (Claude)
Done: brief written at docs/roadmap/GATE-DATA-decision-brief.md (incomplete evidence, needs owner)
Next action: none; refresh brief after E01/F04/F05/T01 run in 1.6.13
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: GATE-DATA
Kind: decision

## Goal

Write a decision brief only for adoption of data engine for new data. Dependencies: E01,F04,F05,T01 in planning/roadmap/ARCHITECTURE-PROGRAMME.md. If evidence is unavailable, report incomplete evidence; do not fabricate it or approve adoption. Read target architecture and relevant ADRs. Include current baseline, demonstrated limitation, measured benefit, reproducible commands/fixtures/hardware, correctness/performance/resource results, S1â€“S3 security/recovery evidence, migration/rollback, remaining risks and a bounded recommended scope.

No production writes, switching defaults, existing-project conversion, removing fallbacks, dependency purchases or release publication. Log **needs owner** and stop this dependent line until an explicit gate/scope/evidence owner approval is recorded. Generic architecture approval or a flag is insufficient. Continue independent queued work under autonomy rules; do not stop the whole queue. Dependent tasks must check this recorded decision themselves. G-DATA and G-MIGRATE are separate.

Commit reviewable docs brief on develop after appropriate document checks with subject "Architecture: GATE-DATA decision brief (Codex)"; update report/task/log. Never self-approve.
