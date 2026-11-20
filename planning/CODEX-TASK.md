## STATE (updated 2026-11-20 by claude)
Last commit: 2382c651c (report/log/FLAKY commit follows)
Done: suites (typecheck, npm test 6248/6238/0, build, build:native, test:native 128/126/0, health OK, audit, budgets), journeys x3+, qa:ui pr blocking 0, nightly (tracked, 20 blocking visual), keyboard walk, protected reopen 10/10, parity 13/15, qa-engineer review
Next action: none for this task; follow-ups 0400z2za (journey flakes) and 0400z2zb (nightly baselines) are queued; PREP should depend on 0400z2za.
Failing: none critical/high (see planning/reports/QA-1.6.17-rerun.md)
Files in progress (uncommitted): none of mine

# Task
Id: QA-1.6.17-rerun
Status: done
Model: sonnet
Agents: claude-opus,claude,cursor
Release: 1.6.17
Lane: A
Size: large
Depends: QA-1.6.17, FIX-QA-1.6.17-journeys, FIX-QA-1.6.17-ui-gate, FIX-QA-1.6.17-health
Overlap-ok: yes (manager 04:16)
Owns: planning/reports/QA-1.6.17.md; planning/reports/QA-1.6.17-rerun.md; docs/FLAKY.md; planning/CODEX-TASK.md; planning/CODEX-LOG.md
Must-not-touch: product code (new problems -> new FIX files)

# Do
Everything QA-1.6.17 did, plus the parts not done: protected-profile and old-project checks, preview vs export compare (J/L, generators, burn-in, conform, normalize), keyboard-only walk, qa:ui nightly (tracked), qa-engineer review at the end. Record the CLAP editor / plugin_host instrument-crash load flake (pass alone) in docs/FLAKY.md. Run test:native with run_in_background and a 30-minute timeout. Result: done only with no critical/high open.

## Manager decisions
PREP-1.6.17 must depend on this Id.
