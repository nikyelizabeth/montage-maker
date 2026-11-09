# CODEX-REPORT: DAW-D18b instrument strip, busy capture soak, device matrix (Agent: claude-opus)

Result: done. Full report: planning/reports/DAW-D18b.md. UI review queued: planning/queue/3460b1-UIREVIEW-DAW-D18b.md

Journey: J1 Musician stages 1, 2 (test inputs, now also under a busy UI), 3 (basic, audio **and instrument** tracks) and 8 (basic) PASS in the real app: daw-d18-journey 44/44 plain, 48/48 PIN-locked/encrypted. The MIDI strip at -6 dB/R20 drops the MIDI stem by 5.94 dB (L -7.5, R -4.8), and the values survive save and two relaunches (same hash). Busy-UI soak 8/8: 30 s two-input take while pages switch and the main thread is blocked: 0 lost, 0 dropped, 0 xruns, 30.32 s captured in 30.12 s wall, page-switch p95 12 ms. No stage regressed.

Commits: 8314234c (cp1 engine/model/live levels), b8841967 (cp2 MIDI strip), 27bf3b82 (cp3 real-time null input + soak), final commit (cp4 Tested-on table, docs, report).

Tests: full npm test 3077 / 3076 pass / 0 fail / 1 skipped; native suite 71/71; recording native 17/17; native synth fader/pan -6.000 dB; typecheck clean; build OK.

Deviations: model.ts and audioPlaybackIpc.ts edited although not in Owns (needed for the acceptance; minimal, tested). The DAW-D18 claim "engine ignores instrument gainDb/pan" was wrong: the graph already applied them; the model refused the edit and every sync retired the live instrument.

Not done / later: instrument-track sends, output and inserts; physical interfaces/controllers, other Windows builds, high-DPI hardware (untested, see docs/journeys/J1-musician.md "Tested on").
