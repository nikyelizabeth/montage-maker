Task: QA-1.6.5b · Result: done (no critical/high issue open; some items listed below stay open). Full text: planning/REPORT.md at the time of writing.

Checks: build:native ok; test:native 39/39; typecheck clean; npm test 2014 tests, 2013 pass, 0 fail, 1 skipped; build ok.

Findings: medium, Music Studio at 1280x720 (DPR 1 and 1.5) has Mixer and Inspector below the fold (scroll only); follow-up planning/queue/3297-DAW-UX-music-720p-fold.md. 1920x1080 fine.

In-app: b9e (sizes) pass except the finding; b10b 15/15 (journey 1 slice + journey 2, spawn counter 0, export vs Preview mean 0.80); hm1 3/3; 164-qp 6/6; b9b and b6 pass. Soak 10 min real service: xruns 0 to 0; playhead advanced ~612 s; service working set 280 MB flat; electron 478 -> 427 MB. Screenshots planning/app/shots/165-*.png.

Not done / open: journey 6 music-panel detach (not built, FUTURE_KINDS), journey 7 old fixtures in-app (unit tests only), journey 5 create-without-restart inconclusive, the 1.6.4 NOT-run player items, and the service starting from the packaged layout (needs npm run dist). Binary shipped and app start are covered by planning/release-auto.ps1; the missing-binary fallback by test/audioServiceMissing.test.ts.
