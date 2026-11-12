# FEATURE-jpeg2000-master-export (3514mb): "JPEG 2000 master" in the Advanced export view

Agent: claude-opus
Result: done

Journey status: no journey regressed. New (private/dev builds): Video › Export video › Advanced › "JPEG 2000 master" → `<name>_j2k/` frames (+ WAV) or `<name>.mxf`; .jp2/.j2k/.j2c + J2K MXF import proven in the app.

- cp1 f05aaaec: format `j2k-master` = FFV1 MOV intermediate in the job's work folder + `src/main/jpeg2000Export.ts` master step (PCM 24-bit, `.part` names, frame check, cancel cleanup, X′Y′Z′ LUTs removed); options in `ExportRequest.j2k` (project format untouched); private-only, Advanced-only; registry implemented.
- cp2 4852daaf: Advanced view options (shared SegmentedControl + selects, X′Y′Z′ reason line), harness 7 themes × 1366x768/1440x900 + real sequence/MXF exports PASS.
- cp3 77df71c6: 60 s 1080p25 12-bit on i9-10900K — real job: lossless 44–51 s/181 MB, visually lossless 56–63 s/104 MB; worst-case grain: ~9.5 fps, 9.08 GB lossless / 5.75 GB visually lossless.
- cp4 c9dea05e: help page docs/help/video/jpeg2000-masters.md with harness shots; import check 5/5; CODEC-LICENSING row.
- Tests: jpeg2000Export 6/6 (5/3 bit-exact to the intermediate); full npm test 3914 / 3911 pass / 0 fail / 3 skipped; build ok; MAP regenerated.
- Decisions: HDR refused for J2K; Library + sequence refused; picture cache off. Deviations (files outside Owns) and follow-ups (estimate ignores options; label wrap for UI review) in the full report.

Full report: planning/reports/FEATURE-jpeg2000-master-export.md
