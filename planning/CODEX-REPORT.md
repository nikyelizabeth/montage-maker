# CODEX-REPORT: RESEARCH-codec-sources-noprop-dll-headroom

Agent: claude-opus
Result: partial (follow-up planning/queue/3514ec3-RESEARCH-codec-sources-noprop-dll-quiet-headroom.md)

Journey status: no journey changed. Research only: no product code, defaults, proxy codecs, binaries or FFmpeg build were touched.

Full report: planning/reports/RESEARCH-codec-sources-noprop-dll-headroom.md.

- CP4 alpha matrix (**done**, `npm run codec:interop -- --alpha-matrix`): the alpha VP9 proxy previews correctly (0.99 vs RGB truth). The real shift is in untagged SDR x264 output from RGB: Chromium draws it as BT.709, but it was written as BT.601. Preview vs export of the same frame differs by 8.1 (max 21); the opaque x264 proxy of RGB sources is off by 8.4 (max 40). With BT.709 conversion and tags the difference is 0.5. Proposed: planning/replan/proposed-tasks/FIX-sdr-colour-matrix-rgb-sources.md.
- CP3 item 39 (**indicative**, `npm run codec:interop -- --headroom`): 60 s each with no video, an H.264 proxy in the app window, and UT Video or DNxHR decoded at realtime. Result: 0 overruns, 0 late commands, 0 missing frames and 0 xruns; cpuPeak ≤ 0.5%. Not quiet, null clock, empty engine graph.
- CP1 sources and CP2 no-prop DLL: **blocked, no web access** (no fetch tool; curl refused).
- CP5 editor imports: could not automate.
