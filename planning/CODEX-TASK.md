## STATE (updated 2026-11-13T02:00 by claude-opus)
Last commit: (cp5) docs/spec/timecode-sync.md + report + follow-up 3587cb (code: 9b55141a, f714aced, 64918011, 6520404d)
Status note: task closed as partial; remainder is planning/queue/3587cb-ST6c-timecode-sync-app-wiring-and-ui.md (+ 3587cb1-UIREVIEW-ST6c.md).
Done: cp1 (native LTC encoder/decoder, all rates, varispeed, reverse, level, dropout, RT alloc 0); cp2 (LtcPort reader/leader/loopback on the callback, ltcSet/ltcPull native + TS validators, parseLtcState, service loopback test); cp3 (TimecodeChase: lock, freewheel, jump threshold, varispeed ratio vs jump, start offset, per-source offset, reverse scrub, midnight wrap, drift ppm; 9 tests); cp4 (TimecodeSyncPump: ltcSet only on change, ltcPull -> chase on the service host clock, transport report extrapolated to now, steps to apply(); MTC via MidiSyncPump.onMtc, one queue consumer; 2 tests)
Next action: none in this task; 3587cb continues (settings + registration, transport/video follow, MTC leader out, Sync UI all themes, help, two-clock 1 h drift, full test/build).
Decision: native engine has no varispeed, so "Resolve: varispeed" applies only where the player supports a rate (video preview); the music transport always resolves by jump. Record in report/help.
Plan: cp2 service wiring; cp3 pure TS chase engine src/shared/music/timecodeChase.ts (LTC+MTC source, lock, freewheel frames, relock jump threshold, varispeed resolve vs jump, project start offset, per-source offset) + tests; cp4 main pump -> transport follow (music + video) and leader (LTC + MTC out); cp5 Sync settings UI + Ctrl K + help machine-link page + drift note/1 h loopback measurement.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: ST6b-ltc-timecode-chase-and-machine-link
Release: 1.6.11
Lane: A
Size: large
Depends: 3587b (MIDI clock + MTC), 3514j design (video output plan)
Owns: native/audio-service (LTC encode/decode, chase), src (sync settings UI, transport follow), tests, docs, planning/reports
Must-not-touch: project format beyond additive sync settings

# Goal
Owner 2026-11-09 14:46: "add it" â€” timecode sync with other machines, the way studios link separate video and audio computers.
1. LTC (SMPTE linear timecode as audio): generate on any output channel; read from any input channel; 23.976/24/25/29.97 DF+NDF/30; user bits; sample-accurate generation; robust decode (level, speed Â±10 %, reverse, dropouts).
2. Chase / follow mode: Mirage transport (music AND video timeline/player) follows incoming LTC or MTC (from 3587b): lock time, freewheel on dropout (configurable frames), re-lock jump threshold, varispeed resolve vs jump, project start offset (e.g. 01:00:00:00), per-source offset in frames/ms.
3. Leader mode: Mirage sends LTC + MTC so another machine (video playback machine, other DAW, lighting desk) follows it.
4. Machine link scenario docs: two-computer setup (picture on machine B following machine A), latency/offset calibration, cabling, what was tested on this PC (loopback cable / virtual MIDI) vs not tested with real hardware.
5. Clock reference note: timecode gives position, not sample clock â€” document word clock/genlock requirement for long-term drift; measure drift over 1 h with loopback.
6. Tests: deterministic LTC encodeâ†’decode fixtures at every rate, jitter/dropout/varispeed fixtures, chase lock-time and drift tests, RT-safety (no alloc/lock on the audio thread).
Split into checkpoints/follow-up files if beyond a safe 1â€“3 h checkpoint.
