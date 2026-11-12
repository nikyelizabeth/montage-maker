# FEATURE-jpeg2000-and-cinema-delivery (3514m): JPEG 2000 encoder settings, import, cinema plan

Agent: claude-opus
Result: done

Journey status: no journey regressed. New: .jp2/.j2k/.j2c photos and JPEG 2000 / XDCAM .mxf videos import (scan, thumbnail, preview proxy, export pipe). JPEG 2000 is not an export choice yet (queued 3514mb).

- cp1 ae9131a8: src/shared/jpeg2000.ts on FFmpeg's native jpeg2000: 5/3 lossless (bit-exact), 9/7 q3 visually lossless (63 dB at 65% size), 8–16-bit, .jp2/.j2c sequence or MXF, float DCI X′Y′Z′ chain within 1 code of SMPTE 428-1. Registry backend private-only. Legal packet §6.4.
- cp2 48f49554: import via FFmpeg stdin→PNG→sharp (sharp has no OpenJPEG); protected bytes stay in memory; one shared PROXY_IMAGE_EXTS; .mxf video.
- cp3: registry backend set to `planned` until export wiring; planning/design/CINEMA-DELIVERY.md (DCP/IMF plan, recommended slot 1.6.14 with OCIO/ACES); DCP/IMF tasks proposed in planning/replan/proposed-tasks/; queued 3514mb (export + help + harness) and 3514mb1 (UI review).
- Tests: jpeg2000 11/11; exportBackends+codecBackends 50 pass / 2 hardware skips; typecheck clean; full npm test 3907 / 3904 pass / 0 fail / 3 skipped; build ok. No in-app harness run (3514mb).
- Findings: OpenJPEG ~2.2x faster but not in our build (recommended for DCP only); native layer_rates is not a hard DCI rate cap.

Full report: planning/reports/FEATURE-jpeg2000-and-cinema-delivery.md
