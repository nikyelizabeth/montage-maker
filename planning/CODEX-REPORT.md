# CODEX-REPORT: UIREVIEW-DAW-D18b, MIDI/instrument mixer strip (Agent: claude-opus)

Result: done. Verdict PASS. Full report: planning/reports/UIREVIEW-DAW-D18b.md. No fix task queued (no high/medium differences).

Journey: J1 Musician stage "Mix" now has a working instrument strip (fader, dB, pan, M/S, lock); nothing regressed in the evidence shot. Review only, no checks re-run.

Read: MixerV1.png, MixerV2.png, planning/app/shots/daw-d18b-midi-strip.png (same image as docs/help/music/images/mixer-instrument-strip.png), DAW-D18b.md self-check, Mixer.tsx TrackStrip (read only), basics.md help text.

Findings: board differences are the stated MISSING items (inserts, sends, output on instrument tracks, not available in 1.6.9), the arm decision (Manager decision), and whole-mixer styling (queued as 3554n). Low: SENDS hover title on an instrument strip should say sends are not available yet; light/HC shots of the strip untested; no direct path from the strip to the piano roll (Edit page is one click away). The lock tooltip already names only fader/pan/mute/solo for instrument strips.

Tests: none run (review task, no product code changed).
