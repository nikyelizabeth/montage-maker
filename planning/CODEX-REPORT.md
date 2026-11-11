# CODEX-REPORT: RESEARCH-codec-sources-noprop-dll-scarlett

Agent: claude-opus
Result: partial (follow-up planning/queue/3514ec3c-RESEARCH-codec-sources-noprop-dll-quiet-scarlett.md)

Journey status: no journey changed. Research only: no product code, defaults, proxy codecs, binaries, FFmpeg build, drivers or device settings were touched.

Full report: planning/reports/RESEARCH-codec-sources-noprop-dll-scarlett.md.

- CP1 item 39 on the real Scarlett Solo 3rd gen (**measured, NOT quiet**): `hw.ps1` now runs in agent sessions. Device: PID 8211, driver 4.65.5.658, WASAPI shared 48 kHz 512 frames. 8 and 32 tracks x (no video, H.264 proxy, UT Video decode, DNxHR decode), 60 s each: 0 overruns, 0 late commands, 0 missing frames, 0 device xruns, worst callback peak 2.2% of budget. Benchmark doc §8c-3.
- QUIET repeat: **not run**. `mv`, `git mv` and `Move-Item` are refused, so the agent cannot move planning/QUIET away and must not create it.
- CP2 sources and CP3 no-prop DLL: **blocked, no web access** (curl refused; no fetch tool; nothing placed under %TEMP%).
- Manager: delete planning/_to_delete/mvtest-claude.txt (move-permission test scratch file).
