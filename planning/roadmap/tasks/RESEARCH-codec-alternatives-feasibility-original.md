# Original task text — RESEARCH-codec-alternatives-feasibility (queue 3514e)

Saved by claude-opus 2026-11-10 before the split into 3514eb / 3514ec (CURRENT-RULES §9). Header and items
verbatim from planning/CODEX-TASK.md (mojibake dashes normalised).

Status: ready · Model: opus · Agents: claude-opus · Release: 1.6.11 · Lane: A · Size: large
Depends: 3514d (backend registry to plug candidates into), 3495f3 (inventory)
Owns: docs/legal/CODEC-ALTERNATIVES.md (new), docs/benchmarks/codec-alternatives-1.6.10.md (new), planning/app/checks codec benchmark script, planning/reports
Must-not-touch: export defaults, shipped binaries, purchases, publishing

# Goal
Owner 2026-11-09 13:50 (technical + licensing FEASIBILITY only — not authorisation to declare a build public-safe or change defaults). Integrate with the licence inventory.
1. Cisco OpenH264: exact binary-licence conditions (separate download to the user's device, user enable/disable control, attribution/notices, covered uses), download process, supported profiles/levels, encode quality vs x264, FFmpeg integration (libopenh264 build flag) and decode limitations. Do not assume coverage of every use.
2. Windows Media Foundation: can our FFmpeg build use h264_mf / aac_mf / hevc_mf (and MF decoders), or is a native adapter needed? Availability per Windows edition/installed extensions (HEVC Video Extensions), settings exposed, quality/speed.
3. Windows codec licensing: separate "we distribute an encoder" from "the OS provides one"; flag every patent-coverage question for counsel (cite Microsoft's terms with date). No assumption that Microsoft licenses Mirage.
4. Pro editing formats: DNxHR (all profiles), FFV1, others suitable — bit depth, chroma, alpha, file size, encode/decode speed, quality, and import into installed editors (Resolve/Premiere if present; record what was not available; install nothing). No default change.
5. Open codecs: benchmark AV1 (NVENC/QSV/AMF + software), VP9, Opus, FLAC; record licence terms and unresolved patent questions (e.g. Sisvel AV1 programme).
6. Public-build packaging audit: actual delivered binaries, FFmpeg config, Chromium/Electron media codecs (proprietary codecs flag), dependencies, hardware encoder paths, downloaded components.
7. Tester builds are distribution too — note obligations.
8. Comparison matrix: codec × implementation × decoder × licence obligations × availability × quality × performance × platforms × interoperability × release readiness.
9. Benchmark representative exports (1080p/4K, 30/60 fps, 2–5 min) — no quality/workflow regression for the internal profile.
10. Everything public stays behind the licensing-review gate.
Deliver a recommendation: technically ready / preserves pro quality / needs development / needs legal clarification / recommended public vs internal configuration.

## Added by manager 2026-11-09 14:00
11. Electron's own ffmpeg.dll ships H.264/AAC DECODERS by default (Electron publishes a variant without proprietary codecs). Inventory what our packaged Electron contains; test the app with the no-proprietary ffmpeg.dll (what breaks: preview of H.264/AAC media?) and whether decode can go through Windows Media Foundation / WebCodecs hardware paths instead.
12. CineForm (GoPro SDK, MIT or Apache-2.0, 10-bit 4:2:2/4:4:4(+alpha), FFmpeg has cfhd encoder+decoder): evaluate as a royalty-free Edit master option alongside DNxHR/FFV1 — quality, speed, editor import (Resolve/Premiere), alpha.
13. Patent expiry timeline: do NOT assume H.264 is patent-free in the US in late 2027 — relevant US patents may run later (into 2030). Build a per-country table from authoritative records (current Via LA Attachment 1 + patent office records, dated) for AVC, HEVC, AAC; mark every date "unverified until counsel confirms". Never use a presumed expiry date as a release milestone.
14. "Bring your own FFmpeg" option (Audacity-style) vs. one we ship. Record what is and isn't distribution (auto-download from our server = we distribute).
15. CLAP plugin format (MIT, no agreement) alongside VST3; WASAPI exclusive mode latency vs ASIO.

## Expanded scope (owner approval 2026-11-09 14:09)
16. OpenH264 scope: verify Cisco's binary licence + its AVC notice against our professional/commercial uses; the same AVC "personal and non-commercial use" notice applies to most H.264 encoders (Windows, GPU, x264 under a pool licence) — record what each covers.
17. Image-sequence exports with PCM/WAV audio: OpenEXR (half/float, multilayer if feasible), PNG (8/16-bit, alpha), TIFF (16-bit). Size, speed, editor import.
18. FFV1 and other lossless/archival options (FFV1 in MKV, UT Video): integrity, speed, import.
19. Optional user-selected external encoders, clearly separate from bundled components (no auto-download from our servers unless counsel approves).
20. Third-party licensed encoding services: only where the agreement clearly covers our use; fees, internet dependency, privacy, contract scope.
21. Direct licensing: small-developer options at Via LA (AVC, HEVC, AAC), Access Advance, Cisco; draft enquiry emails for the owner (do not send, sign or pay).
22. CineForm: prefer Apache-2.0 (express contributor patent grant — not a guarantee against third-party patents); maturity, pixel formats, alpha, performance, interoperability.
23. Do not make AV1 the sole/default export; broad compatibility stays a requirement.

## Reporting format (required)
Three compliance categories kept separate: (1) copyright / open-source licence compliance, (2) codec patent rights and agreements, (3) trademarks, certification and format compatibility. For every implementation state: technically verified (with the test actually run) / what the licence expressly permits (short quotes, cite + date) / what remains legally uncertain / what was NOT tested. Comparison: quality, performance, file size, interoperability, availability, UX, licensing implications. Goal: professional capability, free AND commercial distribution without an export-engine rewrite. No feature removal, default changes, purchases or "compliant" claims without owner approval and legal review. Priority: CineForm, Electron binary audit, backend architecture fit (3514d).

## More options (manager 2026-11-09 14:13)
24. Platform upload path: export a high-quality royalty-free file and upload via YouTube/Vimeo/etc. APIs — the platform transcodes. Record accepted codecs + API terms.
25. Hand-off to installed tools: "Send to…" HandBrake / DaVinci Resolve / Adobe Media Encoder with an intermediate file.
26. Royalty-free audio inside MP4: MP3-in-MP4 / Opus-in-MP4 playback compatibility; AC-3 patent status (verify).
27. Official vendor programmes: Apple ProRes, Avid DNx SDK, Fraunhofer/Dolby, commercial SDKs (MainConcept) — which pass through patent coverage vs only copyright.
28. Decode side: import/preview via Windows Media Foundation decoders; internal proxies/cache in royalty-free codecs (CineForm/MJPEG).
29. Long-term: WebView2 instead of bundled Chromium — cost/feasibility only.
30. Opt-in unit counting for pool licences — question for the pools.
31. Patent insurance / indemnity products for small developers — research only.
32. Myths to record as NOT solutions: "free app = no royalty", "open source = patent-free", "company abroad avoids US patents", "user compiles it so it's fine", "hidden option = not distributed".

## Re-scope (owner 2026-11-09 14:20) — RESEARCH + DECISION MATRIX ONLY
Deliverable = ranked decision matrix + recommendation; implementation in separate tasks (3514f/g/h and later). Order: 1. audit actual packaged binaries; 2. fit with backends (3514d); 3. benchmark CineForm, FFV1, Windows encoders, OpenH264, AV1/VP9/Opus in WebM with real interop tests; 4. publishing/interchange workflows (YouTube accepts WebM, CineForm, DNxHR, MP4, MOV; TikTok Content Posting API WebM VP8/VP9 and MP4/MOV H.264/H.265, needs app approval + user authorisation), OTIO, Send-to; 5. results packaged for counsel. Corrections: item 26 LOW priority, never presented as normal MP4; AC-3 not assumed free; item 29 LOW — test electron-builder's no-proprietary FFmpeg first; Avid DNx evaluation SDK not redistributable; Apple ProRes = authorised developer programme. Nothing is "legally cleared" because it works technically.

## More candidates (owner 2026-11-09 14:34) — candidates only
33. Frame serving to a user-installed encoder over a local pipe. 34. Separately licensed codec packs from an authorised vendor. 35. Commercial codec SDK comparison including indemnification (quotes only). 36. Separate masters: image sequence or lossless video + WAV paired with OTIO (3514g). 37. Staged public release by capability. 38. macOS AVFoundation/VideoToolbox backends (note only). For EVERY candidate classify (a) licensing, (b) capability, (c) both, and recommend the 2–3 strongest. 39. Editing proxies (CineForm / MJPEG / DNxHR) for music-to-picture; measure audio-engine headroom with H.264 vs proxy playback. 40. Optional separately-licensed add-on features (Resolve precedent).

## Added 2026-11-09 15:15
41. GPU encode paths: NVIDIA Video Codec SDK vs FFmpeg nvenc vs Media Foundation vs Vulkan Video (RTX 4080). 42. Watch-folder hand-off (Adobe Media Encoder). 43. GStreamer as optional backend — note only. 44. AV2 — monitor only (dated). 45. WebCodecs in Electron — note only. 46. Business/legal questions for vendors: written coverage, negotiation topics; pre-launch, no public users yet.
