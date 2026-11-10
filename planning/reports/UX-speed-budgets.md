# UX-speed-budgets (partial)

Agent: Claude
Result: partial

## Done
- a3072c7c: Music studio, Convert and Split are code-split (`components/lazyViews.tsx`, React.lazy + Suspense + shared `Skeleton`). Chunks: MusicWorkspace 93.45 kB, ConvertView 41.83 kB, SplitView 45.60 kB; main chunk still 3,326 kB.
- 5ff7454f: `npm run perf:budgets` (bench-budgets, 20% tolerance).
- Session 3 (UX-speed-budgets-b cp2): Home "Recent projects" cards show a pulsing skeleton tile (`RecentThumb`, `.hub-recent-loading`) while cover pictures are read (`coversLoading` in App.tsx), then the cover or the plain tile. Settings are already loaded when Home renders, so covers are the only async part of Recent; Library already renders from its own store and was left alone. Pulse is off under Reduce motion (ui.css media query).
- Session 3 (cp3): test `perf:budgets (20% tolerance)` in test/benchBudgets.test.ts: baseline 8093 ms ok, 9700 ms (+19.9%) ok, 9800 ms (+21.1%) FAIL; package script has `--tolerance 20`.

## Tests (actual output)
- `node --import ./test/ts-hooks.mjs --test test/hubSkeleton.test.ts`: 2 pass, 0 fail.
- `node --import ./test/ts-hooks.mjs --test test/benchBudgets.test.ts`: 3 pass, 0 fail.
- `npm run typecheck`: clean.
- Full suite (dot reporter): 2 failures, neither from this change:
  1. `repository UI layer allowlist is current` (architectureScaffolding.test.ts): only `src/renderer/src/lazyViews.tsx` (the untracked empty stub) listed as added.
  2. `stem batch: N files in order; cancel leaves none...` (audioEncode.test.ts:97): `readdir(dir2)` still returns `['a.wav']`; also fails when run alone. Audio stem job cleanup, outside this task's Owns; not investigated.

## Manager: delete
- `src/renderer/src/lazyViews.tsx` (the task said it was deleted; it is still in the worktree, untracked, empty). Also `test/zzScratchTheme.test.ts` is untracked and not mine.

## Not done
- cp1: cold/warm start and project-open measurements (needs the app harness; not run this session).
- cp4: before/after table.
- Startup budgets for Home <2 s / open <3 s and wiring `perf:budgets` into release QA.
- Looked at `audioEncode` stem failure only far enough to see it is independent of this change; needs an owner of audio render jobs.

## Decisions
- Lazy-load only views whose exports App no longer needs statically.
- Skeleton for Recent covers rather than the list, because the list itself is never loading.
- Did not touch the stores' server snapshots to make HubView SSR-testable; extracted `RecentThumb` instead.
