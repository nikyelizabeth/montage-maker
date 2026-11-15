## STATE (updated 2026-11-15 by claude-opus)
Last commit: (this commit) cp1 + cp2 engine follower
Done: cp1 (design + senior-engineer review, report), cp2 (rt_test testFollower ALL PASSED at 0/1/3 workers)
Next action: cp3 - applyModulation hands follower assignments to sectionToGraph (`followers` -> graph `follow`), report notices, Follower in the Modulation dialog, help Limits + offline help.
Failing: none
Files in progress (uncommitted): none

Status: ready
Overlap-ok: yes (1.6.12 audio/native work)
Model: opus
Agents: claude-opus
Id: R12b-EP2-modulation-follower-engine
Release: 1.6.12
Lane: A
Size: large
Depends: R12b-EP2-modulation-finish-b
Owns: native/audio-service/**/modulat*, native/audio-service/**/Follower*, native/audio-service/src/RtEngine.h, native/audio-service/src/Engine*, native/audio-service/src/Main.cpp, native/audio-service/test/rt_test.cpp, src/shared/audioProtocol.ts, src/shared/**/modulat*, src/shared/music/automationWire.ts, src/renderer/**/music/**/modulat*, test/**/modulat*, test/**/follower*, docs/help/music/modulation*, docs/spec/2026-11-12-automation-native-apply.md, planning/reports/R12b-EP2-modulation-follower-engine.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue-b; src/shared/automation/** (automation API exposure needs the SECREVIEW); GPL SDKs
Patent: none known
Tests: npm run typecheck; test/modulation*.test.ts; npm run test:native + test:rt at 0/1/3 workers (planning/hw.ps1 test-rt); full npm test + npm run build before the last commit

# Goal
Parent cp2 of R12b-EP2-modulation-finish-b (planning/reports/R12b-EP2-modulation-finish-b.md; original text
planning/roadmap/tasks/R12b-EP2-modulation-finish-original.md): the audio follower runs in the engine. cp1 (host parameter
list) and cp3 (overlay shots) are done there.

## Checkpoints
1. Design (write it into the report, consult senior-engineer once: RT path): follower = an edge like the protocol-31
   sidechain key (RtEngine.h Track::KeyEdge / keyIn / keyOut, Graph::keyMem, buildSchedule levels): source = an EARLIER
   track's post-fader block, PDC delay from mmpdc::plan; the target track evaluates a control-rate envelope (peak or RMS on a
   fixed 32-sample grid in TIMELINE samples, one-pole attack/release from attackSec/releaseSec, state per edge pre-allocated
   by setGraph) and applies value = clamp(lo, hi, centre + sum depth * response(env)) where centre = the lane value the
   engine already evaluates (or the static value / base). Grid-aligned so block sizes 64/128/333/480 give identical output.
   Wire: a field-level protocol addition (new PROTOCOL_VERSION; update the version-pinning tests' comment lines), sent only
   when a follower exists. Done when the design is reviewed and recorded.
2. rt_test follower fixture: a sidechain-like duck (source = kick-like bursts on track A, target = track B volume, depth
   -1) measured in dB at fixed positions; block sizes 64/128/333/480 bit-identical; offline render == real-time render;
   test:rt passes at 0/1/3 workers; allocations in render() = 0. Done when rt_test prints the duck depth and ALL PASSED.
3. Control plane + UI: `applyModulation` leaves follower assignments to the engine (the other kinds keep the fold);
   modulationReport no longer reports MOD_NOTICE.follower for a valid source that is an earlier track (a later/same track
   gets a plain-language reason); Modulation dialog offers Follower (source track picker, attack, release); help "Limits"
   updated + offline help regenerated. Done when modulation*.test.ts covers the wire + report and a harness/jsdom check
   adds a follower from the dialog.

## Manager decisions (carried over)
- LFO/envelope/step/MIDI stay on the control plane (`applyModulation`); only the follower runs in the engine.
- Combine rule clamp(lo, hi, centre + sum depth * response(out)); switching modulation off gives the automation back exactly.
- Point budget 16384 per lane / 131072 total; past song end + 2 s the last value holds.
- `music.modulation` stays HELD from the automation API until the SECREVIEW passes.
- (claude-opus 2026-11-15) Follower source must be an EARLIER track (same order rule as sidechain keys and routing), so the
  level schedule already orders it; no new scheduling mechanism and no one-block-late reads.
- (claude-opus 2026-11-15) Host parameter list done over the state mailbox (op 6) without a protocol bump; see the parent
  report.
