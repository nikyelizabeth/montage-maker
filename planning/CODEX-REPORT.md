# R14-modulation-video-b
Journey status: Music Video → a song modulator moves the whole picture in Preview and export (Labs `labs.pictureModulation`); no existing journey stage changed (no bindings = identical Preview, graph and cache key).
Agent: claude-opus
Result: done. Full report: planning/reports/R14-modulation-video-b.md
- cp1 `setVisualModulation` (one undo step, validated, empty list removes key). cp2 Preview + export read one set of thinned keyframe tracks (shared/music/visualModTrack.ts): export after overlays (main/visualModExport.ts), Preview after texts (preview/visualModPreview.ts). cp3 "Modulate picture" in each Modulation card (Music Video + Labs), Ctrl K `music.modulatePicture`, notices. cp4 help page + COVERAGE + offline help.
- Tests: modulationVideo 11/11, modulationVideoParity 7/7 (every frame incl. past song end, real FFmpeg render); full npm test 6080 tests, 6070 pass, 0 fail, 10 skipped; typecheck + build ok; harness r14-modulation-video 24/24 at 1366x768 and 1440x900 (7 themes x 100/150 %).
- Found: bundled FFmpeg refuses `-filter_complex_script` (long-graph exports fail) → queue/0200a4ba-FIX-ffmpeg-graph-file-option.md. Single-layer targets → queue/0200a4bb-R14-modulation-video-c-layers.md. UIREVIEW already queued (0200a4b1).
