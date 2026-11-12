# QA-1.6.9 report

Agent: claude
Result: done (QA-1.6.9g, 2026-11-12: qa:ui pr PASS, 731 checks, 0 blocking; other checks green at 8626e5f1 per QA-1.6.9f, no product source change since e93258cb). See planning/reports/QA-1.6.9g.md. Earlier text below is history.
Date: 2026-11-10, develop at fb31b6fe (package version still 1.6.8)

## What was run (real output seen)
| Check | Result |
|---|---|
| `npm run typecheck` | clean (tsc --noEmit, no output) |
| `npm test` | tests 3264, pass 3263, fail 0, skipped 1 |
| `npm run build` | OK (main, preload, renderer built; 2 INEFFECTIVE_DYNAMIC_IMPORT warnings, not errors) |
| `npm run test:native` | tests 72, pass 72, fail 0 (null device, clip/MX-3 gain, MX-4 pan laws, tempo change, offline = real-time 0 LSB, bounce, protected render/stems no plaintext, stems sum within 1 LSB, MIDI protocol6/7 input/output, instrument + sampler render, service crash/kill/restart, lock retains MIDI, plugin sandbox ALL PASSED). Real device: Odyssey G95SC (NVIDIA HD Audio) 44.1/48 kHz, 10-11 ms out latency. |
| `npm run audit:release` | OK: 0 production advisories (info/low/moderate/high/critical all 0) |
| `npm run drill:restore` | 2/2 pass (plain + sealed hashes identical) |
| `npm run drill:crash` | 175 cases, 168 crashes injected, 0 failures |
| `npm run bench:budgets` | 25 metrics, 5 unmeasured, 0 failing (many metrics "missing": no soak/export/startup measurements recorded this run) |
| `npm run qa:ui` (pr matrix, full) | **FAIL**: 688 checks, 552 pass, 119 fail, 17 untested, 88 blocking. Report: planning/reports/qa-ui-1.6.8.md |

## qa:ui findings (blocking)
- 48 high: every page + gallery at @150 scale (1366x768 and 1920x1080; mirage, light, hc): "screenshot size differs from baseline". Cause not yet determined (harness/window size vs stale baselines).
- ~14 high: home-* (8-10% pixels differ, limit 2%) and library-* (2-5%, limit 2%) at @100, 1366x768 and 1920x1080.
- ~40 medium: video/music/combined/split/dialog-command-search at @100 slightly over the 0.2% limit, mostly in the header/studio-bar region (y35-65), consistent with the recent deliberate bar changes (Undo/Redo on studio bars, one edit toolbar, Templates card removal). Not verified per row; no baseline refreshed by this task.
- 17 untested: player surface not reachable (all themes/sizes/scales); login, live, capture, image, documents "not present in this build".
- Only mirage/light/hc at 1366 and 1920 ran in the pr matrix; the all-themes nightly matrix (`--matrix=nightly`) was not run.
- Nothing was refreshed or committed in test/ui/baselines.

## Not done (explicit, nothing faked)
- `npm run qa:ui -- --matrix=nightly` (all themes x sizes x scales).
- `npm run build:native` was not re-run (test:native used the existing build and passed). `npm run health:check` not run.
- Section 7 criteria from docs/roadmap/ADDENDUM-DAW-v2-2026-11-04.txt were not applied verbatim; full journeys 0D1/2/5/6/7 not re-walked.
- Not run: real audio+MIDI recording/editing journeys in the app, WAV/FLAC/MP3 export via UI, Music Studio save/reopen with no video, video-only lazy audio-service check in-app, busy-renderer/lock/logout/quit recovery in-app, plaintext disk scans, old 1.6.6 migration/newer-version refusal, profile/decoy/Private/detached privacy, real-workload benchmark with CPU/memory/xruns, MX-1 meter 0.1 dB and 1280x800/4K keyboard, MU-3, MU-7, PQ-1..PQ-7 checks, 3462i Combined reference production. All are **untested** here (covered only by what unit/native tests above exercise).
- Hardware: Focusrite Scarlett Solo 3rd gen not tested (no QUIET run).

## Follow-up
- planning/queue/3497a-FIX-QA-1.6.9-qa-ui-baselines.md (before prep-1.6.9, 3498): resolve the 88 blocking qa:ui rows, then re-run QA as QA-1.6.9b with the untested list above.

## Decisions / deviations
- Result partial, not done: qa:ui has high failures, so the release gate cannot pass. Baselines were deliberately not refreshed (no per-row confirmation that the drift is intentional).
