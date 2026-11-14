# QA-1.6.11 (end-of-release gate)

Agent: claude
Date: 2026-11-14
Result: **FAIL** (release blocked by qa:ui, 8 blocking high failures; health:check also failing)

Scope note: no queued task still carries `Release: 1.6.11`, and 3600os2d (public-safe GIF) is done (commits 5ba441707, 553a4ba19, 5eed3887f), so the gate could run. `qa-engineer` / `senior-engineer` reviews were NOT run: a blocking gate already failed, so a review would be wasted; run them on the re-run.

## Commands run (real output)
| Check | Result |
|---|---|
| `npm run typecheck` | pass (no output errors) |
| `npm test` | tests 4874, pass 4867, fail 0, cancelled 0, skipped 7 |
| `npm run build` | pass (main, preload, renderer built) |
| `npm run audit:release` | pass: `npm audit --omit=dev` 0 vulnerabilities; no ffmpeg/ffprobe npm binaries in packaged tree (no dist built) |
| `npm run drill:restore` | pass 2/2 (plain + protected) |
| `npm run drill:crash` | 175 cases, 168 crashes injected, 0 failures |
| `npm run bench:budgets` | 25 metrics, 5 unmeasured, 0 warning, 0 failing (warn-only profile; many metrics "missing", no recent measurement) |
| `npm run health:check` | **FAIL**: 19 new serious regressions (see below) |
| `npm run qa:ui` (full pr matrix) | **FAIL**: 731 checks, pass 703, fail 23, untested 5, blocking 8 (planning/reports/qa-ui-1.6.10.md) |

## qa:ui blockers (high)
Report file keeps the package version name `qa-ui-1.6.10.md` (package.json is 1.6.10).
1. design-tokens lint: `music/beatMapPanel.css` 1 raw colour, `music/insertStrip.css` 2 raw fontSize, `PictureOutputApp.tsx` 6 raw colour + 2 raw fontSize (allowed 0).
2. `browser real OS clicks` driver check: exit 1, final `"ok": false` (the detail shows fileOk/pageOk/accountOk/allBmOk/videoOk all true; the failing flag was cut off in the report, needs a re-run with the log).
3. settings visual 1920x1080 at 100% and 150%, themes mirage/light/hc: 2.04% to 2.26% of pixels differ (limit 2%). Six rows.
Medium: music/settings visual diffs at 1366x768 and 1920x1080 (0.4% to 1.4% vs 0.2% limit) in all three themes; 5 untested pages not present in this build (login, live, capture, image, documents).
Likely cause of the visual diffs: recent UX commits (strip slots / footer / notification centre) changed music and settings screens without a baseline refresh. Not verified; per the baseline rule no baseline was refreshed here.

## health:check failures (rule: must pass, no NEW serious regression)
8 cycles (baseline 7), 2 boundary violations (baseline 2), duplication 1.44% (baseline 0.46%). New: a src/shared cycle group, `pictureOutput.ts` <-> `pictureOutputOverlays.ts` cycle, and 17 functions above complexity 40 (PluginSlotsDialog renderSlot 60, PianoRoll 55, Arrangement 54, monitorProtocol validateMonitorRequest 54, trackTransfer planTrackImport 54, maintenance/check main 51, Mixer TrackStrip 49, monitorControl cleanMonitorPatch 48, audioPluginSlots doSync 44, others 40-43). Not re-baselined (would weaken the gate).

## Release blockers from the task (recording loss, encryption leakage, plugin security, corrupt projects)
No failures seen in the suites run: full npm test 0 fail (includes encryption, recovery and plugin tests), drill:crash 0 failures including recording, journal and project-save scenarios, drill:restore pass. Real plugin scans were not run (stubs only, per rules).

## Not run / untested (honest labels)
- In-app checks DAW-E2/E4/E5/E6/E7/E9 screenshots and a smoke start of the built app: not run separately; qa:ui exercised the built app on the isolated harness only.
- Native tests (`npm run test:native`), Scarlett/real hardware, Linux (beta)/macOS (unsigned beta) CI artifacts: not available here; unverified.
- CLAP, macOS AU, Linux LV2: unverified (no runner).
- Feature matrix `docs/DAW-FEATURE-MATRIX.md` not re-audited in this session.

## Follow-up
Queued `planning/queue/3600os2e-FIX-QA-1.6.11-ui-gate.md` (fix the blockers, then re-run QA as QA-1.6.11b). PREP-1.6.11 and R-1.6.11 must stay held until QA-1.6.11b is `Result: done`.

Manager: delete: none.
