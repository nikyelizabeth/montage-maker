# R12a-G3-CLAP-native-modes-gui — report

Agent: claude-opus
Result: done
Journey status: no creator journey changes (native plugin host + service only; app side stays dark, no UI).

## What and why
Finishes checkpoint 2 of R12a-G3-CLAP-native and prepares checkpoint 3 (G4 request). Touched modules: audio
(native/audio-service: test fixture, CLAP host unit, plugin host editor window, service path validator, CMake) and tests
(test/native). Contracts read: native/audio-service/README.md, docs/MAP.md.

| cp | Done | Evidence |
|---|---|---|
| 1 Isolation modes + RT | CLAP fixture in shared (CLAP, VST3, CLAP in 1 process), grouped (CLAP + VST3), individual hosts next to the VST3 stub gain, each paced in real time (Pacer, 5 ms blocks); unload keeps the others; last member ends the process. New `MirageStubClapPCRASH.clap` (null write in process after 24000 frames): in group A (VST3 gain, CLAP gain at state 0.25, PCRASH) only the PCRASH unit is blamed (crash counted, bypassed, restarted alone); the VST3 and CLAP mates restart with collateral 1, no crash, CLAP mate state restored; group B and the individual CLAP untouched. | `paced wet blocks: a 77/79 b 77 c 77 f 77 h 77 d 77 e 77`; `after the first crash: x crashes 1 collateral 0 grouped 0 bypass 1 \| a crashes 0 collateral 1 \| b crashes 0 collateral 1 restored 1 \| c 0/0 \| d 0/0`; `recovered: a wet 135/135 b wet 135 c wet 136 d wet 136` |
| 2 Events | Fixture param id 7 "gain" 0..1 applied at its event offset; new classes `clapnotes` (CLAP dialect, 0.25 while held) and `clapmidi` (MIDI dialect only, 0.5 while held; each ignores the other dialect's events). Test checks exact samples: gain 0.25 @64 and 1.0 @200 in one block, 0.125 @0, 0.75 @255, unknown id ignored, state holds the automated value; note on @100 / off @50 / four edges at 10/20/30/40 for both dialects. | `block with 0.25 @64 and 1.0 @200: exact`, CLAP-dialect + MIDI-dialect sections pass |
| 3 Editor | Fixture gui ext: Win32 child window fixed 320x200, can_resize false. Through the editor protocol: shown at 120,140 (336x239 outer, flags 0 = not resizable), plugin child embedded 320x200 visible, tool window, no focus taken; move keeps the size; hide; show; close (child destroyed); reopen; close-and-wait; 96134 exact lockstep blocks, 0 wrong, 0 editor faults. | `shown: rect 120,140 336x239 flags 0`, `plugin child: 320x200`, `moved: rect 300,200 336x239`, `reopen: acked 1 status 1 state 1 reason 0` |
| 4 Service path | `validPluginPath` accepts `.clap` only `#if MM_CLAP`; `mm_clap_configure(mm_audio_service)`; stage-folder check is extension-agnostic (comment updated). New test/native/clapSlotService.test.ts: trusted CLAP slot ready with latency 576 (2 x 256 + CLAP 64), unknown CLAP uid -> refused load-failed, crash -> restarted + forced bypass, remove; sandboxed LPAC slot from main's real stager (single .clap file), stage deleted on remove. App side dark (pluginSlotProtocol still .vst3 only, no .clap discovery). | clapSlotService 2/2 |
| 5 G4 request | planning/approvals/G4-CLAP-plugin-format-REQUEST.md (format enum, CLAP filter lift behind a capability, non-destructive missing CLAP, migration none, older-build behaviour, recommendation: per-slot v2 for CLAP slots so older builds say "newer version" instead of "could not be read"). Checkpoint 3 NOT implemented. | file |

## Bugs found and fixed (CLAP path)
1. Reopening a CLAP editor failed (`status 3 state 4 reason 2` = create failed): this JUCE version's
   `createEditorAndMakeActive` refuses while `activeEditor` is set, and only the editor's owner clears it. JUCE's own VST3
   window calls `processor.editorBeingDeleted (this)` in its destructor; ClapEditor did not. Fixed in ClapInstance.h.
2. The CLAP editor took the foreground on show (4/4 runs). Bisected: foreground was already the editor before the plugin's
   child existed, and not related to resizability; root cause is JUCE `TopLevelWindow::visibilityChanged()` ->
   `toFront (true)` (SetForegroundWindow) on every show. With that step skipped the test passed (foreground stayed on the
   previous app window). Applied to CLAP editors only (`EditorWindow` `quiet` flag set when the unit is a ClapInstance),
   because VST3 path behaviour is outside this task. VST3 editors still request activation on show (the VST3 test passes
   because the OS foreground lock refuses it): follow-up 3710b1b.

## Commits
- dcfefb27d cp1-3 (fixture, mm-clap-host-test, ClapInstance.h editorBeingDeleted, PluginHost.cpp quiet CLAP editor window, CMake, TS wrappers)
- efb798157 cp4 (Main.cpp validPluginPath, mm_clap_configure(mm_audio_service), clapSlotService test)
- (final) cp5 G4 request, report, STATE, log, follow-up 3710b1b

## Tests (real output)
- `npm run typecheck`: clean.
- clapHostNative + clapScanNative + pluginHostNative + pluginGroupNative: `tests 6, pass 6, fail 0`.
- clapSlotService: `tests 2, pass 2`; pluginSlotService (rebuilt service): `tests 11, pass 11`.
- `npm run build`: ok.
- Full `npm test`: `tests 5207, pass 5189, fail 10, skipped 8`. None in code this task touched (npm test does not run
  test/native; no src/ change). Failures:
  - ffmpegProtocolWhitelist "every direct FFmpeg spawn site has a recorded whitelist decision": `src/main/mmencOutput.ts`
    from 570c49a6c (3600s3h2) — fix already queued as queue/3700a0-FIX-ffmpeg-whitelist-mmencOutput.md.
  - mmencOutput "sealed output mp4/webm/mkv" (3): `Option mmenc_keyfd not found` — vendor ffmpeg not rebuilt with mmenc
    (570c49a6c notes the owner build:ffmpeg is pending).
  - rtEngine "native real-time core: all headless tests pass": exit status null after 110 s under 8-way concurrency;
    re-run alone: `✔ native real-time core: all headless tests pass (90272ms)`.
  - FFV1 round trip, PQ metadata x265, single pass vs picture stream, real public-safe segment chain, LTC loopback
    self-test (5): FFmpeg/video and timecode tests unrelated to native plugin hosting; not investigated here (vendor
    FFmpeg state). Untouched by this task.
- `npm run test:native` (same file list, TAP to a temp file): the combined run did NOT finish within the agent's
  20-minute background limit (stopped). Before it stopped, the first 14 files had reported `ok` 102 times, `not ok` 0 times
  (through pluginSandboxNative). The other 8 files passed when run separately: pluginHostNative + pluginGroupNative (in the
  6/6 run), pluginSlotService 11/11, pluginHostingService + pluginScanNative 8 pass / 1 skip (real plugins opt-in),
  pluginEngineNative + pluginInstrumentNative 4/4, perfService 1/1. I did not find which file stalled the combined run
  (the TAP output arrives in file order, so one slow or hung file holds back every file after it). Treat test:native as
  partial evidence; follow-up 3710b1b re-runs it.

## Deviations / notes
- PluginHost.cpp change is outside the "CLAP branch only" Owns wording by one shared class (EditorWindow gained a flag);
  behaviour for VST3 editors is unchanged (flag false). Recorded; VST3 fix queued.
- docs/MAP.md: `npm run docs:map:check` says stale, but regenerating it in this worktree would count untracked scratch
  files of other work (test/j2kProbe.scratch.test.ts, test/tmpMeasureFrameDrift.test.ts) and src/main is already off by one
  from 570c49a6c (mmencOutput.ts). MAP left as committed. Manager: regenerate MAP on a clean tree (counts after this
  task: tests/native +1 = clapSlotService.test.ts).
- The CLAP native tests are not in the `test:native` script (package.json not owned): follow-up 3710b1b checkpoint 2.
- Editor windows appeared on the visible desktop during the native editor test (existing pattern of pluginHostNative;
  shown without activation); no foreground use.
- Temporary trace file C:\Users\nickh\AppData\Local\Temp\mm-clap-gui-dbg.txt was written by a debug build of the fixture
  during diagnosis (outside the repo; trace code removed before commit).

## Session 2026-11-20 (claude-opus): task re-promoted after completion
The runner put this task back in CODEX-TASK.md as `Status: ready`, but it was already finished. I checked HEAD:
628b2ccdd (cp5) is an ancestor of HEAD, and the cp4 `.clap` validator in Main.cpp, test/native/clapSlotService.test.ts
and the G4 request are all present. Its follow-up 3710b1b also landed (6ede2a0a1), yet
planning/queue/3710b1b-R12a-editor-focus-vst3-and-clap-tests.md is still in the queue. Manager: delete or hold that
file so it does not run twice. I did not redo any work and changed no code. The task is closed as done again.

## Follow-ups
- planning/queue/3710b1b-R12a-editor-focus-vst3-and-clap-tests.md (VST3 editor focus fix; CLAP tests into test:native).
- G4 approval for checkpoint 3 (planning/approvals/G4-CLAP-plugin-format-REQUEST.md), manager.
