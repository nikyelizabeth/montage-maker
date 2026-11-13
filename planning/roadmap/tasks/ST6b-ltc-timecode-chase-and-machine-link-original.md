# Task (original text, saved before split by claude-opus 2026-11-13)

Status: ready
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
Owner 2026-11-09 14:46: "add it" — timecode sync with other machines, the way studios link separate video and audio computers.
1. LTC (SMPTE linear timecode as audio): generate on any output channel; read from any input channel; 23.976/24/25/29.97 DF+NDF/30; user bits; sample-accurate generation; robust decode (level, speed ±10 %, reverse, dropouts).
2. Chase / follow mode: Mirage transport (music AND video timeline/player) follows incoming LTC or MTC (from 3587b): lock time, freewheel on dropout (configurable frames), re-lock jump threshold, varispeed resolve vs jump, project start offset (e.g. 01:00:00:00), per-source offset in frames/ms.
3. Leader mode: Mirage sends LTC + MTC so another machine (video playback machine, other DAW, lighting desk) follows it.
4. Machine link scenario docs: two-computer setup (picture on machine B following machine A), latency/offset calibration, cabling, what was tested on this PC (loopback cable / virtual MIDI) vs not tested with real hardware.
5. Clock reference note: timecode gives position, not sample clock — document word clock/genlock requirement for long-term drift; measure drift over 1 h with loopback.
6. Tests: deterministic LTC encode→decode fixtures at every rate, jitter/dropout/varispeed fixtures, chase lock-time and drift tests, RT-safety (no alloc/lock on the audio thread).
Split into checkpoints/follow-up files if beyond a safe 1–3 h checkpoint.
