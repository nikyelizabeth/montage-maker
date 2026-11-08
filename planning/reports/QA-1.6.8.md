# QA-1.6.8 report
Agent: Claude
Result: partial (automated gates run; 3 high/blocking findings open; hand/hardware scope not run)
Date: 2026-11-08

Gate: SIGNOFF.md read first; every required screen has a latest PASS (Documents = "MISSING, planned 1.6.12", accepted by manager 08:57 PT).

## Commands run (real output)
| Command | Result |
|---|---|
| `npm run typecheck` | pass (no output, exit 0) |
| `npm test -- --test-reporter=dot` | ℹ tests 2912, pass 2911, fail 0, cancelled 0, skipped 1. NOTE: my first `npm test` run exited 1 but its output was truncated before the summary; the rerun was clean. Possible flake, not identified. |
| `npm run build` | pass (electron-vite, main/preload/renderer built) |
| `npm run build:native` | pass (all 10 MSBuild targets incl. mm-midi-test, mm-sampler-test, mm-synth-test) |
| `npm run test:native` | tests 54, pass 54, fail 0 (incl. real device Odyssey G95SC open 44.1/48k, MIDI protocol6/7, sampler prepare + offline sampler render, instrument host, clip gain envelope MX-3, project pan law MX-4, busy-renderer, protected media bit-exact, kill/supervisor restart, profile-lock MIDI retention) |
| `npm run audit:release` | OK: 0 prod vulnerabilities (full audit: 6 moderate dev-only, 0 high/critical) |
| `npm run bench:budgets` | 25 metrics, 5 unmeasured, 0 failing (audioSoak/export/startup/idle metrics "missing" = no run recorded this release) |
| `npm run drill:restore` | 2/2 pass (plain + sealed) |
| `npm run drill:crash` | 175 cases, 168 crashes injected, 0 failures |
| `npm run health:check` | **FAIL**: 19 new serious regressions (see below) |
| `npm run qa:ui` | harness: 568 results, 17 fail, 5 untested (total 592 s). The command exceeded the 600 s foreground limit, so the script's own markdown report `planning/reports/qa-ui-1.6.8.md` was NOT regenerated (still the 2026-11-07 text). Raw rows: `planning/app/shots/qa-ui/results.json`. |

## Findings
HIGH (block release):
1. `health:check` failed: complexity grew in 18 already-high functions (e.g. TimelineView `current` 166->192, music/model `run` 166->192, audioProtocol `validateEngineRequest` 151->161, validateGraphDescription 77->102, SetupWizard 67->95, Header 53->78) and a new high function `Arrangement` = 41. Baseline: 60 vs 59 high functions, duplication 0.38% vs 0.33%. Rule: no NEW serious regression, or an owner-reviewed `--update`. Not decided here.
2. qa:ui harness `launch 1920x1080@150`: "The base project did not open" (severity high, harness stage; may be harness or app, not diagnosed).
3. qa:ui visual `profile-light-1366x768@150`: 2.02% differs (limit 2%, severity high). Other profile/settings rows at hc/mirage/light are medium (0.28-1.33% vs 0.2%): baselines for the restyled Profile dialog at @150 and 1920x1080 were not refreshed with the dialog change (profile dialog was PASSed 07:43 and dialogs 09:54).
Medium: 5 untested (login, live, capture, image, documents not present as harness surfaces; login now exists, harness row stale). Toast check is a probe element.

## Not done (explicit, untested; no fake completion)
- Hand/hardware scope not exercised this session: section7 criteria verbatim from ADDENDUM-DAW-v2 and journeys 0/D1/2/5/6/7; real audio+MIDI record/edit/play/render and WAV/FLAC/MP3/stems; save/reopen with no video created; tempo changes; lock/logout/quit recovery; plaintext disk scans; 1.6.6 migration and newer-version refusal; Private/decoy/detached privacy; real-workload benchmark with CPU/memory/xruns; MX-1 meter 0.1 dB and 4K keyboard; MU-3, MU-7 manual checks; PQ-1/2/3/5/6/7 items. Native tests above cover MX-3, MX-4, MIDI, sampler, instrument host, lock/kill recovery, protected media at protocol level only.
- Full pr/second-run qa:ui matrix and report regeneration.
- Only unit/native evidence exists for the above; they are "untested" here, not passed.

## Follow-ups (written to planning/queue)
- `3446b-QA-1.6.8-fixes.md`: fix/decide the 3 high findings.
- `3446c-QA-1.6.8b.md`: rerun QA incl. the Not-done scope (before 3447-prep-1.6.8).

## Deviations
Co-run of `qa:ui` exceeded the foreground limit and finished in the background; I did not re-run it. Working tree held pre-existing uncommitted baseline/planning changes (not mine, not committed).
