# ALERT (lane A, claude-opus, 2026-11-18): stray untracked file breaks lint:boundaries

`src/renderer/src/music/fitToLengthText.ts` (and its folder `src/renderer/src/music/`) was created by mistake during R14-fit-to-length-ui and moved to `src/renderer/src/store/fitToLength.ts`. It is untracked and never committed, but agents cannot delete files (rm / git clean refused).

While it exists, `npm run lint:boundaries` and the test "repository UI layer allowlist is current" fail with
`FAIL new layer violation src/renderer/src/music/fitToLengthText.ts: renderer file is outside a known layer folder`.
docs/MAP.md also counts it (ui 607 instead of 606).

Manager: delete `src/renderer/src/music/` (move to planning/_to_delete/), then `npm run docs:map`.
