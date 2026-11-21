## STATE (updated 2026-11-21 by cursor)
Last commit: (pending this commit) PERF-parallelism-64gb: raise test concurrency 12 + qa:ui shards default 6 (cursor)
Done: Host 20 CPUs / ~40 GB free. Raised test concurrency 8→12 and qa:ui default shards min(4,…)→min(6,…). Stability: 3× npm test @12 (sole fail documentPdf/pdf-lib missing, same as @8 re-baseline; ~163 s mean vs 200 s @8). 2× qa:ui (blocking 24 both; run2 696/30 matches Claude baseline). Report planning/reports/PERF-parallelism-64gb.md.
Next action: none — task done.
Failing: none from this change (documentPdf = missing node_modules pdf-lib, env)
Files in progress (uncommitted): none after this commit (Owns only)

# Task

Status: done
Overlap-ok: yes
Id: PERF-parallelism-64gb
Release: 1.6.23
Lane: A
Model: sonnet
Agents: claude,claude-opus,cursor
Size: small
Depends: 1.6.22 cut (R-release-1.6.22 published first)
Owns: package.json ("test" script line only), scripts/qa-ui/run.mjs (default shard count only), docs/QA-UI.md, docs/FLAKY.md, planning/reports/PERF-parallelism-64gb.md
Must-not-touch: test logic, timeouts, baselines, quarantines, dependencies, runner/release scripts, hardware settings

# Goal
Owner (2026-11-21 04:40 PT): the PC now has 64 GB RAM. Use it to make test runs faster WITHOUT making timing tests flakier.
1. Measure first: record logical core count and free RAM; time `npm test` (concurrency 8) and `npm run qa:ui` (default shards) once each as the baseline.
2. Raise `npm test` --test-concurrency from 8 to min(12, cores) and qa:ui default shards from min(4, cores/2) to min(6, cores/2) (only if cores allow). Keep --shards=1 as the serial release gate unchanged.
3. Stability proof: 3 consecutive full `npm test` runs and 2 `npm run qa:ui` runs at the new settings: 0 new failures, no new flakes vs docs/FLAKY.md, and record the times. If any timing test becomes flaky, step back one notch (or revert) and record why. Never raise a timeout or quarantine to make it pass.
4. Report old vs new times and the chosen values. Result: done only with the measured proof.


## Runner 2026-11-21T05:03:25: held — agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.
