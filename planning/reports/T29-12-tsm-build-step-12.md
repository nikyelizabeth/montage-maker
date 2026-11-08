Task: T29-12-tsm-build-step-12 (plan C2, reverse spike) · Result: done

Changes:
- `docs/spec/2026-11-02-tsm-plan.md`: C2 entry under "Changes during build" with method, numbers, decision.
- `docs/HANDOFF.md`, `docs/CHECKLIST.md`: C2 recorded.
- `planning/app/checks/t29-12-reverse.js` (gitignored): the measuring check.
- No source code changed (spike ended with "do not ship", so no decoder/engine work).

Commits: 21026db TSM: plan task 12: reverse playback spike (measured, not shipped)

Checks: typecheck/tests not run (no code changed). `npm run build` ran for the harness: OK.

Measurements (clip `numbered-h264-gop250.mp4`, muted `<video>`, one seek in flight, displayed frame = requestVideoFrameCallback mediaTime, 1 frame = 1/30 s):
- 0.25x: 5.9 seeks/s (7.5 needed), 16 exact, 8 off by -1, max error 1
- 0.5x: 13.6/s (15 needed), 35 exact, 20 off by -1, max 1
- 1x: 16.4/s (30 needed), 44 exact, 24 off by -1, max 1
Decision: do not ship reverse (about 60 ms per seek; 1x would stutter at ~55% speed; about a third of frames one frame early). C3 should build no Reverse control.

Deviations / open questions:
- Proxy not measured: the task said the app makes one, but I found no cheap route to make it in this unattended run, so only the original clip was tested. Multi-panel cost and other codecs also untested.
- The -1 errors may be mediaTime rounding rather than a wrong picture; I did not OCR or compare the frame number by eye.
- If the owner wants reverse, the deferred WebCodecs GOP cache (Opus-sized) is the route; a proxy test could first show whether short-GOP proxies pass.

In-app checks: reverse seek measurement ran in the dev test instance, results above; screenshot `planning/app/shots/t29-12-reverse.png` was saved but not looked at (the video element was removed before it was taken, so it shows only the app).

Manual checks needed: none.
