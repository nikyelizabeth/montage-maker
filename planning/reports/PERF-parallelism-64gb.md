# PERF-parallelism-64gb
Agent: cursor
Result: done
Commits: 3eac2cbc7

## Host
- Logical CPUs: 20 (`os.cpus().length`)
- RAM: freemem ≈ 39778 MB / total ≈ 65415 MB (owner: 64 GB)
- Chosen values: `npm test` `--test-concurrency=12` (= min(12, 20)); qa:ui default shards `min(6, cores/2)` (= 6). `--shards=1` serial release gate unchanged.
- PR matrix still caps at 4 groups (4 size/scale combos); raising the default to 6 benefits nightly (6 combos), not PR wall time.

## Checkpoint 1 — baseline
| Run | Settings | Result | Wall |
|---|---|---|---|
| Claude earlier | concurrency 8 | 6624 tests / pass 6613 / fail 0 | 146.8 s |
| Cursor re-baseline (same day as proof) | concurrency 8 | 6628 tests / pass 6616 / fail 1 (`documentPdf` missing `pdf-lib` in node_modules) | 200.0 s |
| Claude STATE | qa:ui default 4 shards | pass 696 / fail 30 / untested 5 / blocking 24 | ~490 s (reported) |

`documentPdf` also fails alone (`ERR_MODULE_NOT_FOUND: pdf-lib`); not a concurrency flake. Dependencies are outside Owns — not installed here.

## Checkpoint 2 — raise defaults
- `package.json` `"test"` script: `--test-concurrency=8` → `12`
- `scripts/qa-ui/run.mjs` `splitCombos` default: `Math.min(4, …)` → `Math.min(6, …)` (+ comment)
- `docs/QA-UI.md`: document the new default

## Checkpoint 3 — stability proof
### npm test @12 (3 consecutive)
| Run | pass / fail / skipped | duration_ms |
|---|---|---|
| 1 | 6616 / 1 / 11 | 189925 (~190 s) |
| 2 | 6616 / 1 / 11 | 158133 (~158 s) |
| 3 | 6617 / 1 / 11 | 141016 (~141 s) |

Sole failure every run: `test/documentPdf.test.ts` (same as concurrency-8 re-baseline). No new failures, no timing-test flakes, no timeout/quarantine changes. Mean @12 ≈ 163 s vs re-baseline @8 200 s (~18% faster). Claude’s older 146.8 s @8 was a smaller suite (6613 pass / 0 fail).

### qa:ui default shards (2 consecutive; PR still 4 effective groups)
| Run | pass / fail / untested / blocking | Wall (elapsed_ms) |
|---|---|---|
| 1 | 689 / 37 / 5 / 24 | 725381 (~725 s) |
| 2 | 696 / 30 / 5 / 24 | 727558 (~728 s) |

Blocking high count stayed **24** both runs (home/settings/profile/dialog-command-search visual diffs at 1366 @100/@150 × mirage/light/hc). Run 2 matches Claude’s baseline counts exactly. Run 1 added medium browser/music visual noise already documented as non-deterministic in `docs/QA-UI.md` / ARCH-qa-ui-determinism — not introduced by the shard-default change (PR still 4 groups). No new FLAKY.md rows.

## Checkpoint 4 — chosen values vs old
| Knob | Old | New |
|---|---|---|
| `npm test` concurrency | 8 | 12 |
| qa:ui default shards | min(4, cores/2) | min(6, cores/2) |
| qa:ui `--shards=1` | serial release gate | unchanged |

## Codex decision
Keep concurrency 12 and shards default 6: npm test sped up with identical failure set; qa:ui blocking set stable; PR wall time not expected to improve (combo cap). Do not step back.

## Manager: delete
- `planning/reports/PERF-qa-ui-run1-snapshot.md` (temp evidence; not in Owns)
- `planning/reports/PERF-qa-ui-run1-fails.txt` (temp)

## Entry dirty tree
Hundreds of unrelated modified/deleted paths on entry (shots, journeys, HEALTH, etc.). Left untouched; not committed.
