## STATE (updated 2026-11-11 by claude-opus)
Last commit: 48f49554 FEATURE-jpeg2000 cp2 (final report commit follows)
Done: cp1, cp2, cp3 (registry planned until export, CINEMA-DELIVERY plan, proposed DCP/IMF tasks, queue 3514mb + 3514mb1), cp4 (report, log; npm test 3904 pass/0 fail/3 skipped, build ok)
Next action: none — task done; export wiring/help/harness continue in queue/3514mb.
Failing: none
Files in progress (uncommitted): none of mine (test/j2kProbe.scratch.test.ts is an empty scratch file: Manager delete)
Output: ae9131a8, 48f49554, + final report commit

# Task

Status: done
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
