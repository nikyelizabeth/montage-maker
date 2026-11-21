# CODEX-REPORT — PERF-parallelism-64gb
Agent: cursor
Result: done

Raised `npm test` concurrency 8→12 and qa:ui default shards min(4,cores/2)→min(6,cores/2) on a 20-core / ~64 GB host. Three npm test runs at 12 kept the same sole failure as concurrency-8 re-baseline (`documentPdf` missing `pdf-lib`); mean ~163 s vs 200 s. Two qa:ui runs kept blocking 24; run 2 matched baseline pass 696 / fail 30. Full write-up: planning/reports/PERF-parallelism-64gb.md.
