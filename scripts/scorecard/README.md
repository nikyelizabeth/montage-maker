# Release-readiness scorecard

`npm run scorecard` reads **committed evidence files only** and writes
`planning/replan/SCORECARD.md`. It never runs the suite, harness, soak or CI.
Missing or unparseable evidence is **UNKNOWN** — never guessed.

## Sections (owner 2026-11-09 22:57)

- **A. Engineering readiness** — product maturity by area (Video, Music/DAW,
  Combined, Architecture, UX, Performance on real hardware, Quality/recovery,
  Platform).
- **B. Public-release readiness** — legal, licensing, signing, distribution,
  support, commercial (mostly inactive until authorised).
- **C. Owner authorisation** — always "not authorised" unless both
  `planning/legal/PUBLIC-RELEASE-OK` and `planning/legal/OWNER-AUTHORISED-RELEASE`
  exist.

## Evidence paths (drop-in JSON unless noted)

| Gate / area | Path | Schema (minimum) |
|---|---|---|
| Unit tests | `planning/scorecard-evidence/npm-test.json` | `{ "date", "fail", "pass"? }` |
| qa:ui | `planning/app/shots/qa-ui/results.json` | array of `{ status, severity?, id?, stage? }` |
| qa:ui matrix | `planning/scorecard-evidence/qa-ui-matrix.json` | `{ "date", "matrix": "nightly"\|"pr"\|…, "failHigh"? }` |
| RT 1 h @128 | `docs/benchmarks/rt-soak-1h128-latest.json` | `{ "date", "frames": 128, "seconds", "overruns", "quiet"? }` |
| 3462i reference | `planning/app/shots/combined-e2e-journey.json` | `{ "steps": { "1": { "verdict" }, … } }` |
| Open P0/P1 | `planning/scorecard-evidence/open-defects.json` | `{ "date", "p0", "p1" }` |
| Crash-safe save | `planning/scorecard-evidence/crash-safe-save.json` | `{ "date", "passRate" }` (0–1 or %) |
| Update path | `planning/scorecard-evidence/update-path.json` | `{ "date", "status": "pass"\|"fail" }` |
| Signed build | `planning/scorecard-evidence/signed-build.json` | `{ "date", "status": "pass"\|"fail" }` |
| CI status | `planning/scorecard-evidence/ci-status.json` | `{ "date", "status": "pass"\|"fail" }` |
| Platform matrix | `planning/scorecard-evidence/platform-matrix.json` | `{ "date", "windows"?, "macos"?, "linux"? }` each `"pass"\|"fail"\|"untested"` |
| Real-device audio | `planning/scorecard-evidence/real-device-audio.json` | `{ "date", "device", "overruns", "frames"? }` |
| Lane B merges/day | `planning/replan/proposed-runner-patch/SCORECARD-METRICS.md` | table row M1 (documented baseline) |
| Legal / owner | `planning/legal/PUBLIC-RELEASE-OK`, `OWNER-AUTHORISED-RELEASE`, `ASIO-EXECUTED` | presence |

Optional: also accept the same JSON under `planning/reports/` with the same
basename when the primary path is missing.

## Exit codes

- `0` — SCORECARD.md written (UNKNOWN/FAIL rows are still a successful write).
- `2` — I/O or unexpected error.
