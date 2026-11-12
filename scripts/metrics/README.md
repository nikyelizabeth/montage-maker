# Throughput metrics

Owner SPEED (2026-11-09 23:37): measure request→installable, integrated features, agent wait, merge conflicts, test duration, rework — **not** lines of code or commit counts.

```bash
node scripts/metrics/throughput.mjs
node scripts/metrics/throughput.mjs --days 14
```

Writes:

- `planning/metrics/THROUGHPUT.md` — human daily table
- `planning/metrics/throughput-latest.json` — machine feed for the release scorecard (3481)

## Inputs

| Source | Used for |
|---|---|
| `planning/PILOT-METRICS.csv` | progress / merge / wait / rework / validate-start |
| `planning/logs/agents*.log` | READY→merge lag, integration duration |
| `planning/merge-b/CONFLICT-*`, `FAILED-*`, `BROKEN-*` | conflict / failure / pause counts |
| Task `Requested:` headers | request→installable (manager adds; task-lint 3483 enforces) |
| Future `planning/logs/devbuild/*` | installable timestamps (proxy today = next merge) |

## Requested: header

```
Requested: 2026-11-09T23:37:00-08:00
```

Manager adds the ISO timestamp when the owner requests the feature. Until headers exist, request→installable is UNKNOWN (never invented).
