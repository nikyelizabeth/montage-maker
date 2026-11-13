## STATE (updated 2026-11-13 by Claude)
Last commit: see CODEX-LOG GATE-MEDIA line
Done: brief written (docs/spec/2026-11-13-gate-media-decision-brief.md), report planning/reports/GATE-MEDIA.md
Next action: none; needs owner G-MEDIA decision after E02/T02 evidence
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: GATE-MEDIA
Kind: decision

## Goal

Write a decision brief only for replacement of working media paths. Dependencies: E02,T02 in planning/roadmap/ARCHITECTURE-PROGRAMME.md. If evidence is unavailable, report incomplete evidence; do not fabricate it or approve adoption. Read target architecture and relevant ADRs. Include current baseline, demonstrated limitation, measured benefit, reproducible commands/fixtures/hardware, correctness/performance/resource results, S1â€“S3 security/recovery evidence, migration/rollback, remaining risks and a bounded recommended scope.

No production writes, switching defaults, existing-project conversion, removing fallbacks, dependency purchases or release publication. Log **needs owner** and stop this dependent line until an explicit gate/scope/evidence owner approval is recorded. Generic architecture approval or a flag is insufficient. Continue independent queued work under autonomy rules; do not stop the whole queue. Dependent tasks must check this recorded decision themselves. G-DATA and G-MIGRATE are separate.

Commit reviewable docs brief on develop after appropriate document checks with subject "Architecture: GATE-MEDIA decision brief (Codex)"; update report/task/log. Never self-approve.
