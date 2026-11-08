# QA-1.6.8b report
Agent: Claude
Result: partial (all automated gates pass, no critical/high open; in-app hand/hardware scope and FLAC/MP3/stems not testable here, labelled untested)
Date: 2026-11-08

## Checkpoint 1: gates (real output, this session)
| Command | Result |
|---|---|
| `npm run typecheck` | pass (exit 0) |
| `npm test` | ℹ tests 2912, pass 2911, fail 0, cancelled 0, skipped 1 (first run, clean; the unseen exit 1 of QA-1.6.8 did not recur, no fail-then-pass to log in docs/FLAKY.md) |
| `npm run build` | pass |
| `npm run build:native` | pass (all MSBuild targets) |
| `npm run test:native` | tests 54, pass 54, fail 0 (real device Odyssey G95SC open 44.1/48k) |
| `npm run audit:release` | OK: 0 production vulnerabilities |
| `npm run bench:budgets` | 25 metrics, 5 unmeasured, 0 failing |
| `npm run drill:restore` | 2/2 pass |
| `npm run drill:crash` | 175 cases, 168 crashes injected, 0 failures |
| `npm run health:check` | OK: no new serious regression (7 cycles, 2 boundary violations, 60 high-complexity, duplication 0.38%, all equal to baseline) |

## Checkpoint 2: qa:ui
- `--matrix=smoke` (foreground, 236 s): PASS (pass 143, fail 0, untested 5, blocking 0).
- pr matrix (background + wait-qa-ui.mjs): `planning/reports/qa-ui-1.6.7.md`:
  Result PASS (no critical/high). Checks 730 | pass 720 | fail 5 | untested 5 | blocking 0.

| Severity | Status | Check | Detail |
|---|---|---|---|
| medium | fail | visual settings-hc-1366x768@100 | 0.30% differ (limit 0.2%) |
| medium | fail | visual profile-hc-1366x768@100 | 1.29% |
| medium | fail | visual profile-mirage-1920x1080@100 | 0.61% |
| medium | fail | visual profile-light-1920x1080@100 | 1.33% |
| medium | fail | visual profile-hc-1920x1080@100 | 0.66% |
| medium | untested | harness login, live, capture, image, documents | not present in this build (documents = deferred to 1.6.12) |

The previous `launch 1920x1080@150` and `profile-light-1366x768@150` highs did not recur. The 5 medium visual fails are Profile/Settings dialogs @100: baseline drift. The working tree still holds rewritten baselines from `--update-baselines` (see 3446d), so this matrix is not a clean gate; 3446d (restore baselines + clean pr run) is the follow-up and is already queued. I did not update baselines.

## Checkpoint 3: harness/native evidence (existing automated tests, run this session)
| Item | Evidence | Verdict |
|---|---|---|
| Record audio (multi-input, punch, loop, killed service, recovery) | test:native audioRecordingNative: 3 ch at 256/512 bit-exact, 8 ch, DAW-C5/C11 through RecordingSession, service death keeps flushed blocks | tested (native) |
| Record MIDI / edit / replay | midiRecordingReplay, midiLockAfterFlush, native MIDI protocol6/7 tests | tested (unit+native) |
| Play / render | audioRenderNative 33/33: byte-identical renders, real-time = offline 0 LSB, cancel, service crash, protected destination | tested |
| Tempo changes | "tempo change: anchors land on the tempo map samples", click plan follows tempo/signature change | tested |
| WAV export | 16/24/float, dither seeded | tested |
| FLAC / MP3 / stems | docs/CHECKLIST.md line 12: not in 1.6.7 (WAV only); DME stems 1.6.9 | untested: feature not built |
| Save/reopen with no video | musicModel: music section round trips, autosave/recovery, video-only byte-identical | tested (unit); in-app journey untested |
| Lock/logout/quit recovery | recordingLock, midiLockAfterFlush, native "profile lock during playback/render/clip streaming", quit waits | tested |
| Plaintext disk scans | audioProtected, audioRender native protected cases, diagnosticsSafety disk scan, recordingStore "only encrypted bytes on disk" | tested |
| 1.6.6 migration + newer-version refusal | formatCompat (1.6.6-style opens; newer file refused, bytes untouched), musicModel newer section read-only, migration.test.ts all pass | tested |
| MX-1 meter 0.1 dB / 4K keyboard | MX-1b2 fader/trim/lock unit tests pass; in-app meter 0.1 dB and 4K keyboard check not run | untested in-app |
| MX-3 / MX-4 | native: clip gain envelope bit-exact, project pan law reaches service and offline render | tested (native) |
| MU-3 / MU-7 | tuner (within 2-3 cents), metronome tests pass; chord pads/scale lock in midiScaleFold (not re-run); in-app checks not run | partial / untested in-app |
| Real-workload benchmark | bench:budgets: 0 failing, audioSoak/export/startup/idle metrics "missing" (no run this release) | untested |

