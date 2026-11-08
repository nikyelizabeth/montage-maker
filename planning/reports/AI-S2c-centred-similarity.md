Task: AI-S2c-centred-similarity · Result: done

Changes:
- `src/main/index/suggest.ts`: mean-centring. New `MeanAcc` (incremental add/remove running mean), `centred`, `areaMeans` (one mean per protection area, none below `MIN_CENTRE_ITEMS` = 6). `folderCentroids` and `bestFolder` now work on centred, re-normalised vectors (the centroid remembers its area's mean). `PANEL_MATCH` 0.75 → 0.25, `AUTO_MATCH` 0.8 → 0.30, with the numbers in a comment.
- `test/suggest.test.ts`: new tests for the centring maths, the incremental mean (add/remove) and domain separation; existing tests given filler items so areas reach 6 items; the AUTO_MATCH assertion updated.
- `docs/spec/2026-11-02-ai-plan.md`: "Changes during build" entry S2c with the measurement table.
- `docs/HANDOFF.md`: Unresolved issue "AI S2c (to calibrate on real photos)".
- `planning/app/checks/ai-s2c-*.js|mjs`: setup, Smart on, poll and score-table scripts (not committed; planning scripts).

Commits: 4c6dbe6 AI: S2c: mean-centred similarity for folder suggestions

Checks: `npm run typecheck` clean. `test/suggest.test.ts` 16/16 pass. Full `npm test` and `npm run build` were not run before the commit (the task asks only for typecheck and covering tests). A build was made earlier for the in-app measurement, with a temporary score dump that is removed again before the commit.

Agent findings: none consulted.

Deviations / open questions:
- Fresh data folder (the old test profile was locked, README route used), so the model and ort runtime were downloaded again and the same S2b data re-imported (29 items, 23 unfiled, folders Nature and Words of 3).
- The mean is rebuilt from the open areas on every call rather than kept persistently; `MeanAcc` is incremental and tested, but nothing is stored. This avoids stale means after re-embedding or removal.
- Centring separates right from wrong but not perfectly: right 0.319 / 0.361 / 0.367; wrong night-city 0.275, the rest ≤ 0.054. Raw S2b: right 0.80-0.84, wrong 0.85-0.86. The margin to the second folder does not discriminate (wrong 0.344 vs right 0.347), so no margin rule was added. Only 3 right matches, synthetic images: marked "to calibrate on real photos" in HANDOFF Unresolved.
- The V2 rank check was not re-run: centring is used only for folder suggestions and the search code is untouched, so search results cannot change (the fallback the task allowed).
- An area with fewer than 6 items now gets no folder suggestions at all (no meaningful mean).

In-app checks: measurement only (score table via `planning/app/checks/ai-s2c-07-scores.mjs`, from the temporary dump). No UI behaviour was changed; no screenshots of interest (planning/app/shots/ai-s2c-*.png are setup captures).

Manual checks needed: try "Sort new items automatically" and the suggestions panel on a real photo Library with a few folders of 3+ items each; confirm the suggestions look sensible at 0.25 / 0.30.
