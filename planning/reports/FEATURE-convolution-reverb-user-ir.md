# FEATURE-convolution-reverb-user-ir — report

Agent: claude-opus
Result: partial (cp1–cp3 done, cp4 code + jsdom done; harness screenshots, Ctrl K command, help page, full checks → planning/queue/3591a0b-FEATURE-convolution-reverb-user-ir-finish.md)

## Journey status
Music Studio (behind `musicStudio`): a creator can now pick **Own file** as the convolution reverb's IR source and use **Import impulse response…** to load a WAV/AIFF (mono, stereo or 4-channel true stereo, up to 12 s). The file is a normal project source (protected projects: protected project media, decrypted in memory), plays live and in the mix export identically, and a file that cannot be used says why while the built-in space plays (never silence). Not yet: in-app screenshots, help page steps, Ctrl K command. No passing journey stage regressed in the tests run (see Tests; two unrelated failures listed).

## What and why
- **Data model (cp1)**: `MusicInsert.ir = { source }` names a `MusicSource` (which already stores name, channels, original rate, length); the 8-parameter layout is unchanged (p7 = source). `src/shared/music/convIr.ts`: refusal rules (`convIrRefusal`: zero length, not 1/2/4 channels, > 12 s), `convIrState` (built-in / user / fallback with reason), `sectionIrSources`, import-reply checks. `setInserts` takes optional `sources` (same undo step), `sectionRefs` includes IR sources. Unknown fields inside `ir` survive; a malformed `ir` never makes a project corrupt.
- **Main (cp2)**: `PlaybackSession.doSync` loads IR clips through the same resolver + `ClipPump` as audio clips (keys `ir:`/`ir2:<source>`); the file itself is re-checked before anything streams; a 4-channel IR streams as two stereo clips with an unmixed channel pick (`decodeToStereo` `pick`, `pickChannels`). Protected media: the resolver's in-memory decrypting stream goes straight to the decoder (no path, nothing staged).
- **Engine (cp3)**: protocol **28**, field-level: optional `ir { clip, clip2?, channels }` on a convolution reverb position in graph chains and `setInsert`. Native `parseInsertFields` validates it; `InsertSpec` carries `irClip/irClip2/irCh`; `Controller::syncConv` builds the user convolver on the control thread from the clip store (`userIrReady` = every page present, `buildUserConv` de-interleaves, decay trim applies, `userConvTag` bit 63), keeps the existing attach/crossfade/collect lifecycle; a user IR that cannot be built plays the built-in IR under the same tag (no rebuild loop).
- **Editor (cp4, code)**: `source` parameter no longer hidden (Built-in / Own file); `fx/ConvIrPanel.tsx` (shared `Button`, readout `name · length · layout`, fallback reason, inline refusal) shown under the decay drawing in `InsertStrip`; IPC in `store/convIrImport.ts` (UI-layer ratchet); chain edit `withUserIr` in `fx/convIrImport.ts`.

## Codex decisions
- **`ir` field instead of a separate `setInsertIr` message** (task text named the message): the graph is the only copy of every chain (3589a), so a field rides along with graph swaps, insert-only updates, offline renders (`patchSpecInsert`) and service restarts with no extra state to replay. Same protocol number and field-level gate the task asked for.
- **Stored form `{ source }` only**: layout/rate/length already live in the `MusicSource`; duplicating them on the insert could disagree.
- **4-channel IR = two stereo clips** with a channel pick, so the native clip store (interleaved stereo) and the pump stay unchanged.
- **Owns deviations**: `src/main/audioDecode.ts`, `src/main/audioPump.ts`, `src/main/audioEngine.ts` (clip pipeline = "src/main IR decode + attach"), `src/shared/audioGraph.ts`, `src/shared/audioPlayback.ts`, `src/shared/music/model.ts` (setInserts sources), `src/renderer/src/components/music/InsertStrip.tsx` (mounts the panel), `src/renderer/src/store/convIrImport.ts` (UI-layer rule: views never call IPC), protocol-version assertions in 6 test files.

