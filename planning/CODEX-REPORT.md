# CODEX-REPORT: RESEARCH-codec-alternatives-sources-and-interop

Agent: claude-opus
Result: partial (follow-up planning/queue/3514ec2-RESEARCH-codec-sources-noprop-dll-headroom.md)

Journey status: no journey changed. Research only: no product code, defaults, binaries or FFmpeg build were touched.

Full report: planning/reports/RESEARCH-codec-alternatives-sources-and-interop.md.

- CP1 primary sources: **blocked**, no web access. Every *(unverified)* marker now states that reason, and CODEC-ALTERNATIVES.md §7 lists the pages to fetch.
- CP2/CP3 interop: new `npm run codec:interop` (ffprobe + VLC + Electron 45.2.3/Chromium 156; colour against BT.709/601; alpha; audio) plus `codec:bench --keep`. Results:
  - Chromium does **not** play any professional master (ProRes, DNxHR, CineForm, FFV1, UT, MXF), nor EXR, DPX, TIFF or AC-3.
  - VLC opens everything except EXR and DPX.
  - Opus, MP3 and FLAC inside MP4 play in both VLC and Chromium.
  - The editor preview depends on H.264/AAC proxies, so a no-proprietary ffmpeg.dll needs WebM proxies first. The DLL swap itself was not tested (zip unavailable).
  - Resolve, AME and HandBrake could not be automated.
- CP4 long-form runs: 120 s at 1080p30 and 4K30, quiet. DNxHR HQX runs at 87 fps (2.9x realtime) at 1080p. The 3514e short runs understated the fast encoders because they read the FFV1 reference. 4K AV1 decodes at only 23.8 fps (no dav1d). Item 39 (audio headroom) was not done → 3514ec2.
- CP5: matrix rows and the recommendation addendum updated; LEGAL-REVIEW-PACKET §6.3 has questions 21–35.
- typecheck clean. No src/test change, so no full test run.
- Manager: delete planning/QUIET (stale).
