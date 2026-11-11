## STATE (updated 2026-11-11T12:40 by claude-opus)
Last commit: (this commit) RESEARCH-codec-alternatives-sources-and-interop report
Done: CP2 (VLC automated; Resolve/AME/HandBrake could not automate), CP3 (Electron 45 default DLL; no-prop swap blocked), CP4 (long-form; item 39 deferred), CP5; CP1 blocked (no web access)
Next action: none in this task; follow-up planning/queue/3514ec2-RESEARCH-codec-sources-noprop-dll-headroom.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: RESEARCH-codec-alternatives-sources-and-interop
Release: 1.6.11
Lane: A
Size: medium
Depends: 3514eb
Owns: docs/legal/CODEC-ALTERNATIVES.md, docs/benchmarks/codec-alternatives-1.6.10.md, docs/legal/LEGAL-REVIEW-PACKET.md (new "Codec alternatives" questions section only), planning/app/checks/codec-bench.mjs, planning/app/checks/codec-interop*.mjs (new), planning/reports
Must-not-touch: export defaults, shipped binaries, the FFmpeg build, purchases, publishing, sending any email

# Goal
Finish what RESEARCH-codec-alternatives-feasibility (3514e, report planning/reports/RESEARCH-codec-alternatives-feasibility.md)
could not do: primary-source licence quotes, real interoperability tests, Chromium playback, long-form runs.
Research + evidence only. Keep the three compliance categories separate (copyright / patents / trademarks).

# Checkpoints
1. Primary sources: for every row marked *(unverified)* in docs/legal/CODEC-ALTERNATIVES.md, fetch the
   primary page (Cisco OpenH264 binary licence + AVC notice, Microsoft Media Foundation / HEVC Video Extensions
   terms, GoPro CineForm SDK licence, Avid DNx SDK terms, FFV1 RFC 9043, UT Video licence, dav1d licence,
   Sisvel AV1, Via LA AVC/HEVC/AAC small-developer terms, Access Advance) and replace the marker with a short
   quote + URL + date, or "could not verify". Done when: no *(unverified)* marker remains without a reason.
   Also from the original task (full text: planning/roadmap/tasks/RESEARCH-codec-alternatives-feasibility-original.md):
   item 13 per-country AVC/HEVC/AAC patent-expiry table (every date "unverified until counsel confirms"),
   items 20/27/34/35/46 third-party encoding services, vendor codec packs and commercial SDKs (fees,
   coverage, indemnity â€” quotes only), item 24/4 platform codec acceptance (YouTube, Vimeo, TikTok API),
   item 26 MP3/Opus-in-MP4 playback matrix (low priority), items 31 and 30 (insurance, opt-in unit counting
   as questions), item 44 AV2 status (dated).
   If the session has no web access, write "blocked: no web access" in the report and continue with 2â€“4.
2. Editor import tests (installed: DaVinci Resolve, Adobe Media Encoder 2024, HandBrake, VLC; Premiere absent):
   import the DNxHR MOV/MXF, CineForm MOV (422 + RGBA), FFV1 MKV, UT Video, PNG/TIFF/EXR/DPX sequences, AV1/VP9
   WebM/MP4 outputs of `npm run codec:bench` (add a `--keep <dir>` option). Record opened / plays / alpha kept /
   colour correct per tool; use CLI where it exists (HandBrakeCLI, VLC `--play-and-exit`), harness or
   screenshots otherwise. Done when: a table per tool with real results (or "could not automate" + why).
3. Chromium playback + no-proprietary ffmpeg.dll: list every renderer `<video>/<audio>` playback path
   (Grep src/renderer), test which outputs play in Electron 45.2.3, then repeat with Electron's
   no-proprietary-codecs ffmpeg.dll in an isolated copy of dist (never in the installed app; isolated
   MONTAGE_USER_DATA). Done when: table of what breaks (H.264/AAC preview, waveforms, player page).
4. Long-form runs on a QUIET PC (planning/QUIET rules): 1080p30 and 4K30, 2â€“5 min, for the recommended
   master (DNxHR HQX, FFV1) and delivery (libx264, h264_nvenc, av1_nvenc) rows. Done when: numbers added to
   the benchmark doc with the quiet-mode note; QUIET moved to planning/_to_delete/ at the end.
   Item 39: in the same quiet window, measure audio-engine headroom (existing RT metrics) while previewing
   long-GOP H.264 vs a UT Video / DNxHR proxy.
5. Update the decision matrix + recommendation if anything changed; add the counsel questions to
   LEGAL-REVIEW-PACKET.md. Done when: report written, Result done.

# Manager decisions (made by claude-opus in 3514e)
- 3514d (backend registry) never landed; this task does not need it. The registry shape is in
  CODEC-ALTERNATIVES.md Â§2; the manager should re-queue 3514d as a build task.
- OpenH264/dav1d/MF build experiments belong to the lane B FFmpeg build owner; propose them, don't build here.
- No email is sent; draft enquiries stay in LEGAL-REVIEW-PACKET.
