# Task: 1.8.7 slice A - dependency refresh (PQ8-A)

Status: queued
Model: sonnet
Id: M87-PQ8-A
Release: 1.8.7
Lane: A
Size: small
Depends: none
Owns: package.json, package-lock.json, native/ dependency pins, docs/DEPENDENCIES.md, docs/ support and advisory notes
Must-not-touch: stable checkout/data (%APPDATA%\Montage Maker Stable etc.), runner/release scripts, main checkout ..\montage-maker, queue files except planner follow-up, unrelated modules
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicInstrumentPreset.test.ts; npm run audit:release if present; npm audit --omit=dev; npm test and npm run build once before the last commit; npm run build:native (native pins changed)
Output: final commit sha(s), report with exact old/new versions, licences and audit output

Binding acceptance: read planning/roadmap/drafts/1.8.7/508003-delay-reverb.md lines 26-38 ('Binding acceptance and execution') and treat them as acceptance for this task. Also read docs/MAP.md and the README/contract of each touched module.

## Goal and acceptance
Refresh dependencies within current majors first. Record exact old/new versions and licences, `npm audit --omit=dev`, and dated official Electron/Node/JUCE/FFmpeg/libvips support status and advisories. Done when full suites and build pass, native checks cover native changes, and reachable critical/high issues are resolved. Near-EOL majors get a separate bounded upgrade task before this slice's QA, never an implicit major bump.

Journey: J1 compose/record/mix/synchronized music-video/archive-reopen. Infrastructure must keep every previously passing journey working.

## Numbered checkpoints
1. Audit: list outdated packages/pins (`npm outdated`, native pins), current support dates and open advisories. Done when the list with versions and licences is written in the report.
2. Upgrade within current majors, commit package-lock.json. Done when `npm audit --omit=dev` shows no reachable critical/high and the typecheck and music tests pass.
3. Record in docs/DEPENDENCIES.md (every new/changed licence, proprietary-safe policy). Done when the full `npm test` and `npm run build` output is quoted and the commit `1.8.7 music: M87-PQ8-A ... (Claude)` is made. Update STATE first.

## Manager decisions
- Dependency installs are allowed on the public npm registry only (owner 2026-11-06).
- Major upgrades are NOT part of this task; list them as a follow-up in the report.
- Never test against planning/ files (tests must not read planning/).
