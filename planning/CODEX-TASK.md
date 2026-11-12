## STATE (updated 2026-11-12 by claude-opus)
Last commit: (cp2) setAutomation protocol 20 + main sender
Done: cp1 (design 38b12492), cp2 (shared/music/automationWire.ts, audioProtocol setAutomation v20, AudioEngineSession.queueAutomation/flushAutomation 10 Hz + dedupe + rebuild resend, PlaybackSession.doSync queues the section's automation, PluginSlotRelay.positionOf; native still protocol 19 so main refuses setAutomation locally until cp3)
Next action: cp3 — native: Main.cpp setAutomation staging (mirror AutomationStager) + kProtocolVersion 20; RtEngine.h Automation object/CmdType carried by Swap, per-sample volume/pan/pluginMix apply (design section 4 + 7); PluginHandoff mix curve; OfflineRender copies lastAutomation; native test test/native/automationNative.test.ts.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: DAW-E7c
Release: 1.6.11
Lane: A
Size: large
Depends: DAW-E7b
Owns: src/shared/audioProtocol.ts (setAutomation command + PROTOCOL_VERSION bump), src/shared/music/automation*.ts, src/main/audioEngine.ts (send the snapshot), src/renderer/src/store (snapshot rebuild on edit/mode change), native/audio-service/src (Main.cpp setAutomation handler, RtEngine.h snapshot handoff + per-sample apply, OfflineRender.h), native/audio-service/test, test/automation*.test.ts, test/native/automationNative.test.ts, package.json (test:native list only), docs/spec (design note)
Must-not-touch: stable 1.2.0, real-time thread rules (no IPC/disk/locks/allocation on the audio thread), plugin host processes (mm-plugin-host) except a parameter-change path if cp4 is reached, project format version

## Goal
Apply the automation snapshot built by `src/shared/music/automationSnapshot.ts` (DAW-E7b cp2 TS half) in the audio service, sample-accurately, identically live and offline. This is the native half of DAW-E7b cp2.

## Context (already done, do not redo)
- `buildAutomationSnapshot(section, { gen, tempo, modeOf, overridden, installed })` -> `{ gen, lanes: [{ track, kind: volume|pan|pluginMix|pluginParam, slot?, param?, pts: [sample, value, hold] * n }] }`; `snapshotProblem` validates (caps 256 lanes, 65536 points/lane, 262144 total); `snapshotValueAt(pts, sample)` is the reference evaluator: before first / after last point the end value holds, hold flag keeps v0 until the next point, else `v0 + (v1 - v0) * ((s - s0) / (s1 - s0))` in double.
- Units: `volume` = dB ADDED to the strip's gainDb (engine gain = dbToLin(gainDb + v), clamp to MAX_GAIN); `pan` replaces the strip pan; `pluginMix` replaces the slot dry/wet; `pluginParam` = normalised 0..1 plugin parameter (stable VST3 ParamID).
- Native today (explore notes): graph swap via SPSC `Command{CmdType::Swap, Graph*}` applied at an exact sample (RtEngine.h ~:415/:1211/:2232), gain/pan per-sample glide (kSlewSamples 256, renderTrack ~:1615), send level fixed per graph (SendTap ~:274), plugin dry/wet `PluginInsert::mix` atomic with glide (PluginHandoff.h ~:192/:255), offline render = same engine (OfflineRender.h, floatHash parity test test/native/audioRenderNative.test.ts). No plugin parameter path exists.

## Checkpoints
1. Design note + review: write the handoff design (new `CmdType::Automation` carrying an immutable, pre-allocated snapshot built on the control thread; retired like Graph; per-track lane pointers resolved at build time by track/slot id; audio thread does a forward-only cursor per lane per block, binary search only after a seek) as a section in docs/spec (or the audio-service design doc). Consult `senior-engineer` (sonnet) ONCE on it before coding. Done when: design section committed with the review verdict and accepted findings.
2. Protocol + main: `setAutomation { gen, lanes }` in audioProtocol.ts (PROTOCOL_VERSION +1, validated with `snapshotProblem` in main and again in the service); main sends it after setGraph and whenever the snapshot changes (debounced, never per point drag frame faster than ~30 Hz). Done when: protocol tests pass (existing protocol test files + a new case for setAutomation, oversize/invalid refused).
3. Native apply: volume, pan, pluginMix applied per sample from the snapshot (automation replaces the glide target for that sample; a lane absent = static value with the existing glide). Offline render uses the same code. Done when: a native/offline test renders a linear pluginMix ramp (0 -> 1 over 4096 samples) on MirageStubGain over a DC input and every output sample equals the expected value computed from `snapshotValueAt` with the same float formula (exact), AND the existing realtime-vs-offline floatHash parity test still passes; `npm run test:rt` passes (no allocation/locks: reuse the rt_test allocation guard if present).
4. (if time) pluginParam: parameter change path service -> mm-plugin-host (sample-offset parameter queue per block, VST3 IParameterChanges). Otherwise split to a follow-up 3570b1 with this text.
Full `npm test`, `npm run test:native`, `npm run build:native` + `npm run build` before the last commit.

## Manager decisions (made by DAW-E7b, claude-opus)
- The audio thread never evaluates easing or tempo: TS compiles; native only interpolates linearly or holds (exactness by construction; eased curves are tessellated every 64 samples).
- Send-level automation is NOT in the snapshot yet (no automation prop for sends exists); add a `sendLevel` prop + kind in a later task rather than widening this one.
- Lanes in `off` mode, lanes overridden by a live gesture and plugin lanes whose plugin is missing are left out of the snapshot (static value plays).
- No new IPC surface beyond the existing audio command set (the new command rides the existing audio protocol channel).
