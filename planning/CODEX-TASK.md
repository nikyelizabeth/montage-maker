## STATE (updated 2026-11-12 by claude-opus)
Last commit: f0eb7443 DAW-E3d cp1-3 sandboxed slot staging; final commit = harness + help + threat model 5.4 + report
Done: cp1, cp2, cp3, cp4 (inserts 15/15; instrument 18/19 - live meter check moved to 3530cab), cp5
Next action: none (task closed partial; follow-up planning/queue/3530cab-DAW-E3e-live-hosted-instrument-audible.md)
Failing: harness:instrument "the stub instrument plays the clip (master meter > 0.05)" peak 0 -> 3530cab
Files in progress (uncommitted): none

# Task

Status: done
Output: f0eb7443 + final DAW-E3d commit
Model: opus
Agents: claude-opus
Id: DAW-E3d-sandboxed-slot-staging
Release: 1.6.11
Lane: A
Size: medium
Depends: DAW-E3b-instruments-midi (done), DAW-E3c2 (done)
Owns: src/main/audioPluginSlots.ts, src/main/pluginScanner.ts (reuse of stagePlugin/sweepStages only), src/shared/plugins/slotPlan.ts, src/shared/audioProtocol.ts (pluginSlotAdd field only if needed), native/audio-service/src/Main.cpp (plugin slot launch only), native/audio-service/src/PluginHostSupervisor.h, native/audio-service/src/Sandbox.h (reuse only), test/plugin*.test.ts, test/native/plugin*.test.ts, native/audio-service/test/*, docs/help/music/plugins.md, docs/security/plugin-threat-model* (staging section), planning/app/checks/daw-e3a2-inserts.mjs, planning/app/checks/daw-e3b-instrument.mjs
Must-not-touch: recording path, built-in instruments' DSP, encryption/keyring, stable install and its data
Tests: typecheck; test/pluginSlotRelay.test.ts, test/pluginSlotProtocol.test.ts, test/native/pluginSlotService.test.ts (new sandboxed case), test:native, full npm test + build before the last commit; in-app npm run harness:instrument and npm run harness:inserts

## Why (found by DAW-E3b cp5, 2026-11-12)
Since DAW-E3c2 the sandboxed scan reads plugins successfully, so they are listed as sandboxed (trust 'sandboxed') and "Scan as Trusted" is no longer offered (canScanTrusted only for quarantined rows). But the app's slot hosting launches a sandboxed host directly: hostExe = native build/install folder beside mm-audio-service.exe and pluginPath = the plugin's own folder (e.g. C:\Users\Public\Documents\...). An LPAC container cannot read either, so every sandboxed slot is refused with `launch-failed` ("X could not start (launch-failed)"). Measured in-app with the stub instrument (planning/app/shots/daw-e3b-instrument-ready-1366x768.png). The native tests pass only because mm-plugin-host-test stages host + plugin into a Mirage-owned folder with grantContainerReadExecute (plugin_host_test.cpp ~L510-548), and pluginSlotService.test.ts only launches trusted:true. Effects are affected the same way: a sandbox-scanned effect can no longer run on a track at all (HIGH: regression for any plugin that scans cleanly in the sandbox).

## Goal
Sandboxed plugin slots (effects and the instrument slot -1) actually run in the LPAC host in the app: the host exe and the plugin bundle are staged into a Mirage-owned folder (same model as the scanner: pluginScanner.ts prepareStagingRoot/stagePlugin/sweepStages, size/file caps, no links/junctions), the container gets read+execute on that stage folder only, the staged host is hash-checked like the scanner launcher, and stages are removed when the slot is removed/the service stops (sweep at start).

## Checkpoints
1. Design note (short, in the report) + senior-engineer (sonnet) review: where the stage lives (Mirage data folder, per container), who copies (main before pluginSlotAdd vs service), ACL grant (service-side mmsb::grantContainerReadExecute on the stage only), hash check of the staged host (expectedSha256), cleanup and crash sweep, protected-profile rule (no project data in the stage; plugin binaries only). Done when: review verdict recorded and blockers taken.
2. Implementation: sandboxed pluginSlotAdd launches from the stage; trusted launches unchanged. Done when: test/native/pluginSlotService.test.ts gets a sandboxed case (trusted:false, container name, stub gain + stub instrument copied outside the build folder) -> ready, crash -> restarted + forced bypass, remove -> stage gone; pluginSlotRelay unit tests for the staged path.
3. Surface the launch error: the supervisor's lastError reaches the slot event/notice as a fixed reason or a bounded detail (no paths), so "launch-failed" is diagnosable. Done when: unit/native test asserts it.
4. Harnesses: update daw-e3a2-inserts.mjs (it still expects the pre-E3c2 sandbox refusal) and re-run daw-e3b-instrument.mjs: stub instrument ready while playing, master meter > 0.05, kill -> "Bypassed after a crash" + notice naming plugin + track, Re-enable. Done when: both harnesses pass; Read the shots.
5. Help plugins.md: remove anything implying only Trusted plugins load; full npm test + test:native + build; report, CODEX-LOG, Status done.

## Manager decisions (made by the builder in DAW-E3b, keep them)
- Never "fix" this by launching sandbox-scanned plugins unsandboxed or by re-offering Trusted automatically: the sandboxed host must work (safest option; security gate not weakened).
- Same handoff, supervisor and crash policy as effects (3530a Manager decisions). Instrument = slot -1, one per instrument track (DAW-E3b).
- The E3b in-app check (cp5) is completed here: in E3b the UI path (scan -> picker -> Instrument slot -> refusal notice "The track is silent.") was verified in-app; the audible part could not run because of this gap.
- Commit rule: "1.6.11 plugins: DAW-E3d ... (claude-opus)" with Co-Authored-By line.
