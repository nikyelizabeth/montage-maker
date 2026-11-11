# PERF-export-shared-compose-deliverables (3514nb) — report

Agent: claude-opus
Result: done (engine + planner; request/jobs/UI plumbing is follow-up 3514nbb, as the task specifies for the UI)

## Journey status
No journey stage changes: nothing user-visible can request several versions yet (follow-up 3514nbb). Today's export path is unchanged
when `versions` is absent (one-output arguments proven identical to today's single pass).

## What / why
ADR-004 decision 2: several deliverables of one picture are made from one compose (`split=N`), N encoders in one FFmpeg.
- cp1 `src/shared/estimate.ts`: `groupDeliverables` (equal picture source + same protection share; hardware outputs alone; different
  layouts = different source keys, never grouped), `DeliverableVariant` (main | scale {height} | vertical 9:16 crop), `variantSize`,
  `variantFilter` (never upscales).
- cp2 `src/main/sharedOutputs.ts` (new, pure, loadable by tests): finished-picture graph -> `split=N` -> per-output filter + encoder
  suffix -> per-output `-map`, mix copy, codec, duration, container; one output = exactly today's arguments; different `enc.pre` refused.
  `src/main/render.ts`: `sharedComposeArgs` (same graph as composeArgs' finished file: panels, overlays, cut) and `BatchHooks.versions /
  onVersion / onShared / freeMemMB`. Single-scene, no equal parts: CPU encoder + `shareFits(n, W*H, free)` -> one FFmpeg writes the main
  part and every version part (scheduler memMB = max(today, sharedMemMB)); main validated as today, each version validated frame-exact;
  versions renamed after the main file (chapters added like the main file). Hardware encoder, low memory or any failure -> parts removed,
  main by today's path (picture stream etc. unchanged), then each version one after another (one compose each). Parts removed in `finally`.
  Multi-scene / equal parts + versions -> refused with a plain error (no caller yet).
- cp3 `ExportStrategy` gains `'shared'`; `sharedStrategy(n, pixels, freeMB)` -> "N versions are made from one pass over the panels." or
  "The N versions are made one after another: there is not enough free memory to make them together."; `sharedMemMB`/`shareFits` from the
  prototype planner. Export window label map got one entry `shared: 'Made together'` (needed for the Record type; no layout change).
- cp4 re-measure `planning/app/checks/render-proto/shared-bench.test.mjs` (product arguments, 16-panel 1080p 10 s, i9-10900K, not quiet):

| Row | Wall ms (runs) | CPU s | Peak RSS MB |
|---|---|---|---|
| separate_4 | 5908 (5738, 5908) | 44.32 | 1108 |
| shared_4 | 3855 (3855, 3827) | 31.45 | 1694 |

Shared vs separate: wall −35 %, CPU −29 %; decoded video+audio MD5 identical for main, 720p, vertical-9x16, 360p. Guard estimate for
4 outputs 2205 MB ≥ measured 1694 MB (conservative). Full output: planning/reports/shared-compose-bench.md/.json.

## Commits
- cp1+cp3: `PERF-export-shared-compose-deliverables cp1+cp3: groupDeliverables ...`
- cp2: `PERF-export-shared-compose-deliverables cp2: shared compose of single-scene montages ...`
- cp4: this report commit (bench, MAP, design note, follow-ups).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/renderSharedPlan.test.ts`: tests 6, pass 6, fail 0.
- `node --import ./test/ts-hooks.mjs --test test/renderSharedCompose.test.ts`: tests 3, pass 3, fail 0 ("4 versions: shared 199 ms vs
  separate 403 ms; every version identical").
- `test/exportEstimateStrategy.test.tsx` + `test/renderPictureEstimate.test.ts`: 8/8. `segmentContainer`, `codecBackends`,
  `fc2KillDuringExport` (read render.ts): 25/25.
- `npm run typecheck`: ok. Full `npm test`: tests 3773, pass 3770, fail 0, skipped 3. `npm run build`: ok. `npm run docs:map`: regenerated
  (1669 files).
- In-app check: none — no app path can request versions until 3514nbb (its in-app check exports main + 720p + vertical for real).

## Deviations (Codex decisions)
- New file `src/main/sharedOutputs.ts` (outside Owns' file list): render.ts cannot be loaded by the test runner, so the argument builder
  had to live in a pure module for the decoded-MD5 test; render.ts calls it.
- `src/renderer/src/components/ExportEstimate.tsx`: one label entry for `'shared'` (type requires it). No layout/UI change.
- Request/jobs plumbing (`ExportRequest`, `RenderBatch` types in shared files not owned, wipe index, resume) moved to 3514nbb together
  with the UI that is the only caller; doing it here would be dead plumbing across unowned shared types.
- Captioned version not built (needs a captions source); variant union stays open.
- Memory guard uses `os.freemem()` at compose time (or `hooks.freeMemMB`).
- Note for the manager: planning/CODEX-LOG.md was already shortened in the working tree when this session started (457 older lines
  removed, not by this task). The report commit ccbd4d2d included that shortening along with this task's log line, because unstaging it
  (`git restore --staged`) was refused. The removed lines are still in git history (`git show ccbd4d2d^:planning/CODEX-LOG.md`).

## Follow-ups
- planning/queue/3514nbb-UX-export-several-versions.md (request + jobs + estimate + Export window "Also make" + help + in-app check).
- planning/queue/3514nbb1-UIREVIEW-UX-export-several-versions.md.
