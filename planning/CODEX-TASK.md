## STATE (updated 2026-11-11 by claude-opus)
Last commit: ae9131a8 FEATURE-jpeg2000 cp1 (cp2 commit follows)
Done: cp1 (src/shared/jpeg2000.ts encode args + DCI X'Y'Z' filter, registry backend `jpeg2000` private-only, legal packet 6.4, DISTRIBUTION-PROFILES row); cp2 (import: .jp2/.j2k/.j2c stills decoded by FFmpeg stdin→PNG→sharp via images.ts sharpInput, shared PROXY_IMAGE_EXTS, DECODE_EXTS, .mxf in VIDEO_EXTS; jpeg2000 11/11)
Next action: cp3 planning/design/CINEMA-DELIVERY.md + follow-up queue files (export wiring + help/harness, DCP); cp4 report/log.
Failing: none
Files in progress (uncommitted): none of mine (test/j2kProbe.scratch.test.ts is an empty scratch file: Manager delete)

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: FEATURE-jpeg2000-and-cinema-delivery
Release: 1.6.11
Lane: A
Size: large
Depends: 3514d (backend registry), 3514k (benchmarks â€” JPEG 2000 measured there too)
Owns: src/shared/exportFormats.ts (new entries via registry), src/main encoder args for JPEG 2000, import/decode support, docs/legal (JPEG 2000 entry in the three compliance categories), planning/design/CINEMA-DELIVERY.md (new), tests, planning/reports
Must-not-touch: existing export defaults, project format

# Goal
Owner 2026-11-09 15:00: "add JPEG 2000 if we can".
Part A (build): JPEG 2000 support through OpenJPEG (BSD-2; licence does not grant all third-party patent rights â€” record in the legal inventory) and/or FFmpeg's native jpeg2000 codec â€” pick by quality/speed benchmark.
- Import/decode: .j2k/.jp2 stills and image sequences, MXF JPEG 2000 (as available through our FFmpeg build).
- Export: JPEG 2000 image sequence (lossless 5/3 and visually lossless 9/7; 8/10/12/16-bit; RGB and XYZ), MXF JPEG 2000 wrapper if supported by our FFmpeg build. Lands in the Advanced export view (3514l); appears in Normal under "Best quality / Archive" only if verified.
- Tests: bit-exact lossless round trip, 12-bit precision, speed, file size, import into installed editors (install nothing).
Part B (plan only): Digital Cinema Package (DCP) and IMF delivery â€” DCI requirements (2K/4K, 24/48 fps, XYZ 12-bit, â‰¤250 Mb/s, PCM 24-bit 48/96 kHz, CPL/PKL/ASSETMAP XML, optional KDM encryption), what open specs/libraries exist and their licences (note: reference tools like DCP-o-matic are GPL â€” study, don't copy), validation tools, and whether any part needs a separate licence. Deliver a recommended release slot (fits the pro-workflow/colour-management release with ACES/OCIO) and queue files. No purchases.
