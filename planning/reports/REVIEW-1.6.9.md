# REVIEW-1.6.9

Agent: claude-opus
Result: done
Follow-up: planning/queue/3496b-FIX-REVIEW-1.6.9-followups.md (medium/low only; QA-1.6.9 does not wait for it)

## Journey status
Music journey 1 (arrange, MIDI files, freeze/bounce, stems, demo project, Send feedback) is unchanged by this review. No regression to any passing journey stage. The 3462i Music Video reference production is not re-run here. It is a gate for a future PUBLIC release only (owner correction 2026-11-09 22:57) and is recorded for QA-1.6.9.

## Scope and method
- Range: f8d91f76 (PREP-1.6.8) .. HEAD. That is 331 commits and about 24k changed source lines.
- Codex decision: a 1.6.9 cut from develop ships everything on develop, including 1.6.10 and 1.6.11 work that landed early under the SPEED direction. I therefore reviewed the whole range, security first, instead of only the commits tagged 1.6.9. RH-2 plugin security already had its own hostile-probe review and was not re-done.
- Reviews:
  - senior-engineer (Sonnet): main/preload trust boundary, 7 rules.
  - Explore (Sonnet): traced every 1.6.9 scope chain for dropped requirements.
  - My own reads: the MIDI import/export path, the stem render sink, native RT rings, and the video-only audio gate.
  - qa-engineer was not run. QA-1.6.9 (3497) is the QA gate, and the rules forbid running both reviewers on one step.

## Gates
| Gate | Evidence | Result |
|---|---|---|
| FFmpeg option A (3495f2) | planning/reports/LEGAL-ffmpeg-source-asset.md: `6.1.1-montage-mirage` build, corresponding-source tar.gz with SHA-256 c8e2a915…20cf | met |
| RT 128 frames, 0 overruns/h, <=2 misses/h, idle PC (3462f) | docs/benchmarks/pro-readiness-1.6.9.md line 79: 1 h @128 = **0 misses / 0 overruns**; line 85: "Pass bar ... met" | met |
| Lane B 1.6.9 items (3465g, 3495f1-f3) | no `Release: 1.6.9` file left in queue/ or queue-b/ | met |
| Music Video reference production | public-release gate only; private release not blocked | recorded, not run |

## Findings
| # | Sev | Where | Finding | Action |
|---|---|---|---|---|
| 1 | high | src/main/index.ts `shell:openPath`/`shell:showItem` (also on the pop-out view allowlist, windows.ts:89-90) | Any renderer string went straight to `shell.openPath`, so a compromised or buggy window could launch an .exe, .lnk or .hta | **fixed**: new `src/main/shellOpen.ts` `checkShellPath` (drive-absolute only; no UNC/device/URL/control chars; openPath refuses runnable types incl. trailing dot/space and ADS). Tests: test/shellOpen.test.ts 3/3 |
| 2 | medium | src/main/snapshots.ts `restoreSnapshot` | Restoring a plain snapshot taken before app encryption was on wrote a plaintext project file into an encrypted profile | **fixed**: a plain snapshot is sealed on restore when `seal` is available; no double-seal. New test in snapshots.test.ts. Sealing existing plain snapshots when encryption is turned on -> 3496b cp2 |
| 3 | medium | src/main/library/combine.ts `startCombineJob` | `sourceRoot` comes from the window; any existing Library folder can be opened. Protected libraries are refused (`assertPlainLibrary`). Undo also uses whatever Library is active | -> 3496b cp1 (needs the UI flow checked; not guessed here) |
| 4 | low | src/shared/music/smf.ts | Tempo and time-signature lists from a MIDI file were uncapped (millions of 4-byte meta events in 16 MB) | **fixed**: capped at `MIDI_DATA_CAPS.events`. smf tests pass |
| 5 | low | src/main/midiFileIpc.ts | MIDI export checked protection only before the modal save dialog | **fixed**: re-checked after the dialog |
| 6 | low | src/main/updateCheck.ts `installPrevious` (not wired to IPC) | version check skipped when `previousBuilds` is empty | -> 3496b cp3 |
| 7 | low | pickerPage.ts password in GET query | intercepted in will-navigate | accepted, no change |
| 8 | low | Report-a-problem screenshot | full editor capture, opt-in, gated on crashDumpsAllowed | accepted; preview wording could say so (not queued) |

