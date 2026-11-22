## STATE (updated 2026-11-22 by Claude)
Last commit: 9e015ddc2 STAB-health-complexity: split audioProtocol.requiredVersion (applyOp split committed right after)
Done: requiredVersion split, applyOp split (2 of ≤5)
Next action: run queue file 1500z2bb for SplitView / JobRow / renderBatch.
Failing: none
Files in progress (uncommitted): none of mine (other dirty paths pre-existed)

# Task

Status: partial
Id: STAB-health-complexity
Release: 1.7.4
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: none
Owns: bounded extract/split of **top** high-complexity functions from docs/benchmarks/health-baseline.json (activation picks â‰¤5 ids, starting with SplitView / JobRow / library.applyOp / renderBatch / audioProtocol.requiredVersion if still over threshold); planning/reports/STAB-health-complexity.md; health baseline update only if ratchet allows after real health:check
Must-not-touch: broad refactors outside the â‰¤5 chosen symbols; behaviour changes unrelated to extract; docs/automation/exposed-commands.json; stable checkout/data; weakening health gate
Tests: npm run typecheck; npm run health:check; targeted unit tests for touched modules; full npm test before last commit of this task
Patent: none

# Goal
Cut **health complexity debt** with **bounded** function splits (threshold 40; baseline reports **56** high-complexity functions). Target the worst offenders without changing product behaviour. Do not ratchet the baseline down by deleting measurements â€” only after genuine complexity reduction and green health:check.

# Acceptance
- â‰¤5 functions split/extracted; behaviour preserved (tests prove).
- `npm run health:check` passes with no NEW serious regressions; report quotes before/after complexity for touched ids.
- Full npm test green before last commit (quote counts).
- No feature work folded into the refactor.

# Done when
Report quotes health:check + npm test; Status done.

# Checkpoints
1. Re-read health-baseline.json; pick â‰¤5 ids still â‰¥40. Done when listed in report.
2. Extract/split with tests. Done when typecheck + targeted tests pass.
3. health:check + full npm test; write report.

# Manager rules (1.7.4 Stabilization)
- No new features, no new dependencies, no data-format changes (unless additive fix), no network calls.
- Real hardware checks only when planning/OWNER-PRESENT exists dated today; agents never create OWNER-PRESENT or QUIET.
- Test windows on desktops 2/3/4 only; nothing added to docs/automation/exposed-commands.json; decoy must not reach new channels.
- Do not weaken gates/baselines (health, qa:ui, decoy cap, no-plaintext tests).
- PREP task MUST bump package.json/package-lock.json to 1.7.4.

# Manager decisions
- Cap â‰¤5 functions this release; remainder stays for Stabilization 2 / later debt tasks.
