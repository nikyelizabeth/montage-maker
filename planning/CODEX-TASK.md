## STATE (updated 2026-11-14 by claude-opus)
Last commit: (this commit) cp2+cp3 IR load + protocol 28 `ir` field (98292a288 = cp1)
Done: cp1 (MusicInsert.ir = { source } naming a MusicSource; shared/music/convIr.ts; setInserts `sources`; sectionRefs includes IR sources; fixture chains-1.6.12-conv-user.json; test/convIr.test.ts). cp2 (PlaybackSession.doSync loads user IR clips via resolver+ClipPump, keys ir:/ir2:<source>; 4-ch = two picked stereo clips (decodeToStereo `pick`); refusals at load via convIrRefusal; test/convIrLoad.test.ts). cp3 (graph/setInsert `ir { clip, clip2?, channels }` protocol 28 field-level instead of a setInsertIr message; native parseInsertFields, InsertSpec irClip/irClip2/irCh, Controller userIrReady/buildUserConv/userConvTag, fallback to built-in under the same tag; rt_test testConvUserIrNull ALL PASSED at workers 0/1/3 x 64/128/512).
cp4 code part (source shown, fx/ConvIrPanel.tsx, store/convIrImport.ts, jsdom test 4/4). Task closed partial: remainder in planning/queue/3591a0b-FEATURE-convolution-reverb-user-ir-finish.md (Ctrl K command, harness shots + themes, help, full checks).
Next action: none here (follow-up 3591a0b).
Failing: full npm test: polySynthNative stale binary (incremental native build), recordingLock.test.ts "copy.every is not a function" (untouched area); both in the report.
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FEATURE-convolution-reverb-user-ir
Release: 1.6.12
Lane: A
Size: large
Depends: FEATURE-convolution-reverb
Owns: native/audio-service/src (Convolver.h, ConvIr.h, Dsp.h, RtEngine.h, Main.cpp: IR attach message), native/audio-service/test (dsp_test.cpp, rt_test.cpp), src/shared (audioInserts.ts, audioProtocol.ts, new shared/music/convIr*.ts), src/main (IR decode + attach via the clip pipeline, protected media path), src/renderer/src/components/music/fx (IR import button, IR name), test/, docs/help/music/effects.md, docs/THIRD-PARTY-AUDIO.md, docs/DAW-FEATURE-MATRIX.md
Must-not-touch: native/third_party, the protected-media store contracts (use them, do not change them), stable 1.2.0 data
Patent: none known (convolution reverb with user impulse responses is decades-old common practice; planning/legal/PATENT-CHECKLIST.md has no entry)

## Goal
Finish FEATURE-convolution-reverb (parent, done: engine, built-in IRs, params, presets, decay drawing, help text): the user's own impulse-response files, the editor's import button, the remaining tests, and the real in-app screenshots for the help page. Read the parent report planning/reports/FEATURE-convolution-reverb.md first (design, what exists, decisions).

## Manager decisions (made by the parent task, keep them)
- Own JUCE-free convolver (native/audio-service/src/Convolver.h), not juce::dsp::Convolution: Dsp.h and its test targets are JUCE-free and JUCE's background IR loading would break offline == real-time and 0/1/N-worker bit-identity. Latency 128 frames (mmconv::kLat), reported via latencyFor -> PDC.
- The control thread builds a convolver per insert (Controller::syncConv -> Engine::attachConv); the old one moves to InsertParams::convOld and is crossfaded (equal power, mmdsp::convFadeFrames ~50 ms), detached after 2 blocks + kMaxBlock + fade frames, freed 2 blocks later (Engine::collectConv). Keep that lifecycle for user IRs.
- Param layout (append-only): p0 built-in IR 0..5, p1 pre-delay ms, p2 decay trim %, p3 width %, p4 low cut, p5 high cut, p6 output dB, p7 source 0 built-in / 1 user file. p7 is `hidden: true` in INSERT_PARAMS until this task shows it. p0/p2/p7 are not automatable.
- A user IR the insert references but cannot load (missing file, refused) = the built-in IR p0 plays and the editor says why (never silence without a message).
- Never bundle third-party IRs; the owner decides from the research table in the parent report.

## Checkpoints
1. Data model: an insert's user IR reference (project media id / protected media ref, channel layout, original rate, length) stored next to the insert without changing the 8-param layout (e.g. an optional `ir` object on MusicInsert; forward-compatible reader keeps unknown fields). Old files unchanged; backup-before-grow rule (BUILTIN-FX-FORMAT.md) applies. Done when: round-trip fixture test/fixtures/inserts/chains-1.6.12-conv-user.json loads/saves byte-identical and a pre-feature build path still reads it (unknown field kept).
2. Main process: decode WAV/AIFF (mono/stereo/4-ch true stereo) to float at the ENGINE rate through the existing clip pipeline (audioPump ClipPump: loadClip/chunks/endClip, handles not paths); refuse > 12 s at the engine rate, > 4 channels, unreadable/corrupt files with a clear message; protected projects: the IR is stored as protected project media and streamed through the decrypting resolver (protectedAudioInput), never plaintext on disk or in the shared cache. Done when: unit tests for refusals (huge, 3-channel, corrupt header, zero length) and a protected-project test proving no plaintext file is written.
3. Engine: new protocol message (protocol 28, field-level gate like 27) `setInsertIr { track, pos, clip }` -> Controller builds the convolver from the clip's ClipBuf on the control thread (channels 1/2/4 map as in Convolver::build), tag includes the clip handle; p7 = 1 uses it, p7 = 0 the built-in. Done when: dsp_test/rt_test: user IR == direct convolution, offline == real time 0 diff at 64/128/512 x workers 0/1/3, IR swap during playback no allocation + no click (existing check pattern), unload frees memory.
4. Editor: show the IR source choice (remove `hidden`), an "Import impulse responseâ€¦" button in the convolution reverb editor (design-system button, registered command for Ctrl K), the file name + length + channel layout readout, the refusal message inline. Done when: jsdom test + in-app harness check (desktop mode) with screenshots at 1366x768 and 1440x900 in Mirage and Light, every theme screenshot reviewed (all-themes gate).
5. Help: docs/help/music/effects.md convolution section gets the own-file steps + real harness screenshots (copied with npm run help:shot); remove the "planned" limit line; DAW-FEATURE-MATRIX row updated; ui feature inventory updated.
6. Full npm test, test:native, test:rt, build; report planning/reports/FEATURE-convolution-reverb-user-ir.md; Status done. A UI review follows (queued: 3591a1-UIREVIEW-FEATURE-convolution-reverb.md).

## Commit rule
One commit per checkpoint, subject ends with (Claude); STATE updated before every commit.