## Commits
- 98292a288 cp1 data model
- 14e32b76a cp2+cp3 IR clips + protocol 28 `ir` field + native build
- (this commit) cp4 code: editor panel, source shown, jsdom test, report, follow-up

## Tests (real output)
- `npm run test:rt`: **ALL PASSED**. New "convolution reverb with a user IR clip": user IR clip holding the built-in studio room == built-in IR sample for sample; missing clip falls back to built-in; source 0 ignores the clip; another IR changes the sound; offline vs real-time max |diff| **0** at 64/128/512 for workers 0, 1 and 3; no allocation while rendering.
- `npm run build:native`: built (Main.cpp, rt_test.cpp, dsp_test.cpp compiled; warnings only, pre-existing C4244 in dsp_test).
- TS: convIr 6/6, convIrLoad 5/5 (stereo/mono/4-ch loads, refusals: >12 s, 3 ch, 6 ch, zero length, unreadable; protected stream), convIrPanel 4/4, audioInsertsCompat (new fixture `chains-1.6.12-conv-user.json` byte-identical), audioInserts, insertEditor, audioPump, audioGraph, audioEngine, audioProtocolV2, architectureScaffolding: pass. `npm run typecheck`: clean.
- Full `npm test` (dot reporter, before the ratchet fix): 3 failures:
  1. `architectureScaffolding` UI-layer ratchet (my ConvIrPanel called IPC) — **fixed**, re-run passes.
  2. `polySynthNative.test.ts`: "native test binary is stale: run npm run build:native" — mm-synth-test.exe was not relinked by the incremental build after RtEngine.h changed (known mtime false-fail, CURRENT-RULES 2026-11-09 18:32); agents cannot touch timestamps. Follow-up re-runs after a full native build.
  3. `recordingLock.test.ts` "writer-only lock fallback…": `TypeError: copy.every is not a function` (line 80). Not in any file this task touched (recording lock / key vault area, last changed by 2619c406c). Recorded for the manager; not quarantined.
- Not run yet: `npm run test:native`, `npm run build`, full `npm test` after the last commit (follow-up cp6).

## In-app checks
None this session (follow-up cp1: harness desktop-mode shots 1366x768 + 1440x900, Mirage + Light, every theme reviewed).

## Not done / follow-ups
- planning/queue/3591a0b-FEATURE-convolution-reverb-user-ir-finish.md: Ctrl K command (`shared/commands.ts` registry), harness screenshots + all-themes review, fidelity table, help page + DAW-FEATURE-MATRIX + THIRD-PARTY-AUDIO + UI feature inventory, test:native, full npm test, build. UI review 3591a1 stays queued after it.
- Engine sample-rate change without a re-sync keeps the old IR (as in the parent); a sync after a rate change reloads the clip at the new rate.
- Manager: delete — none.

## Re-promotion 2026-11-21 (claude-opus)
Agent: claude-opus
Result: done (stale re-promotion, no code change). All six checkpoints were already shipped: cp1–cp4 in 98292a288, 14e32b76a, b4e49db7f; the finish follow-up 3591a0b in aef8b572c, 1902545f8, b0af0eba7, cad6c9484 (full npm test, test:native, test:rt, build there); review fixes d485433cd. Re-run on HEAD c7a64bf18: `node --import ./test/ts-hooks.mjs --test test/convIr.test.ts test/convIrLoad.test.ts test/convIrPanel.test.tsx test/convIrCommand.test.tsx test/audioInsertsCompat.test.ts test/insertEditor.test.tsx` → tests 48, pass 48, fail 0 (includes chains-1.6.12-conv-user.json byte-identical round-trip). Working tree was dirty on entry (planning/app shots/checks, journeys results, benchmarks, CODEX-TASK.md, REPORT.md); none of it was committed.
