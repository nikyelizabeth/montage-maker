# Task: 1.8.7 slice C - dependency refresh (M87-PQ8-C)

Status: queued
Model: sonnet
Id: M87-PQ8-C
Release: 1.8.7
Lane: A
Size: small
Depends: M87-R-release-B
Owns: package.json, package-lock.json, native/ dependency pins, docs/DEPENDENCIES.md, docs/ support and advisory notes
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; npm audit --omit=dev; npm test and npm run build once before the last commit; npm run build:native
Output: commit sha(s), report with the old/new version table, licence list and audit output

Preservation: PQ-8 MT-6. Binding acceptance: planning/roadmap/drafts/1.8.7/508036-PQ8-C.md lines 16-37 and 00-overview.md lines 31-41.

## Goal and acceptance
Refresh dependencies within current majors. Record exact old and new versions and licences, npm audit --omit=dev, and dated official Electron, Node, JUCE, FFmpeg and libvips support and advisories. Done when full suites and build pass, native checks cover native changes, and reachable critical or high issues are resolved. Near-EOL majors get a separate bounded upgrade task.

Journey: J1 (infrastructure); preserves every passing journey.

## Numbered checkpoints
1. Audit against the slice B PQ8 result (planning/queue/5099a-PQ8-B-dependency-refresh.md) and list only what changed since. Done when the table is in the report.
2. Refresh within current majors; update docs/DEPENDENCIES.md; run npm audit --omit=dev. Done when the audit output is quoted and no reachable critical or high remains.
3. Run typecheck, test, build and build:native with output quoted. Commit `1.8.7 music: M87-PQ8-C dependency refresh (Claude)`. Update STATE first.

## Manager decisions
- Do not promote. Status stays queued until the runner promotes it.
- No major bump; no purchases or accounts.
- Record every new or changed licence in docs/DEPENDENCIES.md.
