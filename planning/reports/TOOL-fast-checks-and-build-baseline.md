# TOOL-fast-checks-and-build-baseline (1.6.7)

Agent: Claude
Result: done
Commits: 427ad6b (tooling: incremental typecheck, build:native fast path, test:changed, test concurrency 8, docs/MAP), 81b4975 (test:changed maps only top-level tests through imports)

## Timings (wall clock, seconds)

| Step | Before | After | Notes |
|---|---|---|---|
| `npm run typecheck` | 4 | cold 5 / warm 3 / warm 4 | incremental via `node_modules/.cache/tsc/tsconfig.tsbuildinfo`. Typecheck is already short, so the gain is small. |
| `npm test` | 46.1 (suite duration, default concurrency) | 43.0 wall; suite 43.3 / 42.9 / 42.8 | `--test-concurrency=8` |
| `npm run build` | 4 | not re-timed; ran once, passed | no change to the build |
| `npm run build:native` (no change) | 6 | 4 | configure skipped when `build/mm-configure.stamp` is newer than CMakeLists.txt and build-native.mjs |

Concurrency sweep (full suite, `node --test --test-concurrency=N`):

| N | Suite duration (ms) | Result |
|---|---|---|
| 1 (serial) | 148,292 | 2302 pass, 0 fail, 1 skipped |
| 4 | 52,512 | 2302 pass, 0 fail, 1 skipped |
| 8 (run 1 / 2 / 3) | 43,265 / 42,863 / 42,821 | 2302 pass, 0 fail, 1 skipped each |

Adopted 8: it passed three runs in a row. Serial is 3.4x slower.

`npm run test:changed`:
- Full-suite fallback (scripts/test-changed.mjs edited): 306 files, 2303 tests, 2302 pass, 0 fail, 1 skipped, 42.7 s.
- Targeted (temporary comment in src/shared/music/model.ts, `--base=HEAD`): 228 files, 1728 tests, 1728 pass, 0 fail, 38.2 s. The shared music model is imported by most of the suite, so the saving is small here. A leaf module that no test reaches runs the full suite by design.

## Checks run on the final tree
- `npm run typecheck`: clean (no output).
- `npm test` (npm script, concurrency 8): tests 2303, pass 2302, fail 0, skipped 1, duration 42,977 ms.
- `npm run build`: passed (electron-vite, renderer, main and preload).
- `npm run build:native`: passed (no-change fast path; first run after the script change did a full configure).
- `npm run docs:map` then `npm run docs:map:check`: "docs/MAP.md is current."

## Flakes
None observed. Every run above passed. docs/FLAKY.md was not edited because it is outside Owns and nothing flaked.

## Deviations and follow-ups
- CLAUDE.md "checks policy" was not updated. CLAUDE.md is outside Owns. The policy text is: targeted `npm run test:changed` while working, full `npm test` at every checkpoint commit, QA gate unchanged. The owner should add it.
- scripts/README.md (the tools contract) does not list test-changed.mjs. It is outside Owns. The MAP tools row still lists the old four scripts.
- HANDOFF/CHECKLIST were not updated (outside Owns). This is a tooling task with no stage step.
- `planning/` is gitignored, so this report and CODEX-TASK.md STATE are local files.
- test:changed ignores test/native/* unless they change directly. Native tests still run only through `npm run test:native`, which is unchanged.
- Concurrency 8 is a fixed value, not `availableParallelism`. It worked on this machine. Revisit if the test box changes.
