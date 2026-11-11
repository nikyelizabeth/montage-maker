# CODEX-REPORT: RESEARCH-codec-sources-noprop-dll-quiet-headroom

Agent: claude-opus
Result: partial (follow-up planning/queue/3514ec3b-RESEARCH-codec-sources-noprop-dll-scarlett.md)

Journey status: no journey changed. Research only: no product code, defaults, proxy codecs, binaries or FFmpeg build were touched.

Full report: planning/reports/RESEARCH-codec-sources-noprop-dll-quiet-headroom.md.

- CP3 item 39, loaded song (**done, indicative**): `codec:interop --headroom --song 8|32` loads 8 or 32 WAV stems (EQ, compressor, reverb) through `playback.sync`. In 60 s per case (no video, H.264 proxy, UT Video decode, DNxHR decode), there were 0 overruns, 0 late commands, 0 missing frames and 0 xruns. The worst callback peak was 7% of the budget. These runs used the null clock and the PC was not quiet.
- CP3 on the Scarlett in QUIET mode: **not run**. `hw.ps1` cannot be run by an agent, lane B held HW-LOCK, and QUIET cannot be removed by an agent. The command for the runner is in the benchmark doc §8c-2.
- CP1 sources and CP2 no-prop DLL: **blocked, no web access** (curl refused; no fetch tool).
