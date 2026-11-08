Task: SH3-music-design-primitives · Result: done

Full report: see `planning/REPORT.md` (same content). Summary: internal music design primitives (track header, channel strip, meters, waveform/MIDI canvases, musical ruler) in `src/shared/musicUi.ts` and `src/renderer/src/components/music/`, shown only in a dev gallery gated by unpackaged + `MM_TEST_HOOKS=1` + `MM_TEST_GALLERY=music`. Commit 56dff0c. typecheck clean; full `npm test` 1670/1671 pass (1 skipped); build OK; screenshots `planning/app/shots/162-sh3-*.png`.
