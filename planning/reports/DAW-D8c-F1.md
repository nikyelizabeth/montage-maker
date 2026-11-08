# DAW-D8c-F1 report

Agent: Codex, 2026-11-06
Result: done

Creator journey: mixed audio/instrument Play and Locate now share a start sample. Protected MIDI-only export and cancellation succeeded; no release gate claimed.

## Bounded acceptance and modules
Item 1: measure the two first-sound samples at Play and a later Locate; fix only above 480 samples. Services (instrumentLive/audioPlaybackIpc), native audio test capture/RT command drain, native test fixture, existing help/contracts and harness checks. Item 2 was already complete at 3328a22; do not redo it. Item 3: package product instrument capability, protected MIDI-only export and mid-render cancellation; only new harness scripts.

Item 1 commit: a8aeef4 (Codex). Item 2 inherited commit: 3328a22 (Claude). Item 3 commit: cc1b951 (Codex).

## Item 1
Real native service, manual null clock, one streamed audio source hard left and one built-in instrument hard right in the SAME graph/capture. Before fix:
`MEASURE {"position":0,"audio":0,"instrument":960,"gap":960}`
`MEASURE {"position":192000,"audio":0,"instrument":960,"gap":960}`
After sharing MIDI score origin with transport atSample:
`MEASURE {"position":0,"audio":960,"instrument":960,"gap":0}`
`MEASURE {"position":192000,"audio":960,"instrument":960,"gap":0}`
`PASS play and stopped locate: first-sound offset within one 480-frame block`
Actual app IPC separately verifies playing Locate: after advancing4800, Play position3840, playing locate position195840 (origin192000 plus3840); Stop before pending start remains stopped. Screenshot: planning/app/shots/codex-instrument-transport-f1.png (real Music Studio, inspected).

Independent Codex review accepted after fixing two blockers: scheduled Play surviving immediate Stop; compaction allowing unbounded command pops. Immediate Stop supersedes older pending Play; timed Stops and later Play keep ordering. Drain has independent256-pop budget. Native regression covers this across64/256/512/1024/4096 callback sizes with guarded allocation checks. Sonnet requested by rules was unavailable among callable models; inherited Codex used (deviation). Reviewer ran no tests; all outputs below are executor outputs.

## Validation (actual output)
- Requested targeted tests: `tests 8 / pass 8 / fail 0`.
- audioPump, instrumentLive, rtIsolation: `tests 28 / pass 28 / fail 0`.
- `npm run typecheck`: exit0, `tsc --noEmit`.
- `npm run build`: exit0;310 main,2 preload,452 renderer modules. Existing ineffective dynamic import warnings remain.
- Native build: exit0; all native targets built. Existing DSP float-conversion warning remains.
- `hw.ps1 test-rt`: `immediate stop cancels older scheduled starts; later play and timed stop survive`; `ALL PASSED` (after final bounded-drain rebuild).
- `hw.ps1 test-native`: `tests 48 / pass 48 / fail 0 / skipped 0` (planning/reports/DAW-D8c-F1-native-test.txt).
- Full suite rerun: `tests 2303 / pass 2302 / fail 0 / skipped 1` (planning/reports/DAW-D8c-F1-npm-test.txt).
- Initial full suite:2301 pass,1 fail,1 skip. Verbatim failure: `pump: a refused chunk fails the load and the clip is unloaded (credit is still returned)` / `Error: EPERM, Permission denied: \\?\C:\Users\nickh\AppData\Local\Temp\mm-pump-tsqLWh`. Targeted and full reruns passed without test changes/quarantine.
- `npm run docs:map:check`: `docs/MAP.md is current.`

## Item 3 completed
New codex-instrument-export-safety.mjs: real app opens sealed project; only instrument MIDI has audio content; exports MMENC2, authenticates/decrypts in memory, RIFF bytes1152044 and peak36398. Scan includes child TEMP/TMP (redirected to fresh scratch), whole isolated profile and work folder, searches unique project marker and256-byte PCM signature. No hits. Cancel only after encrypted .part exceeds1024 bytes; job cancelled, final and .part absent, scan clean. No plaintext decrypted output written to disk.
`PASS protected MIDI-only export: authenticated audible WAV in MMENC2`
`PASS plaintext scan: isolated profile, work and child TEMP contain neither project marker nor rendered PCM`
`PASS mid-instrument cancellation: encrypted PCM had been written; cancelled job leaves no final or partial output and no plaintext`
Packaged locally with development identity, --dir --publish never, under fresh TEMP. Shipped resources/audio-service binary run with --instruments, WITHOUT --test-hooks: prepare/activate/retire succeed; render48000 frames, peak36324; test observers refuse and virtual MIDI devices absent.
`PASS packaged service --instruments without --test-hooks: prepare/activate/retire, audible offline render, test observers and virtual devices disabled`
Artifact: C:\Users\nickh\AppData\Local\Temp\mm-f1-packaged-EbUDcy\win-unpacked. This checks the shipped native executable, not a full packaged GUI journey.

## Failures corrected during harness development / limits
Profile scan initially EBUSY on live Chromium databases: stop app before complete scan. Then transient ENOENT lockfile disappeared during enumeration: ignore only ENOENT, all other scan read errors fail. Instrument startup initially refused480-frame null buffer (unsupported); use512-frame service callback, retain480-sample acceptance threshold. Product packaged host initially needed clock device: open paced null clock, no test hooks. App Stop snapshot initially used old heartbeat: wait450ms for idle250ms heartbeat. One app restart failed `Cannot start http server for devtools` / port9392 bind error; later check creates project directly from isolated fixture instead of500ms helper restart and passes. Native diagnostic fields are test-hook-only control-thread scans; no callback work added. Timing evidence is deterministic null clock, not physical loopback under OS stalls.

## Entry dirt and decisions
Dirty on entry, untouched/excluded: planning/app/checks/{codex-daw-soak-report,codex-daw-soak,codex-instrument-play-export,codex-instrument-protected-reopen,codex-midi-inputs,codex-midi-outputs,codex-music-visibility,codex-qa-recording-lock}.mjs and planning/app/checks/lib/fresh.mjs. Planning task/report files were ignored by Git; explicitly stage only new checks/evidence intended for this task. Codex decision: retain20ms feed lead and align audio to it rather than remove MIDI scheduling safety margin. No stable checkout/data access, push, tag or publication.


