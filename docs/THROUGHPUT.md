# Throughput metrics

Montage Mirage measures **how fast a requested feature becomes usable**, not how many commits or lines of code agents produce.

## Why

Owner SPEED direction (2026-11-09): private development continues with Claude + Cursor in parallel. Versions are checkpoints. The binding success metric is **request → installable private build**, with safety for project integrity, RT audio, encryption and essential regression tests.

## Primary metrics

| Metric | Meaning |
|---|---|
| Request → installable (p50 / p90) | From task `Requested:` timestamp to an installable private build (or merge proxy until dedicated devbuild records exist) |
| Integrated features / day | Distinct tasks that recorded runner `progress` in the window |
| Agent wait : work (per lane) | Idle / blocked / QUIET / overlap-skip minutes ÷ progress minutes |
| READY → merge lag | Time from `merge-b/READY` to `Merged lane-b` |
| Integration test duration | Lane B integration check wall time |
| Rework | FIX-* tasks, reopen signals, autocheck-fail, reverted work |
| CONFLICT / FAILED / BROKEN | Counts under `planning/merge-b/` |

Lines of code and raw commit counts are **not** primary metrics.

## How to generate

```bash
node scripts/metrics/throughput.mjs
```

Output: `planning/metrics/THROUGHPUT.md` and `planning/metrics/throughput-latest.json` (feeds the release-readiness scorecard).

## Requested: header

Every queued feature task should carry:

```
Requested: 2026-11-09T23:37:00-08:00
```

The manager sets this when the owner asks for the work. Task-lint (3483) will enforce it. Without it, request→installable stays UNKNOWN.

## Merge serialization (related)

Every merge into `develop` and every lane A session that commits schedules a **background** essential check set. Agents do not wait. Dev builds and milestone releases only use a sha recorded in `planning/merge-b/develop-HEAD-validated`. See `planning/replan/proposed-runner-patch/MERGE-SERIALIZATION.md`.
