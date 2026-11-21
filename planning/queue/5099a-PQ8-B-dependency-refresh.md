# Task: 1.8.7 slice B - dependency refresh (M87-PQ8-B)

Status: queued
Model: sonnet
Id: M87-PQ8-B
Release: 1.8.7
Lane: A
Size: small
Depends: M87-R-release-A
Owns: package.json, package-lock.json, native/ dependency pins, docs/DEPENDENCIES.md, docs/ support and advisory notes
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; npm audit --omit=dev; npm test and npm run build once before the last commit; npm run build:native
Output: commit sha(s), report with the old/new version table, licence list and audit output

Preservation: PQ-8 MT-6. Binding acceptance: planning/roadmap/drafts/1.8.7/508018-PQ8-B.md lines 16-37 and 00-overview.md lines 31-41.

## Goal and acceptance
Refresh dependencies within current majors. Record exact old/new versions and licences, npm audit --omit=dev, and dated official Electron/Node/JUCE/FFmpeg/libvips support and advisories. Done when full suites and build pass, native checks cover native changes, and reachable critical/high issues are resolved. Near-EOL majors get a separate bounded upgrade task, never an implicit major bump.

Journey: J1 (infrastructure; must keep every previously passing journey).

## Numbered checkpoints
1. Audit: list current versions versus slice A's PQ8-A result (planning/queue/5082-PQ8-A-dependency-refresh.md). Done when the table of pins that changed since 5082 is in the report; nothing already verified is repeated.
2. Refresh within current majors, update docs/DEPENDENCIES.md, run npm audit --omit=dev. Done when the audit output is quoted in the report and no reachable critical/high remains (or a bounded upgrade task is written to queue-hold).
3. Run npm run typecheck, npm test, npm run build, npm run build:native. Done when the actual output is quoted. Commit `1.8.7 music: M87-PQ8-B dependency refresh (Claude)`. Update STATE first.

## Manager decisions
- Do not promote. Status stays queued; the runner promotes.
- PQ-8 re-checks only what changed since 5082; never repeat verified work.
- No major bump here; no purchases, accounts or installing reference apps.
- Record every new or changed licence in docs/DEPENDENCIES.md.
