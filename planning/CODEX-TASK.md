## STATE (updated 2026-11-12 by claude-opus)
Last commit: (cp2) engine side + region v4
Done: cp1 (97a2daa4), cp2
Next action: cp3 host side: PluginHost.cpp 7-arg pump proc, paramId map, sub-block split + setValue; MirageStubParam stub (CMake target + test/host_stub_param.cpp); automationNative pluginParam offline exact + live = offline.
Failing: none
Notes: `npm run test:handoff` added (runs mm-plugin-handoff-test.exe; direct exe calls are refused). Untracked Testing/ (empty ctest probe) -> Manager: delete.
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: DAW-E7c2
Release: 1.6.11
Lane: A
Size: large
Depends: DAW-E7c
Owns: native/audio-service/src (PluginHandoff.h region layout: per-block parameter-change area; RtEngine.h pluginParam lanes; PluginHost.cpp / host side IParameterChanges; Main.cpp only if the reply counts change), native/audio-service/test (plugin_handoff_test.cpp, rt_test.cpp, stub plugin with a readable parameter if needed: native/audio-service/test/stubs), test/native/automationNative.test.ts, docs/spec/2026-11-12-automation-native-apply.md (new section), docs/help/music/view-modes.md (one line), package.json (test:native list only)
Must-not-touch: stable 1.2.0; real-time thread rules (no IPC/disk/locks/allocation/waiting on the audio thread); project format version; src/renderer (UI is DAW-E7d); the setAutomation wire format (protocol 20) unless a reviewed reason
Tests: npm run typecheck; npm run test:rt; node --import ./test/ts-hooks.mjs --test test/native/automationNative.test.ts test/native/pluginEngineNative.test.ts test/native/pluginSlotService.test.ts test/native/audioRenderNative.test.ts; full npm test + npm run test:native + npm run build:native + npm run build before the last commit

## Goal
Play `pluginParam` automation lanes (normalised 0..1, stable VST3 ParamID) sample-accurately in hosted plugins, live and offline, through the existing plugin host process. This is DAW-E7c checkpoint 4, split off as the task allowed.

## Context (done by DAW-E7c, do not redo)
- Design: docs/spec/2026-11-12-automation-native-apply.md (sections 2-4 and the accepted review in section 7).
- `setAutomation` (protocol 20) already carries `pluginParam` lanes `{ track, kind: 'pluginParam', pos, param, pts }`; the service validates and stores them (`mmrt::AutomationSpec`), and `Controller::resolveAutomation` currently counts them as `ignored` (reply `ignored`).
- `Automation` (RtEngine.h) has per-node `vol`/`pan`/`mix[pos]` lane tables, `value(lane, sample)` = snapshotValueAt in double, cursor per lane; `fillMix` shows how per-sample curves are built for insert positions at `pos - autoPre`.
- Dry/wet automation travels with the audio block through `PluginInsert` (accMix) and `HandoffClient` (curvePrev/curveCur) so it follows the content exactly; lockstep applies it per sample.

## Checkpoints
1. Design section + review: per-block parameter changes in the handoff region (fixed-capacity area per ToHost block: up to N changes `{paramId, sampleOffset, value}`; overflow = thin to the last value per parameter per 32 samples, counted), how the host applies them (VST3 `IParameterChanges` / JUCE `AudioProcessorParameter` with sample offsets via the host's process call), and how the engine produces them (per node and insert position: lane table `param[node][pos]` -> list of lanes; changes only where the value changes, linear ramps as points every 32 samples or VST3 ramp segments). Consult `senior-engineer` (sonnet) ONCE (new shared-memory layout = security/RT sensitive). Done when: section committed with the verdict and accepted findings.
2. Engine side: `Automation` gains param lanes per (node, pos); `PluginInsert`/`HandoffClient` carry the block's parameter changes beside the audio (same block alignment as the dry/wet curve); region layout version bumped, host and service refuse a mismatched layout. Done when: plugin_handoff_test covers changes arriving in the block they belong to, overflow thinning, no allocation (rt guard).
3. Host side: mm-plugin-host applies the changes at their sample offsets before processing the block. Done when: a stub with a readable gain parameter (add `MirageStubParam` if no stub exposes one) renders a 0 -> 1 parameter ramp offline and every output sample matches the expected value within the stub's own parameter smoothing (exact if the stub applies parameters per sample), and live equals offline after the handoff latency.
4. Reply: `ignored` no longer counts pluginParam lanes of running slots; help line updated ("plugin parameter lanes play").

## Manager decisions (made by DAW-E7c, claude-opus)
- The audio thread never evaluates easing or tempo; TS compiles everything into linear/hold breakpoints (unchanged).
- Content alignment rule stays: lanes before an insert are evaluated at `pos - arrival`; parameter values travel with their audio block like the dry/wet curve.
- Master pan stays ignored (the engine has no master pan); instrument-slot (slot -1) dry/wet and parameters are a later task.
- Main sends at most 10 Hz with content dedupe; modes/overrides come from DAW-E7d (main plays every lane in read until then).