Extra runs: test/migration, recordingLock, midiLockAfterFlush, recordingStore, midiRecordingReplay: 70/70; audioRender, formatCompat, audioProtected, audioProtectionMigration, musicDrills, musicModel, diagnosticsSafety: 38/38; musicFaderTop, musicInputTrim, metronomeTuner, audioTuner, mixerIdentity, musicStripLock: 26/26; native audioRender/Recording/musicDrills: 33/33.

## Checkpoint 4: ADDENDUM-DAW-v2 section 7 (verbatim criteria, verdict)
1. "Every startup mode and end-to-end journey in section 0D. ..." — PARTIAL: unit/native coverage of music-only model, video-only byte-identity, migration, protected states; no end-to-end in-app journeys run. Cross-platform: Windows only, macOS/Linux untested.
2. "Run usability checks at common window sizes, maximized and across multiple monitors ..." — PARTIAL: qa:ui pr matrix (sizes 1366x768/1920x1080/2560x1440, scales, themes, axe, keyboard/focus) PASS; multi-monitor untested.
3. "Record multiple live inputs simultaneously while the Electron UI is busy ..." — TESTED (native: 3 and 8 channel bit-exact, renderer-busy 3 s keeps clock, killed service keeps flushed blocks). Real multi-interface hardware: only one device present.
4. "Record MIDI keyboard performance to instrument tracks, edit notes/controllers in Piano Roll, automate effects, save/reopen and render correctly." — PARTIAL: MIDI capture/replay/render tests pass; Piano Roll and automation in-app untested.
5. "Host representative supported VST3 instruments and effects ..." — NOT IMPLEMENTED (plugin hosting not in 1.6.8; instrument host protocol test only). Untested.
6. "Run an actual multitrack song with sends, sidechain, EQ/compression, automation, tempo changes and mixed audio/MIDI clips ..." — PARTIAL: tempo, overlapping clips, offline=real-time 0 LSB tested; sidechain/EQ/compression/automation song not run.
7. "Produce a synchronized music video from the same session ..." — UNTESTED (not in this build).
8. "Recover interrupted recordings and autosaved sessions ..." — TESTED (recordingStore killed writer, damaged journal, autosave crash test, drill:crash 175 cases 0 failures).
9. "Handle long sessions, many tracks/notes, large sample libraries ..." — UNTESTED (bench:budgets soak/idle metrics missing).
10. "Test detached windows across monitors, accessibility, hidden/private profiles, decoy/locked states ..." — PARTIAL: accessibility (axe) and locked states tested; detached multi-monitor untested.
11. "Exercise platform-specific audio devices/backends and packaging on Windows, macOS and Linux ..." — Windows WASAPI tested; macOS/Linux untested (honestly marked).
12. "Treat failures involving recording loss, encryption leakage, plugin security or corrupt projects as release blockers ..." — no such failure observed in any run above.

## Findings
- Critical/high open: none.
- Medium: 5 Profile/Settings @100 visual fails (baseline drift, follow-up 3446d); 5 harness surfaces untested.

## Not done
In-app hand checks (MX-1 meter 0.1 dB, 4K keyboard, MU-3/MU-7 in-app, full journeys 0D/1-7), FLAC/MP3/stems (not built), real-workload benchmark with CPU/memory/xruns, VST3, multi-monitor, macOS/Linux. Follow-up 3446d already queued (baseline restore + clean gate); no further queue file written.
