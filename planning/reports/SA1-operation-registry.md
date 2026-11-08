Task: SA1-operation-registry · Result: partial

Changes:
- `src/shared/vor/types.ts` (new): operation id + version, typed params with units/ranges, drivers (constant/keyframes/automation/analysis-track/midi-event/live-meter), colour space, alpha rule, time dependence, determinism, tolerance, cost class, live-safety, out-of-core class (per-pixel, neighbourhood+halo, geometric RoI, global-statistics, temporal window, whole-frame-only+limit), preview variant (skippable / reduced-resolution), CPU path, backend levels (native, optimised, offline-only, fallback, unsupported).
- `src/shared/vor/registry.ts` (new): 27 operations (9 looks, 5 blends, opacity, transform, crop, 9 transitions, text), each with preview + FFmpeg implementation file/symbol; `operation`, `backendFor`, `skippableOnPlayback`. Data only; nothing reads it at render time.
- `docs/benchmarks/parity-fixtures.json` (new): one parity fixture entry per operation.
- `test/vor.test.ts` (new, 9 tests): all product filters/blends/transition kinds registered; transition params match `txSettings`; referenced files/symbols exist; param ranges; cost/CPU path/skippable rules; out-of-core declared; every op has a fixture and no fixture is orphaned.
- `docs/spec/2026-11-05-visual-operation-registry.md` (new).
- `planning/app/checks/arch3-parity.mjs` (gitignored, so not in the commit): now also reads the fixtures, runs the "ready" look fixtures and lists the rest as open.

Commits: 044e32f 1.6.5 engine: SA1-operation-registry: ...

Checks: `npm run typecheck` clean. `test/vor.test.ts` 9/9. Full `npm test`: 2023 tests, 2022 pass, 0 fail (1 not counted as pass, i.e. skipped). `npm run build` ok.

Agent findings: none consulted.

Deviations / open questions:
- Partial on "each registered op has a parity fixture" as passing measurements. Every op has a fixture definition, but the H1 helper `makeProject` only supports filter and opacity. 12 fixtures are `needs-harness` (blend screen/multiply/add/overlay, transform, crop, 9 transitions, text), recorded as open and not counted as passed. Extending the harness is outside this task's scope; I did not touch `lib/fresh.mjs`.
- The new arch3-parity.mjs look cases (9 looks, one export each) were written but NOT run; they need one run of `node planning/app/checks/arch3-parity.mjs` after `npm run build`.
- `cpu` has no separate backend; FFmpeg is the declared CPU path (`backendFor(op,'cpu')` = unsupported).
- Cost weights for looks mirror `lookCost`; weights for transitions, transform, crop and text are estimates, not measured.
- Registry is not yet consumed by a render plan (SA2). HANDOFF/CHECKLIST not updated (TASK did not ask).
- Pre-existing uncommitted `src/renderer/src/styles.css` and `.vscode/` left untouched.

In-app checks: none run.

Manual checks needed: none (no UI change).
