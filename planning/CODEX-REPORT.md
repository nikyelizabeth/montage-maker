# FIX-UX-music-docked-mixer-and-meter-strip-review2
Agent: claude-opus
Result: done

Journey status: Music Arrange/Mix journey stages unchanged (no regression). The mixer and arrange checks pass at 1366x768 and 1440x900.

Full report: planning/reports/FIX-UX-music-docked-mixer-and-meter-strip-review2.md
- N1 fixed: a lit S, M, R or lock in the strip cards keeps its width (no ✓ glyph; inset ring + aria-pressed). The soloed Vox row is aligned with the other strips (M offset 6, S width 18) and nothing is outside the card.
- N2 fixed: `.music-main > .lower-panel { min-height: auto }`, so the arrange column no longer overflows at 1366x768 (scrollHeight 478 = clientHeight 478; before the fix 499 vs 478). There is one lanes scrollbar.
- L1: the scrub line tooltip was added. L3: the OUT title already existed.
- Tests: typecheck clean; design:check OK; ux-music-mix-shot 26/26 PASS at both sizes; npm test 2965 tests, 2964 pass, 0 fail, 1 skipped; build ok.
- qa:ui 1366x768@100: only music-hc was refreshed (cause: a stray Media Player popup in the committed row). music-light was not refreshed, because the new shot caught an "engine stopped" flaky state. That row, combined-light/hc and the remaining non-music differences are flagged for the manager (out of scope).
- Re-review: 3451yg1d (already queued).
