# CODEX-REPORT: PERF-export-picture-stream-cache-remux

Agent: claude-opus
Result: done

Journey status: no journey stage regressed; Video / Music Video export of a sound-only change is now a remux (picture reused, nothing re-encoded), output identical to today's (decoded MD5s).

Full report: planning/reports/PERF-export-picture-stream-cache-remux.md.

- Picture stream `picture_<pictureKey>` (PICTURE_VERSION 1) in the render cache for MP4/MOV, non-split exports; mux by `-c copy`; any doubt ⇒ today's single pass. Existing segment/scene keys unchanged; picture streams evicted first.
- Estimate batches carry `strategy` (copy/remux/full) + one plain `reason`; picture stream counted in the space check. Export window UI = follow-up 3514nab (+ UIREVIEW 3514nab1).
- Tests: renderPictureKey 6/6, renderPictureStream 1/1 (vendor ffmpeg, video+audio identical), renderPictureEstimate 4/4; full npm test 3756 tests, 3753 pass, 0 fail, 3 skipped; typecheck + build ok; MAP regenerated.
- In-app (planning/app/checks/picture-stream-remux.mjs): 20/20 small and big; big 16-panel 1080p 20 s: remux 0.85–1.3 s vs today 5.4–5.7 s; 2 scenes + range: 1.25 s vs 4.8–8.2 s; first picture export +0.2–0.3 s when warm (two cold runs were outliers, non-QUIET).
- Found: start-up `cleanStaleWork` can delete another instance's running export work folder → 3514nac.
