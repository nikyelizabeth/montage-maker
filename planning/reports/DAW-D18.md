# DAW-D18 complete music journey and hardening — report

Agent: claude-opus
Result: partial (journey + fix done; remainder in planning/queue/3460b-DAW-D18b-instrument-strip-busy-capture-soak.md)

## Journey status first
J1 Musician, Windows, this PC, real app + real native audio service, isolated %TEMP% data:
- Stage 1 New song: PASS (Home "New Music Project", opens in Music Studio).
- Stage 2 Record: PASS with test inputs (MIDI take from the on-screen keyboard input: pitches 60 64 67; two-input audio take on the service's manual null clock: exactly 96000 frames per input, 0 lost, 0 dropped). Physical interfaces/controllers untested.
- Stage 3 Mix (basic): PASS for audio tracks (typed -6 dB / L40 stored, stems prove -6 dB). GAP: MIDI/instrument tracks have no fader/pan in the mixer and the instrument plays at a fixed level (follow-up 3460b cp1-2). No LUFS/true-peak targets (later release).
- Stage 8 Export/reopen (basic): PASS: WAV stems (3 files), Mix as WAV/FLAC/MP3, Save, two graceful quit/relaunch cycles straight into Music Studio, same file, identical canonical music-section hash, same page (Mix), remembered MIDI input choice.
- Protected (PIN + encryption): PASS: every relaunch locked until PIN, all stems/mixes only as MMENC2 `.mmenc`, project file not plaintext, 0 plaintext recorded-audio hits in profile+outputs (scanner proven by the unprotected control run: 4 hits).
- Stages 4-7: not part of this task's acceptance (video/cover/promo later releases). Plugins: no plugin hosting, so "plugins restored" is not applicable.

## What changed and why
1. Bug fix (found by the journey): stems of audio tracks in a song with MIDI clips failed with "invalid instruments". buildInstrumentScore returns an empty track list when every instrument track is silenced (an audio-track stem solos that track; the same happens for a normal mix with an audio track soloed or all MIDI tracks muted) and the service refuses an empty instrument list. `src/main/audioRender.ts`: an instrument score with no tracks now renders audio only (nothing to play, no sampler attach). Test: `test/audioRenderInstruments.test.ts` "an instrument score with no tracks renders audio only instead of failing".
2. New in-app check `planning/app/checks/daw-d18-journey.mjs` (plain and `--protected`), results in `planning/app/shots/daw-d18-journey*.json`, screenshots `daw-d18-journey{,-protected}-{mix,reopened}.png`.
3. Docs: docs/DAW-FEATURE-MATRIX.md (1.6.9 in-progress section: proven vs not proven), docs/journeys/J1-musician.md (D18 run paragraph with timings and limits), docs/MAP.md regenerated (was stale).
Touched modules: main audio render jobs (audioRender.ts), tests, harness checks, docs. Contracts respected: no protocol change, no encryption change, protected outputs still `.mmenc` only.

## Commits
- 6f70661d cp1 music journey + stems fix
- 68461207 cp2 protected journey
- final commit: report, follow-up, STATE (this one)

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/audioRenderInstruments.test.ts test/audioEncode.test.ts`: tests 15, pass 15, fail 0.
- `npm run typecheck`: clean (tsc --noEmit, no output).
- `npm test` (full): tests 3074, pass 3073, fail 0, skipped 1.
- `npm run build`: OK (electron-vite, main/preload/renderer built).
- `npm run docs:map:check`: was "docs/MAP.md is stale" before; regenerated with `npm run docs:map` (4 lines).
- In-app: `hw.ps1 check planning/app/checks/daw-d18-journey.mjs` → 40/40 passed; `... --protected` → 45/45 passed; `c11-record.mjs` (regression, unchanged) 6/6.
- Native suite not run: no native/protocol change in the committed diff.

## Performance numbers (journey, s from first launch, plain run)
new project 11.1, MIDI take 15.1, audio take 17.8, piano edit 21.0, mixer 24.8, stems+WAV 35.1, saved 37.8, reopen+FLAC 52.2, reopen+MP3 66.0. Protected: 13.2 / 17.2 / 19.9 / 23.1 / 26.9 / 36.5 / 39.2 / 71.7 / 103.2 (each relaunch waits for unlock). Crashes 0, data loss 0.

## Findings / deviations
- Medium (journey gap, follow-up 3460b cp1-2): instrument tracks cannot be balanced (no strip fader/pan; engine ignores instrument gainDb/pan); the MIDI stem peaked about -43 dBFS for velocity-100 notes. The pending strip's text says "piano roll below" on the Mix page, which has none.
- Busy-UI capture soak: script written (`daw-d18-busy-capture.mjs`) but NOT runnable: native `setNullInput` works only on the manual clock ("no manual null clock is open"). A test-only real-time null input is native work → 3460b cp3. I tried a main-side `realtime` option first; it failed at setNullInput and was reverted (no product diff).
- Harness lessons (test-side, not product): the manual clock must be opened after the new project's own device opens (~2.5 s); Record MIDI needs transport reports, so MIDI is recorded on the project's device before switching to the manual clock; the save-dialog hook path's extension must match the chosen format (one relaunch per format).
- Device/OS matrix: only this PC (Windows 11 Home 10.0.26300), null/test audio clock, on-screen MIDI keyboard. Everything else untested → 3460b cp4.
- Codex decision: MIDI input ports are not auto-reopened on relaunch (existing safety design); "restored appropriately" = the saved choice is remembered and shown, checked via audio.midi.setup().

## Follow-ups
- planning/queue/3460b-DAW-D18b-instrument-strip-busy-capture-soak.md (instrument level/pan engine + mixer strip + UIREVIEW, real-time null input + busy soak, device/OS matrix). Original task text saved to planning/roadmap/tasks/DAW-D18-original.md.

## Manager: delete
none
