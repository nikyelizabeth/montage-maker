## STATE (updated 2026-11-19 by Claude)
Last commit: (this commit) 1.6.11 mixer: MX5d cp1-2 plugin-reported gain reduction
Done: cp1 (host header field + SlotRunner::grDb; native test: stub -6 dB -> -6.00, no GR param -> none, bypass -> 0), cp2 (sanitizePluginGr + pgr in meters; audioProtocolGr tests), cp3 store/meter wiring (stripGrOf merges pgr; Strip.tsx unchanged)
Next action: harness shot at 1280x800 with the MirageStubGr stub (cp3 screenshot), then full npm test + test:native + build, report, Status done.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Agents: claude-sonnet
Id: MX5d-plugin-reported-gain-reduction
Release: 1.6.11
Lane: A
Size: medium
Depends: MX5a-strip-gain-reduction-meters, 3530a-DAW-E3a2-service-integration-effect-inserts
Owns: native/audio-service/src/ (VST3 host insert code only), src/shared/audioProtocol.ts, src/main/audioService.ts, src/renderer/src/components/music/Strip.tsx, test/audioProtocol*.test.ts, test/audioInserts.test.ts
Must-not-touch: src/shared/music/model.ts (project format, gate G4), planning/queue-gated/, docs/MAP.md (regenerate only if a module contract changes), plugin cache/encryption code

## Goal
MX-5 part 2b: a mixer strip shows the gain reduction that a hosted VST3 plugin reports (compressors, limiters, gates), next to the built-in GR meter from MX5a. MX5a covers built-in processors only; this task owns plugin-reported GR so it is not silently dropped.

## Audio-thread note
Reading a plugin's reported value must happen off the audio thread (or as a lock-free atomic written by the plugin wrapper after process()). The RT thread never waits on IPC, disk or locks. Mark any change beyond that and stop for review.

## Checkpoints
1. Host: read the VST3 plugin's reported GR (the standard gain-reduction output parameter / `IEditController` read-only parameter or `kGainReduction`-flagged meter, if the plugin exposes one) off the audio thread and publish it as a per-insert dB value (<= 0) at the existing status cadence. Plugins that expose none report "no value" (distinct from 0). Done when: a native or stub-plugin unit test shows a stub reporting -6 dB yields -6 in the status record, a plugin with no GR parameter yields "none", and a bypassed insert yields 0.
2. Protocol: reuse MX5a's range-checked GR status field (negative or zero dB only, else refused); add only an optional "reported by plugin" marker if needed. Done when: `node --import ./test/ts-hooks.mjs --test test/audioProtocol*.test.ts` passes including a refused positive value.
3. Strip meter: the existing MX5a gain-reduction meter shows the plugin value (sum or max of the strip's inserts, as MX5a does for built-ins); hidden or "â€“" when no insert reports one. Existing meter components and tokens only. Done when: typecheck passes and one harness check at 1280x800 shows the meter moving with a stub plugin (screenshot in planning/app/shots/, committed with git add -f).
4. Stub only: tests use stub plugins; never run real installed third-party plugins (they need MM_REAL_PLUGIN_TESTS=1 and a manager schedule).

## Rules
Model sonnet (native/audio). Commit per checkpoint "1.6.11 mixer: MX5d ... (Claude)". Full `npm test` + `npm run test:native` and `npm run build` once before the last commit. Never weaken RT-safety tests.

## Manager decisions
- Plugin-reported GR is separate from built-in GR (MX5a); one meter component, two sources.
- A plugin that exposes no GR value shows nothing rather than a fake 0.
- No project-format change: GR is runtime status, never saved.
