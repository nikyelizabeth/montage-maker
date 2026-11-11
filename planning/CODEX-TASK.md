## STATE (updated 2026-11-10T16:45-08:00 by claude-opus)
Last commit: (this commit) RESEARCH-codec-alternatives-feasibility: audit + benchmarks + decision matrix
Done: CP1 packaged-binary audit, CP2 backend fit (shape only; 3514d never landed), CP3 benchmarks (pro/delivery 1080p30/60, 4K, images, audio, MF), CP5 matrix + recommendation + counsel questions
Next action: none in this task; remaining items are in planning/queue/3514ec, packaging fix in 3514eb
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Output: see commit with subject "RESEARCH-codec-alternatives-feasibility" on develop
Model: opus
Agents: claude-opus
Id: RESEARCH-codec-alternatives-feasibility
Release: 1.6.11 (moved 2026-11-10: 1.6.10 is now a smaller, faster checkpoint)
Lane: A
Size: large
Depends: 3514d (backend registry to plug candidates into), 3495f3 (inventory)
Owns: docs/legal/CODEC-ALTERNATIVES.md (new), docs/benchmarks/codec-alternatives-1.6.10.md (new), planning/app/checks codec benchmark script, planning/reports
Must-not-touch: export defaults, shipped binaries, purchases, publishing

