## STATE (updated 2026-11-21 by claude)
Last commit: (this commit) IMG-large-budget
Done: checkpoints 1-3 (budgets, sliced non-blocking graded export, tests); graded-export speed -> queue/1400a10e
Next action: none for this task
Failing: none (automationWire engine-session flake passed on rerun)
Files in progress (uncommitted): none

# Task

Status: done
Id: IMG-large-budget
Release: 1.7.2
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: IMG-contract, IMG-core
Owns: large-image memory/time budgets extending existing `images`/perf Budget seams; tiled or chunked decode/preview path; main-thread freeze guards; tests with large fixtures; docs/benchmarks notes if needed
Must-not-touch: stable checkout/data; runner/release scripts; queues; second decode pipeline; GPL codecs; Lensfun; purchases; docs/automation/exposed-commands.json
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/image-large-budget*.test.ts (create or map); npm run bench:budgets if budgets registered; full npm test + build before final if last feature commit

# Goal
Ship G9-IMG-3 **large-image performance budget**: memory and time budgets with tests; previews/exports of large stills must not freeze the UI main thread.

# Acceptance
- Explicit memory/time budgets (named in report) enforced or measured with fail-loud when exceeded.
- Decode/preview/export work off the UI main thread (worker/existing image worker pool); UI stays responsive under fixture load.
- Extends `src/main/images.ts` / shared perf Budget â€” no second pipeline.
- Protected large stills stay encrypted on disk/cache.
- Tests use generated or checked-in large fixtures under test/ (never planning/); quote real timings/memory where asserted.
- Nothing in exposed-commands.json.

# Done when
Budget tests pass with quoted output; typecheck green; no main-thread freeze regressions in harness if run; final full test/build if this is the last feature commit.

# Checkpoints
1. Measure current decode path; name budget numbers + fixtures. Done when contract ledger updated.
2. Implement budget guards + off-main-thread preview/export path as needed. Done when tests quote real output.
3. Typecheck + targeted (+ bench:budgets if registered) + final full test/build if last.

# Manager rules (1.7.2 Image Studio)
- Non-destructive edits; originals never modified; project/Library format changes additive only (optional fields + requires-features); no destructive migrations.
- Metadata privacy: stripping/redacting EXIF/GPS on export is opt-in-clear and tested; protected profiles never leak plaintext to disk.
- RAW/codec libraries: MIT/BSD/Apache only (LGPL only dynamically linked); no GPL/AGPL; no purchases; no Lensfun until the owner's LEGAL-lensfun decision (defer).
- No network calls; AI features only on user opt-in with local models (downloads only on opt-in).
- Large-image budget: memory/time budgets with tests; no UI freezes on the main thread.
- UI follows approved mockups' design intent; on-screen test windows on desktops 2/3/4 only.
- Nothing added to docs/automation/exposed-commands.json; decoy sessions must not reach new image channels.

# Manager decisions
- 100 MP / 32K tiled offline depth beyond budget guards â†’ 90-DEFERRED if it does not fit checkpoints.
- Never claim a pass without measured output.
