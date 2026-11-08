Task: REVIEW-haiku-work · Result: done (with items left open, listed below)

Scope found: only four commits carry the Haiku trailer: ARCH-2 (12ff789), ARCH-3 (db01499), B7d part 1 (5e4713d, clipAck) and B7d3 part 1 (93928cd, transport bar). B9 and B10 commits (B9a-f, B10a-d) are trailed Sonnet, so they were not re-reviewed.

Findings and fixes:
1. ARCH-3 P4 "video frame parity FAIL" was a harness error, not a product bug. The script grabbed the export frame with `ffmpeg -ss` at the frame middle, which returns the NEXT frame (known from KP-keyframe-parity, which added `exportShift`). Fixed `planning/app/checks/arch3-parity.mjs` (P4 uses `exportShift: -0.5/30`; the late grab is kept as information, P4b). Rerun: P1 1.39 / P2 0.997 / P3 0.748 reproduce exactly; P4 same-frame mean 1.988, max 124 (PASS); P4b late grab 5.067 / 255 (the old "failure"). `docs/benchmarks/parity-results.md` rewritten.
2. P3 "not yet investigated" was wrong: H1 traced the max-114 edge to a 1 px centring difference in the export. Doc corrected; the 1 px centring is still unfixed (open, low).
3. `render-baseline.json` was referenced but never committed. Added (trimmed). Numbers in `render-baseline.md` match it.
4. ARCH-2: `automationAtSample` was O(n) per call; now O(log n), same results.
5. B7d3: `rulerSample` returned NaN for NaN x; fixed and tested.
6. ARCH-2 test gaps filled (note-on velocity 0, interleaved targets, max-size curve).

Commits: 5830f8c DAW 1.6.5 review: REVIEW-haiku-work ...

Checks: typecheck clean. npm test 2011 tests, 2010 pass, 0 fail, 1 skipped (pre-existing). test:native 39/39. build pass.

Deviations / open questions: left open: analysis refs not in musicMediaUses and `protected` not enforced (no writer yet); visualValueAtFrame backward scan; arch3 scripts are in gitignored planning/; audio parity not measured; one-run baseline. `git rm test/bench/renderBench.test.ts` was refused in unattended mode; the skipped placeholder stays.

In-app checks: arch3-parity.mjs rerun, 5/6 as designed (P4b informational). Results planning/app/shots/arch3-parity-results.json; frames h1-arch3-p4-*.png.

Manual checks needed: none.
(Full detail: planning/REPORT.md)