# Goal
Owner 2026-11-09 13:50 (technical + licensing FEASIBILITY only â€” not authorisation to declare a build public-safe or change defaults). Integrate with the licence inventory.
1. Cisco OpenH264: exact binary-licence conditions (separate download to the user's device, user enable/disable control, attribution/notices, covered uses), download process, supported profiles/levels, encode quality vs x264, FFmpeg integration (libopenh264 build flag) and decode limitations. Do not assume coverage of every use.
2. Windows Media Foundation: can our FFmpeg build use h264_mf / aac_mf / hevc_mf (and MF decoders), or is a native adapter needed? Availability per Windows edition/installed extensions (HEVC Video Extensions), settings exposed, quality/speed.
3. Windows codec licensing: separate "we distribute an encoder" from "the OS provides one"; flag every patent-coverage question for counsel (cite Microsoft's terms with date). No assumption that Microsoft licenses Mirage.
4. Pro editing formats: DNxHR (all profiles), FFV1, others suitable â€” bit depth, chroma, alpha, file size, encode/decode speed, quality, and import into installed editors (Resolve/Premiere if present; record what was not available; install nothing). No default change.
5. Open codecs: benchmark AV1 (NVENC/QSV/AMF + software), VP9, Opus, FLAC; record licence terms and unresolved patent questions (e.g. Sisvel AV1 programme).
6. Public-build packaging audit: actual delivered binaries, FFmpeg config, Chromium/Electron media codecs (proprietary codecs flag), dependencies, hardware encoder paths, downloaded components.
7. Tester builds are distribution too â€” note obligations.
8. Comparison matrix: codec Ã— implementation Ã— decoder Ã— licence obligations Ã— availability Ã— quality Ã— performance Ã— platforms Ã— interoperability Ã— release readiness.
9. Benchmark representative exports (1080p/4K, 30/60 fps, 2â€“5 min) â€” no quality/workflow regression for the internal profile.
10. Everything public stays behind the licensing-review gate.
Deliver a recommendation: technically ready / preserves pro quality / needs development / needs legal clarification / recommended public vs internal configuration.

## Added by manager 2026-11-09 14:00 (owner asked for every legitimate option)
11. Electron's own ffmpeg.dll ships H.264/AAC DECODERS by default (Electron publishes a variant without proprietary codecs). Inventory what our packaged Electron contains; test the app with the no-proprietary ffmpeg.dll (what breaks: preview of H.264/AAC media?) and whether decode can go through Windows Media Foundation / WebCodecs hardware paths instead.
12. CineForm (GoPro SDK, MIT or Apache-2.0, 10-bit 4:2:2/4:4:4(+alpha), FFmpeg has cfhd encoder+decoder): evaluate as a royalty-free Edit master option alongside DNxHR/FFV1 â€” quality, speed, editor import (Resolve/Premiere), alpha.
13. Patent expiry timeline (owner correction 2026-11-09 14:09): do NOT assume H.264 is patent-free in the US in late 2027 â€” relevant US patents may run later (into 2030). Build a per-country table from authoritative records (current Via LA Attachment 1 + patent office records, dated) for AVC, HEVC, AAC; mark every date "unverified until counsel confirms". Never use a presumed expiry date as a release milestone.
14. "Bring your own FFmpeg" option: app can use an FFmpeg the user installs/points to (Audacity-style) vs. one we ship. Record what is and isn't distribution (auto-download from our server = we distribute).
15. CLAP plugin format (MIT, no agreement) alongside VST3; WASAPI exclusive mode latency vs ASIO (fallback while Steinberg countersignature pending).

## Expanded scope (owner approval 2026-11-09 14:09, via ChatGPT review)
16. OpenH264 scope: verify Cisco's binary licence + its AVC notice against our professional/commercial uses (the notice distinguishes personal/non-remunerated use). Note the same AVC "personal and non-commercial use" notice applies to most H.264 encoders (Windows, GPU, x264 under a pool licence) â€” record what each covers.
17. Image-sequence exports with PCM/WAV audio for pro interchange: OpenEXR (half/float, multilayer if feasible), PNG (8/16-bit, alpha), TIFF (16-bit). Size, speed, editor import.
18. FFV1 and other lossless/archival options (e.g. FFV1 in MKV, UT Video): integrity, speed, import.
19. Optional user-selected external encoders, clearly separate from bundled components (no auto-download from our servers unless counsel approves).
20. Third-party licensed encoding services: only where the agreement clearly covers our use; record fees, internet dependency, privacy, contract scope.
21. Direct licensing: small-developer options at Via LA (AVC, HEVC, AAC), Access Advance, Cisco; draft enquiry emails for the owner to send (do not send, do not sign, do not pay).
22. CineForm: prefer Apache-2.0 (express contributor patent grant â€” not a guarantee against third-party patents); check maturity, pixel formats, alpha, performance, interoperability.
23. Do not make AV1 the sole/default export; broad compatibility stays a requirement.

## Reporting format (required)
Keep three compliance categories separate: (1) copyright / open-source licence compliance, (2) codec patent rights and agreements, (3) trademarks, certification and format compatibility.
For every implementation state: technically verified (with the test actually run) / what the licence expressly permits (quote â‰¤ short excerpts, cite + date) / what remains legally uncertain / what was NOT tested.
Comparison: quality, performance, file size, interoperability, availability, UX, licensing implications.
Goal: Mirage keeps professional capability and can support free AND commercial distribution without an export-engine rewrite. No feature removal, default changes, purchases or "compliant" claims without owner approval and legal review.
Priority inside this task: CineForm, Electron binary audit, backend architecture fit (3514d).

## More options (manager brainstorm 2026-11-09 14:13, owner asked "any other ways")
24. Platform upload path: export a high-quality royalty-free file (AV1/VP9/CineForm/FFV1 as each platform accepts) and upload directly via YouTube/Vimeo/etc. APIs â€” the platform does the H.264/AAC transcode. Record which platforms accept which codecs + API terms.
25. Hand-off to the user's installed tools: "Send toâ€¦" HandBrake / DaVinci Resolve / Adobe Media Encoder with an intermediate file (CineForm/image sequence) â€” their licence, their encode.
26. Royalty-free audio inside MP4: MP3-in-MP4 and Opus-in-MP4 playback compatibility across Windows Media Player/Films & TV, VLC, browsers, phones, social platforms; AC-3 patent status (reportedly expired â€” verify).
27. Official vendor programmes: Apple ProRes licensing for approved developers; Avid DNx SDK licensing; Fraunhofer/Dolby; commercial codec SDKs (e.g. MainConcept) â€” which ones pass through patent coverage vs only copyright.
28. Decode side: import/preview via Windows Media Foundation decoders instead of bundled decoders; internal proxies/cache in royalty-free codecs (CineForm/MJPEG) so editing never needs licensed codecs after import.
29. Long-term: WebView2 (Microsoft-distributed Edge runtime with Microsoft's codec licences) instead of bundled Chromium â€” cost/feasibility only, no rewrite proposal without owner approval.
30. Opt-in unit counting: if a pool licence is taken, can units be counted only for users who enable the codec (stay within free tiers)? Question for the pools.
31. Patent insurance / indemnity products for small developers â€” exists? cost? (research only).
32. Myths to record as NOT solutions: "free app = no royalty", "open source = patent-free", "company abroad avoids US patents", "user compiles it so it's fine", "hidden option = not distributed".

## Re-scope (owner 2026-11-09 14:20, via ChatGPT review) â€” THIS TASK IS RESEARCH + DECISION MATRIX ONLY
The list above is too big to implement in one task. Deliverable = ranked decision matrix + recommendation; implementation goes to separate tasks (3514f/g/h and later ones the matrix proposes). Split into numbered follow-ups at safe checkpoints.
Order of work:
1. Audit the actual packaged release binaries (every codec implementation, its licence, used for playback / encode / export) â€” verify packaged output, not build settings.
2. Fit with interchangeable backends (3514d).
3. Benchmark: CineForm, FFV1, Windows-provided encoders, OpenH264, open-format delivery (AV1/VP9/Opus in WebM) â€” with real interoperability tests.
4. Publishing and interchange workflows: platform upload (YouTube accepts WebM, CineForm, DNxHR, MP4, MOV; TikTok Content Posting API accepts WebM VP8/VP9 and MP4/MOV H.264/H.265 â€” needs app approval + user authorisation), OpenTimelineIO, Send-to-editor.
5. Results packaged for counsel (specific tested configurations, not hypotheticals).
Corrections: item 26 (MP3/Opus in MP4) is LOW priority â€” never present it as a normal MP4; if kept, it is a separately labelled profile. AC-3: not assumed free (some Dolby rights remain). Item 29 (WebView2) LOW â€” test electron-builder's no-proprietary-codecs FFmpeg first. Avid DNx SDK: evaluation licence is not redistributable â€” commercial licence route only. Apple ProRes: authorised developer/certification programme. Nothing is "legally cleared" because it works technically.

## More candidates (owner 2026-11-09 14:34, via ChatGPT) â€” candidates only, do not implement here
33. Frame serving: stream rendered frames + PCM audio over a local pipe to an encoder the user installed (FFmpeg/x264 CLI via stdin; check which GUI encoders accept piped/frameserved input â€” HandBrake and Adobe Media Encoder likely need a virtual-file frameserver; record what actually works). Reuses our existing renderâ†’ffmpeg pipe.
34. Separately licensed codec packs from an authorised vendor (optional install / entitlement): feasibility, sublicensing, who holds the patent licence.
35. Commercial codec SDK comparison including indemnification: patent coverage for our uses, redistribution (free + paid), territories, updates, defence/indemnity, whether end users need licences (MainConcept and others â€” quotes only, no signing).
36. Separate masters: image sequence or lossless video + WAV (see 17) paired with OTIO (3514g).
37. Staged public release by capability: first public scope = core editing + reviewed codec set + lossless mastering + interchange; other codecs added as agreements land.
38. macOS (future, research note only): AVFoundation/VideoToolbox backends in the 3514d registry design; no Mac work now.
For EVERY candidate in this file, classify: (a) solves a real licensing issue, (b) mainly adds capability, (c) both â€” and recommend the 2â€“3 strongest on technical + business grounds.
39. Editing proxies (Pro Tools / Avid practice): for music-to-picture work, generate intraframe proxies (CineForm / MJPEG / DNxHR-if-licensed) so long-GOP H.264 decode doesn't compete with the audio engine; measure audio-engine headroom with H.264 vs proxy playback.
40. Optional separately-licensed features precedent (Resolve: Dolby Vision, Atmos, easyDCP require separate licences) â†’ design for optional add-on licences without crippling the core app.

## Added 2026-11-09 15:15 (owner, via ChatGPT big-picture review)
41. GPU encode paths: benchmark NVIDIA Video Codec SDK (NVENC direct) vs FFmpeg nvenc vs Media Foundation vs Vulkan Video (H.264/HEVC/AV1 encode extensions; check driver support on this RTX 4080) â€” don't replace working paths without a measured reason.
42. Watch-folder hand-off: e.g. Adobe Media Encoder watch folders â€” Mirage writes an intermediate to a user-chosen folder and optionally watches for the result (cheap prototype of external encoding).
43. GStreamer as an optional backend (LGPL core; plugins vary) â€” note only unless a clear advantage; two media frameworks add complexity.
44. AV2 (AOMedia) â€” monitor only: record spec status, encoder maturity, hardware/player support (dated). No product dependency.
45. WebCodecs in Electron â€” only exposes runtime/platform codecs; note for previews / future web edition.
46. Business/legal (for the packet + vendor emails): ask for written coverage (which patent claims, products, territories, uses, parties), and negotiation topics â€” evaluationâ†’commercial path, deferred/startup fees, minimums, free vs paid, limited profiles, per-install. State clearly: pre-launch, no public users yet.
