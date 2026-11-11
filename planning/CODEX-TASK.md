## STATE (updated 2026-11-10T17:20 by claude-opus)
Last commit: (cp1, this commit) codec backend registry + build profiles + packaging audit
Done: cp1 (src/shared/codecBackends.ts registry/resolver/audit/inventory/per-OS table; exportFormats workflowCategory+formatBackends; encoderArgs av1CpuOrder from registry; scripts/ffmpeg profiles.json/profiles.mjs/audit.mjs, build.mjs+msys2-build.sh --profile, dist.mjs public-safe audit gate; test/codecBackends.test.ts 15/15)
Next action: cp2 docs/legal/DISTRIBUTION-PROFILES.md (per-OS table), report, follow-up queue file, full npm test + build, final commit.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: ARCH-codec-backends-and-build-profiles
Release: 1.6.11 (moved 2026-11-10: 1.6.10 is now a smaller, faster checkpoint)
Lane: A
Size: large
Depends: 3495f1â€“f3 (own FFmpeg build scripts, licence + codec inventory)
Owns: src/shared/codecBackends.ts (new), src/shared/exportFormats.ts + audioQuality.ts (resolve through backends), src/main/encoderArgs.ts / encoders.ts / split.ts (backend selection only), scripts/ffmpeg/ (second build config), packaging config (which binaries ship per profile), tests, docs/legal/DISTRIBUTION-PROFILES.md, planning/reports
Must-not-touch: project/preset format (G4 â€” old projects must open and export unchanged in the internal profile), UI layout beyond option lists, release-auto.ps1

# Goal
Owner 2026-11-09 13:50: keep every codec in the source code with switches, so choices can change later â€” but a switch that only hides a UI option does NOT change what is distributed (an encoder still inside the shipped ffmpeg.exe is still distributed). So:
1. Codec â†” implementation separation: the user picks a FORMAT (H.264 MP4, AAC, HEVC, AV1, VP9, Opus, FLAC, MP3, edit masterâ€¦); a backend registry picks the IMPLEMENTATION by capability detection + licence configuration + quality: e.g. H.264 â†’ x264 | OpenH264 (Cisco, user-downloaded) | Windows Media Foundation (h264_mf) | NVENC/QSV/AMF; AAC â†’ FFmpeg native | aac_mf; HEVC â†’ x265 | hevc_mf (needs user's HEVC Video Extensions) | NVENC; edit master â†’ prores_ks | dnxhd (DNxHR) ; lossless â†’ FFV1. Each backend entry: id, formats, availability check, licence class, shipped-or-downloaded, quality notes, allowed per distribution profile.
2. Build-time distribution profiles from the SAME scripts: `internal` (full FFmpeg incl. x264/x265/prores_ks â€” owner + tester builds) and `public` (an FFmpeg build that only contains the encoders the public profile allows; nothing disabled is present in the binary). Runtime switches only choose among implementations that are actually present. An audit step lists the encoders inside each packaged binary (`ffmpeg -encoders`, `-buildconf`) and fails the packaging if the public profile contains a disallowed encoder.
3. Workflow categories in the export UI (labels only, same pipeline): Delivery export / Edit master / Lossless master; the backend behind each is swappable without changing projects or presets.
4. Defaults stay exactly as today in the internal profile. The public profile's allow-list is NOT decided here: it ships as "all off except royalty-free + owner-approved" and is changed only by an owner decision after legal review.
5. Tests: backend resolution per profile, capability fallback, preset/project compatibility, packaging audit test, export harness per backend present on this PC.
Do not purchase anything, do not publish anything, do not change export defaults.

## Platform fit
- Reuses: exportFormats/audioQuality registries, encoderArgs
- Registers: codecBackends registry (new; G1 contract style: id, permissions/licence class, availability, compatibility, lifecycle)
- Specialised: Windows MF backends Windows-only
- Tests: as above
- New shared pattern?: yes â€” a backend registry; manager-approved (owner request 2026-11-09)
- Workflow: export
- Priority tier: n/a
- Map: export rows
- Deviations from the board: none

## Added 2026-11-09 14:39 (owner, from survey of Resolve / Premiere / Pro Tools / Audacity)
- Layered model for the registry: core (PCM, FLAC, FFV1, other reviewed) â†’ OS + hardware backends (Media Foundation, NVENC/QSV/AMF; VideoToolbox later on Mac) â†’ licensed native codecs (future ProRes/DNx agreements) â†’ optional external (user-installed FFmpeg) â†’ interchange (3514g) â†’ optional cloud (only if contractually covered). Each backend carries an explicit capability AND licence status; "technically available" â‰  "approved for public distribution".
- UX like Premiere: user picks format + quality; Mirage picks the available backend (hardware first, software fallback) and explains plainly when a capability is missing and why.
- Internal intermediates count too: e.g. render.ts uses libx264 -qp 0 for a lossless temp file. Inventory every internal encoder use; the public profile must route them to royalty-free codecs (FFV1/CineForm/MJPEG/raw) without changing output.
- Platform awareness: per-OS capability table (Windows now; Mac/Linux columns reserved).
- Destination-aware export (2026-11-09): the export dialog can start from the goal â€” Upload to platform / Send to another editor / Keep original quality / Save space / Archive â€” and recommend a verified path from the backends actually available + verified compatibility (never from licensing assumptions); Advanced panel keeps full control. UI change follows the design rules (protected/flexible tiers; mockup + SIGNOFF).
- MANDATORY before the first public release (owner 2026-11-09 15:15): per-build media compliance manifest generated in CI for internal / public / licensed-pro builds â€” included binaries (ffmpeg/ffprobe, Electron ffmpeg.dll, native modules, SDKs), build config + codec flags, copyright licences, patent review status (reviewed/pending/restricted/n.a.), distribution permission (internal-only / approved public / vendor-authorised), evidence links. CI compares real release artifacts against an approved allowlist and FAILS on any unexpected binary, encoder or licence. Feeds from 3495f3's SBOM generator.

## Manager 2026-11-10 16:08: moved up (owner approved). Public-safe profile hides HEVC encode (flag from 3481a00b) and can hide Edit master; private builds keep everything. SVT-AV1 comes from 3495u.

## Owner 2026-11-10 16:21: fill in macOS + Linux (approved)
- **macOS backends:** VideoToolbox â€” h264_videotoolbox, hevc_videotoolbox, prores_videotoolbox (Apple Silicon only); AudioToolbox â€” aac_at. These are the preferred macOS encoders (OS-provided). Detect availability at runtime per machine.
- **Linux backends:** VAAPI (h264_vaapi, hevc_vaapi, av1_vaapi; Intel/AMD) and NVENC; CPU fallbacks x264/x265 (private profile) and SVT-AV1. Public-safe Linux default: **AV1 (SVT-AV1) + Opus**; H.264 via GPU where available.
- **Per-OS capability table** filled for Windows, macOS and Linux (encoder id, hardware/OS requirement, licence/patent note, enabled in private / public-safe profile). HEVC and Edit master stay governed by the profile flags (public-safe: off unless OS-provided and counsel confirms).
- macOS/Linux paths are covered by unit tests on the selection logic and fake capability probes (no Mac/Linux hardware here); real-device checks are noted as pending in the report.