Checked clean (senior-engineer plus my reads):
- IPC sender and argument guards: all handlers go through `guardedHandle`.
- Diagnostics redaction and caps.
- Update feed: fixed host, sha512, no downgrade.
- Private Browsing: partition without `persist:`, wiped on last close, permission/download/scheme denial, sandbox.
- Test hooks: unpackaged + `MM_TEST_HOOKS` + isolated data only; none touch keys or locks.
- Handoff/uiSync: ids only; editor-to-workspace only; mic meters dropped.
- Stems: a protected domain goes to the MMENC2 `encryptedSink` with `.mmenc` and the key is fetched at open; the FFmpeg encode pipes stdout straight into the sink, with no plaintext temp.
- Native RT: the command ring never drops; MIDI observer and meter overflow are counted, not blocking; allocations happen at construction only (RtEngine.h:307/465/479/710).
- Video-only: the audio service starts only via `musicAudioService()` from music IPC; covered by transportAuthority and midiCaptureHost tests.
- Changed-file i18n: `npm run lint:i18n` OK.

## Dropped-requirement check (1.6.9 scope chains)
| Scope | Last task | Result | Unaccounted -> where now |
|---|---|---|---|
| D14 patterns/regions | DAW-D14d | done | cross-track move is unit-tested only (no harness UI path yet); noted |
| D15 SMF | DAW-D15b | done | export-success dialog not harness-checked (low) |
| D16 freeze/bounce | DAW-D16c | done | none |
| D17 song + stems | DAW-D17d | done | FLAC `Duration: N/A` -> 3496b cp6 |
| D18 journey 1 | DAW-D18b | done | instrument-track inserts/sends/output MISSING; feature matrix says not available (honest); hardware rows untested |
| CARRY-5 | DAW-CARRY-5c | done | video panels' intent allowlist tightening -> 3496b cp5 |
| PQ-3 i18n | PQ-3b | partial | starter template names -> 3496b cp4 |
| PQ-5 CI | PQ-5 | partial | first CI run is in queue-hold PROC-ci-first-green-runs (needs Actions, owner); expected samplerGolden/polySynthNative failures and Linux/macOS native build -> 3496b cp7 tracking |
| PQ-6 feedback | PQ-6b | done | none |
| PQ-7 demo | PQ-7b | done | live meter `-inf` on a short demo play (optional, low) |

Honest-UI note: macOS CI is behind `MM_CI_MACOS` (off). Multi-monitor, macOS/Linux, physical MIDI controllers and high-DPI hardware are untested, as the D18b and CARRY-5 Tested-on tables already state.

## Tests (real output)
- `npm run typecheck`: clean (twice).
- MIDI tests: `node --import ./test/ts-hooks.mjs --test test/smf.test.ts test/smfProject.test.ts test/midiFileIo.test.ts` → tests 14, pass 14, fail 0.
- Snapshot and shell tests: `... test/snapshots.test.ts test/snapshotWiring.test.ts test/shellOpen.test.ts` → tests 19, pass 19, fail 0.
- Full `npm test`: tests 3264, pass 3263, fail 0, cancelled 0, skipped 1.
- `npm run build`: OK (main 2,625.69 kB, renderer built).
- `npm run lint:i18n`: OK.
- `npm run docs:map`: regenerated (1487 files) for the new src/main/shellOpen.ts.
- Not run: test:native (no native change), qa:ui (no UI change), and the harness (no UI behaviour change).

## Commits
- 22bc30b9: cp1a, MIDI caps and the protection re-check.
- The next commit (see git log): cp1b, the shell path validator, snapshot restore sealing, report, follow-up and log.

## Deviations
- Did not re-read all 331 commits line by line. Security-sensitive surfaces were reviewed in depth; UI/fidelity commits already passed their own UIREVIEW rounds and are covered by the full suite and by the qa:ui pr run in QA-1.6.9.
- No HANDOFF/CHECKLIST stage step completed; findings are recorded here and in 3496b.
