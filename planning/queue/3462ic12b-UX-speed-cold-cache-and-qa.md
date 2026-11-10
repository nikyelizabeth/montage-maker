# Task

Status: queued
Model: sonnet
Agents: codex
Id: UX-speed-cold-cache-and-qa
Release: 1.6.9
Lane: A
Size: small
Depends: UX-speed-budgets-b; next natural Windows reboot for post-reboot measurement
Owns: scripts/perf/, scripts/bench-budgets.mjs, docs/benchmarks/budgets.json, planning/app/checks/ux-speed*, planning/reports/UX-speed-cold-cache-and-qa.md, test/benchBudgets.test.ts
Must-not-touch: native/, security policies, release-auto.ps1, stable data, existing reference budgets unrelated to UX
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/benchBudgets.test.ts; npm run perf:budgets with uxSpeed results; full npm test and npm run build before final commit

## Goal
Extend the recorded process-cold/warm-cache baseline with a truthful post-reboot cold-cache observation and document explicit UX budget invocation for milestone QA. Never reboot the owner's PC as part of this task.

## Checkpoints
1. Inspect the runner's existing bench:coldstart evidence after the next natural reboot; record boot/cache conditions and endpoints. Done when a genuine post-reboot result exists, or STATE remains waiting on that dependency; never relabel warm-cache results cold.
2. Decide whether that endpoint is comparable to scripts/perf/ux-startup.mjs. Done when report documents either a separate cold-cache metric or a measured Home endpoint, without mixing historical api-ready timings with Home-interactive timings.
3. Document the explicit `npm run perf:budgets -- <results> --profile uxSpeed` invocation for milestone QA. Done when valid results pass and a >20% regression fails, missing required results fail, and QA guidance points to the current recorded baseline. Do not weaken gates or fabricate results for unrelated profiles.
4. Update STATE before each validated checkpoint commit; report real output and set task Status done when complete. Commit subjects end `(Codex)`.

## Manager decisions
- Existing architecture only; no new runtime services or product changes.
- UX-speed-budgets-b records process-cold launches on a prepared isolated profile, warm OS cache, 1440x900, distinct one-photo fixtures. Do not claim it measured cold OS caches, decoded-preview readiness, large projects, or a pre-change speedup.
- Keep the uxSpeed comparator profile separate from older reference metrics with different endpoints.
