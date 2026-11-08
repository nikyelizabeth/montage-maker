# TEST-benchmark-fixtures-selftest

Agent: Codex
Result: done
Journey status: benchmark fixture tooling verified; no product journey or UI changed.

Added test/benchmarkFixtures.test.ts only. Generator behaviour unchanged. The test spawns the actual CLI without FFmpeg/hardware in an isolated os.tmpdir() workspace, checks all three documented fixtures plus manifest, compares names/sizes/bytes across two fresh destinations, verifies manifest hashes and audio/image dimensions plus 100 document scenes, and reruns into the first destination to check idempotence. A sibling sentinel and workspace listing detect writes outside the targets within the workspace. Cleanup runs in finally and successful cleanup is asserted. This is a functional test, not an OS sandbox proving arbitrary filesystem non-writes; the inspected generator writes only path.join(destination, fixedName).

Entry git status was clean on lane-b. Read scripts and test contracts, MAP, hooks and existing architecture test style. No overlap with Lane A Owns. No review gate applies to this small test-only change.

Actual command output:

```text
node --import ./test/ts-hooks.mjs --test test/benchmarkFixtures.test.ts
? benchmark generator creates deterministic fixtures only in its output directory (217.3712ms)
? tests 1
? suites 0
? pass 1
? fail 0
? cancelled 0
? skipped 0
? todo 0
? duration_ms 332.8616
```
Exit 0.

```text
> montage-maker@1.6.6 typecheck
> tsc --noEmit
```
Exit 0.

```text
> montage-maker@1.6.6 docs:map:check
> node scripts/docs-map.mjs --check

docs/MAP.md is stale. Run npm run docs:map and commit the updated map.
```
Exit 1. Follow-up: runner regenerates MAP after merging Lane B, as the lane manager instructions specify. MAP is outside this task's Owns; it was not edited.

git diff --check: exit 0, no output. Task-specific Tests used instead of full suite/build per CLAUDE.md task override. No hardware or harness requested or run. No screenshots needed for test-only work.

Codex decision: retain production generator unchanged; exercise its existing --output interface. No deviations except documented map freshness follow-up. Commit: 11dbcf2 test: verify deterministic benchmark fixtures (Codex).

