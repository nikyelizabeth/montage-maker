## STATE (updated 2026-11-10 by Claude)
Last commit: see git log (cp-A: parseSmf, validateRenderRequest, commandState, audio:transport, evaluateGates paid down)
Done: dependency landed on develop (ad4cf4f3); parseSmf, evaluateGates, validateRenderRequest, commandState, audioPlaybackIpc audio:transport extracted (tests: smf, audioRender, commands, scorecard pass)
Next action: pay down MusicWorkspace (NEW 47) then the grown ones: browser.ts act#1 196->191, JobsPanel JobRow 112->107, LibraryView Browser 95->94, TimelineView 78->71, BrowserView 65->62; then `npm run health:check`, full npm test, build, report.
Failing: health:check still lists MusicWorkspace + the 5 grown functions (last run before edits showed 11 failures)
Files in progress (uncommitted): none of mine beyond what is committed; other dirty paths from entry left untouched

# Task

Status: ready
Model: sonnet
Agents: cursor, claude
Id: ARCH-complexity-paydown-rest
Release: 1.6.9
Lane: B
Size: medium
Depends: ARCH-complexity-paydown-1.6.9
Owns: src/main/browser.ts (act), src/renderer/src/components/JobsPanel.tsx (JobRow), src/renderer/src/components/LibraryView.tsx (Browser), src/renderer/src/components/BrowserView.tsx (BrowserView), src/shared/music/smf.ts (parseSmf), scripts/scorecard/evaluate.mjs (evaluateGates), src/shared/audioRender.ts (validateRenderRequest), src/renderer/src/components/music/MusicWorkspace.tsx (MusicWorkspace), src/shared/commands.ts (commandState), src/main/audioPlaybackIpc.ts (high-complexity anonymous), their tests, docs/benchmarks/health-baseline.json
Must-not-touch: audio callback RT rules, registry format, crypto, project format
Output: waiting — see planning/reports/ARCH-complexity-paydown-rest.md (re-verified 2026-11-10T15:15:48Z; no new commit)

# Goal
Finish health:check after ARCH-complexity-paydown-1.6.9: the 19 grown-1.6.8 functions are paid down with a lower-only baseline, but 10 other high-complexity regressions remain on lane-b (outside that task's Owns). Extract helpers so each is at or below its previous baseline (or below threshold 40 if NEW), with no NEW â‰¥40 helpers and no new dependency cycles. Then `npm run health:check` must pass without raising any existing baseline complexity numbers.

## Pre-measured failures (2026-11-10, cursor)
1. `src/main/browser.ts::act#1` 191 â†’ 196
2. `src/renderer/src/components/JobsPanel.tsx::JobRow#1` 107 â†’ 112
3. `src/shared/music/smf.ts::parseSmf#1` NEW = 111
4. `src/renderer/src/components/LibraryView.tsx::Browser#1` 94 â†’ 95
5. `src/renderer/src/components/BrowserView.tsx::BrowserView#1` 62 â†’ 65
6. `scripts/scorecard/evaluate.mjs::evaluateGates#1` NEW = 57
7. `src/shared/audioRender.ts::validateRenderRequest#1` NEW = 50
8. `src/renderer/src/components/music/MusicWorkspace.tsx::MusicWorkspace#1` NEW = 47
9. `src/shared/commands.ts::commandState#1` NEW = 43
10. `src/main/audioPlaybackIpc.ts::<anonymous>#8` NEW = 42

## Checkpoints (commit after each)
1. Pay down the five grown already-high functions to â‰¤ baseline; focused tests; typecheck; no NEW â‰¥40.
2. Pay down the six NEW highs to <40 (or split until each helper <40); focused tests.
3. `npm run health:check` pass against the lower-only baseline from ARCH-complexity-paydown-1.6.9 (only lower further if needed); `npm test`; `npm run build`; report `planning/reports/ARCH-complexity-paydown-rest.md`.

## Manager decisions (from parent)
1. Do not raise baseline numbers to clear health:check.
2. Lane B Owns stay disjoint from active lane A UI fidelity work when possible; these paths are already debt on lane-b.
3. Layer ratchet / control-allowlist may only shrink or redistribute moved controls (never grow totals).
