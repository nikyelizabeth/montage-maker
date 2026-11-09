# CODEX-REPORT: DAW-D18 complete music journey and hardening (Agent: claude-opus)

Result: partial. Full report: planning/reports/DAW-D18.md. Follow-up: planning/queue/3460b-DAW-D18b-instrument-strip-busy-capture-soak.md

Journey: J1 Musician stages 1, 2 (test inputs), 3 (basic, audio tracks) and 8 (basic) PASS end to end in the real app, plain (daw-d18-journey 40/40) and PIN-locked/encrypted (45/45): new music project, MIDI + two-input audio takes (96000 frames, 0 lost), piano-roll edit, mixer -6 dB/L40, WAV stems, WAV/FLAC/MP3 mixes, save, two relaunches straight into Music Studio with identical music hash and page.

- Fixed: stems of audio tracks (and mixes with every instrument silenced) failed "invalid instruments"; now render audio only (src/main/audioRender.ts + test).
- Gap → 3460b: instrument tracks have no fader/pan (engine + mixer strip); busy-UI capture soak needs a native real-time null input; device/OS matrix.
- Tests: full npm test 3074 / pass 3073 / fail 0 / skipped 1; typecheck clean; build OK.
