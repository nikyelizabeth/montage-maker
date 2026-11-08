# Task

Status: queued
Model: sonnet
Id: PQ-8-9-hygiene-budgets
Release: 1.6.7

## Goal
Set up release hygiene from planning/roadmap/ADDENDUM-RELEASE-HYGIENE-2026-11-06.txt for 1.6.7 and every later release.
1. PQ-8: dependency refresh within current majors (Electron patch line, ffmpeg-static, sharp, JUCE patch if available, npm deps); full suites; record changes in docs/benchmarks/../DEPENDENCIES.md (create docs/DEPENDENCIES.md). Add a script `npm run audit:release` that runs npm audit --omit=dev and prints Electron/FFmpeg/libvips/JUCE versions next to a small table of checked advisories (manual table, dated) so QA can gate on it.
2. PQ-9: create docs/benchmarks/budgets.json from REAL measurements on this PC (reference profile) using the existing benchmark/soak tooling (cold/warm start, idle RAM/CPU, fixture project open time, preview fps, 10-minute audio soak xruns, export throughput, installer size); add a low-end profile placeholder marked "unmeasured" until a low-end machine/VM run exists; add `npm run bench:budgets` that compares current results with a tolerance (default 10%).
## Rules
Never invent numbers; anything not measurable here is marked unmeasured with the reason. No major upgrades. Tests and typecheck green.
Commit rule: when done, commit on develop ("1.6.7 platform: PQ-8-9 ...", Codex adds "(Codex)") after the relevant tests pass. Never leave finished work uncommitted.
