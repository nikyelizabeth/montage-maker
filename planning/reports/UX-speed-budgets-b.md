# UX-speed-budgets-b

Journey status: Home and one-photo Video project opening verified in the real app; no product behavior changed in this continuation. Prior cp2/cp3 work preserved.
Agent: Codex
Result: done
Commits: 1dea28ec Measure isolated Home and project-open UX budgets (Codex); inherited cp2/cp3: 15bd3489; lazy views: a3072c7c. This report/follow-up checkpoint follows the measurement commit.

## Scope and acceptance
Touched modules: performance tools (`scripts/perf`), budget data, comparator tests, isolated app-harness evidence. Read docs/MAP.md, scripts/README.md, test/README.md, src/renderer/README.md and planning/app/README.md. No renderer/native/security code edits. Acceptance: three measured process launches to usable Home and three distinct fixture opens; real screenshots; recorded budgets pass and >20% doctored regression fails; full tests/build and boundary ratchet pass.

Manager dependency resolved: Test-Path for src/renderer/src/lazyViews.tsx and test/zzScratchTheme.test.ts both returned False. The recorded autocheck failure is fixed by that manager action; no deletion or ratchet relaxation by Codex.

## Before / after evidence

| Endpoint | Before this task | Accepted baseline after existing lazy-view/skeleton work | Final harness verification |
|---|---|---|---|
| First measured process-cold launch, warm OS cache | Not recorded with this endpoint | 860 ms | 837 ms |
| Warm restarts on same prepared profile | Not recorded with this endpoint | 886 / 829 ms | 854 / 840 ms |
| In-app Open action to editor available | Previously unmeasured; older 9779 ms included restart/setup and is not comparable | 185 / 184 / 190 ms | 188 / 185 / 185 ms |
| True post-reboot cold OS cache | Unmeasured | Unmeasured | Unmeasured |

Budgets retain maxima 886 ms Home and 190 ms project open. Accepted raw values: planning/app/shots/ux-speed-accepted-baseline.json. Final raw run: planning/app/shots/ux-speed-baseline.json; comparator input: ux-speed-results.json. All runs: i9-10900K, isolated TEMP profile, 1440x900, warm OS cache. No pre-change speedup claimed. First-run onboarding is completed outside timing. Process launch includes CDP/poll latency and automatic profile-tile selection when present. Home has enabled Create, no blocking dialog and two animation frames; opening the File menu verifies an attached handler. Open timing starts at the visible menu action (test hook supplies the fixture path) and ends at distinct run-specific media identity, editor canvas, no Home/dialog and two frames. One-photo video-only fixture; not decoded-preview readiness, large-project readiness, or audio-engine startup. See scripts/perf/README.md for reproduction.

## Actual checks

- `npm run typecheck`: exit 0 (`tsc --noEmit`).
- Targeted benchBudgets + hubSkeleton: `tests 6`, `pass 6`, `fail 0`.
- Full standard `npm test`, planning/logs/ux-speed-final-test.log: `tests 3105`, `pass 3104`, `fail 0`, `cancelled 0`, `skipped 1`, `duration_ms 60322.1323`. No tests quarantined or weakened.
- `npm run build`: exit 0, renderer `built in 732ms`; existing ineffective dynamic import warnings remain. Lazy chunks MusicWorkspace 93.45 kB, ConvertView 41.83 kB, SplitView 45.60 kB.
- `npm run lint:boundaries`: exit 0, `UI layers: 421 allowlisted-or-new hits in 87 file/rule entries; ratchet ok.` Existing 2 direction/platform warnings, 8 cyclic components and 2 unresolved relative imports remain; no additional warning from the new perf tool.
- `npm run docs:map`: `Generated docs/MAP.md (1361 inventoried files).`; `npm run docs:map:check`: `docs/MAP.md is current.` MAP was dirty on entry, so regenerated locally and intentionally excluded from this task's commit with all other pre-existing dirty tracked files.
- Hardware-locked final harness: exit 0; `{run:1,homeMs:837,openMs:188}`, `{run:2,homeMs:854,openMs:185}`, `{run:3,homeMs:840,openMs:185}`; every viewport 1440x900. No build or tests overlapped this final measurement.
- `npm run perf:budgets -- planning/app/shots/ux-speed-results.json --profile uxSpeed`: `ok ux.homeProcessColdWarmCacheMs actual=854 budget=886`; `ok ux.projectOpenMs actual=188 budget=190`; `2 metrics, 0 unmeasured, 0 failing`, exit 0.
- Doctored TEMP JSON (Home 1072, open 190): `FAIL ux.homeProcessColdWarmCacheMs actual=1072 budget=886`; `2 metrics, 0 unmeasured, 1 failing`, expected exit 1. The targeted test also checks the exact +20% boundary, independent open regression, and missing Home metric.

## In-app evidence and limitations

Home and project checks PASS. Screenshots: planning/app/shots/ux-speed-home-{1,2,3}.png and ux-speed-project-{1,2,3}.png. Read Home-1 and project-1 images directly after the fixed-size run: Home content and Create/Open controls visible; Video editor shows one photo, its distinct ux-speed-1 title, three-second timeline, no modal. This verifies loaded states, not transient skeleton/theme fidelity. Independent review of inherited UI work is queued in 3462ic121-UIREVIEW-UX-speed-budgets-b.md; manager sign-off not inferred. No new user-visible feature/journey or tutorial in this measurement-only continuation.

Earlier unsuccessful measurement attempts yielded `Readiness timeout` / `CDP timeout: Runtime.evaluate`: force-killing the setup helper caused the genuine crash-recovery dialog on the next launch. Fixed the harness to close windows normally, fail on unexpected dialogs, and always stop owned process trees. Those attempts are excluded from baseline. An initial `npm test -- --test-reporter=dot` run stopped progressing with a runRegistry.test.ts worker and was terminated; no pass claimed for that run. Two subsequent standard full `npm test` runs completed (3103 pass before the new test, then 3104 pass). No individual failed-then-passed assertion was observed. Final app/check/test processes have completed.

## Codex decisions / follow-ups

- Keep uxSpeed separate from historical api-ready startup metrics; preserve unrelated audio/export budgets. Inject the planning helper into the perf tool instead of importing planning code from the tool module.
- Use unique fixture media identities per run to prevent session restore from satisfying Open readiness early; graceful shutdown keeps recovery semantics intact.
- Preserve accepted baseline values rather than refreshing them to the slightly faster final verification.
- True post-reboot measurement and explicit milestone QA guidance: planning/queue/3462ic12b-UX-speed-cold-cache-and-qa.md. No reboot or publication performed. Existing coldstart-latest.json is labelled warm-cache, not usable as cold evidence.
- Original task saved in planning/roadmap/tasks/UX-speed-budgets-b-original.md before separating the optional cold-cache/QA extension.
- Entry dirty paths are preserved, not committed; snapshot: planning/reports/UX-speed-budgets-b-entry-status.txt. Planning STATE/report/log were already dirty at entry and remain unstaged for the manager. Generated MAP is also left unstaged. No queue promotion, unrelated refactor, publication or native/device changes.