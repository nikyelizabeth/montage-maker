# UX-speed-budgets (partial)

Agent: Claude
Result: partial

## Done
- Commit a3072c7c: Music studio, Convert and Split are now code-split (`src/renderer/src/components/lazyViews.tsx`, React.lazy + Suspense with the shared themed `Skeleton`; Reduce-motion already handled in ui.css).
- `focusClipField` / `focusPanLaw` moved to `components/music/focusFields.ts` (DOM-only; Mixer/MusicInspector re-export them) so App.tsx no longer statically imports the Music studio.
- Evidence: `npm run typecheck` clean; `npm run build` emits separate chunks MusicWorkspace 93.45 kB, ConvertView 41.83 kB, SplitView 45.60 kB. Main renderer chunk is still 3,326 kB (other studios, MediaLibrary, TransportBar and InspectorShell are still shared/eager), so the startup win is modest and unmeasured.

## Tests
- Full `npm test`: only failure `repository UI layer allowlist is current` (architectureScaffolding.test.ts): the stub below sits in the worktree. All other tests passed. After removing the stub it should pass; I could not confirm it because I cannot delete files.

## Manager: delete
- `src/renderer/src/lazyViews.tsx` (emptied stub, untracked, NOT committed; I first created the file in a wrong layer folder and cannot move or delete). Until deleted, `npm run lint:boundaries` and architectureScaffolding fail in this worktree.

## Not done (checkpoints 1, 3 partly, 4, 5)
- No cold/warm start or project-open measurements (needs the app harness on the owner's PC).
- Skeletons only for the three lazy views, not Home cards / Recent / Library.
- `perf:budgets` added (session 2): `npm run perf:budgets -- <results.json>` = `bench:budgets` with 20% tolerance (checkpoint 4 threshold). Verified: `npm run perf:budgets` printed "25 metrics, 5 unmeasured, 0 failing". Startup budgets (warmMs 843, warmCacheColdstartMs 923) already exist in budgets.json; Home <2 s / open <3 s entries and wiring into release QA are still to do.
- Session 2 note: the runner's autocheck failure (lint:boundaries) is solely the untracked stub `src/renderer/src/lazyViews.tsx` ("outside a known layer folder"); nothing else failed. It needs the manager's deletion (see above); I cannot fix it otherwise without weakening the gate.
- No before/after table.

## Decisions
- Lazy-load only views whose exports App no longer needs statically (safest, no behaviour change).
