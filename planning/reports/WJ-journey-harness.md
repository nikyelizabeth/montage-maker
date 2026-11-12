# WJ-journey-harness (1.6.9)

Agent: Claude
Result: done

## Journey status
J1 Musician: **5 passing / 5 possible / 8 total** (`npm run journeys`, this PC, 2026-11-09). Stage 1 3/3, stage 2 16/16, stage 3 8/8, stage 4 21/21, stage 8 17/17; stages 5, 6, 7 recorded "not yet available". Results: `docs/journeys/results/1.6.8.md` and `.json`. No stage regressed (no earlier recorded run existed).

## What
- `scripts/journeys.mjs` + `npm run journeys` (`-- --protected` adds the PIN-locked variant, `-- --skip-run` re-renders): runs harnesses via `planning/hw.ps1`, maps checks to stages, writes results json/md, updates the J1 row of the HEALTH Journeys table, exits 1 on a failing possible stage or a regression vs the previous recorded run (WJ-3).
- `planning/app/checks/j1-stage4-footage.mjs` (new, stage 4): Music project with a recorded MIDI clip, footage imported through Media > Import files, save, two graceful relaunches; canonical music hash unchanged, footage kept, footage bytes unchanged.
- Test hook `MM_TEST_PICK_MEDIA` (`testPickMedia` in `src/shared/testHooks.ts`, used by `media:pickFiles` in `src/main/index.ts`): same conditions as the other hooks (unpackaged, MM_TEST_HOOKS=1, isolated data); unit test added.
- Stages 1-3 and 8 reuse the existing `daw-d18-journey.mjs` unchanged.
- Docs: `docs/journeys/README.md` (runner + gate), J1 page, HEALTH row, `docs/MAP.md` regenerated.

## Evidence
- `npm run journeys`: d18 journey 44/44, stage-4 21/21, "J1 Musician: 5 passing / 5 possible / 8 total".
- `test/testHooks.test.ts` 5/5; `npm run typecheck` clean; `npm run build` OK; full `npm test`: tests 3078, pass 3077, fail 0, skipped 1.

## Limits / decisions
- Footage is a generated test clip, not real camera footage. Per-stage times are cumulative harness marks, not isolated. xruns are "unknown" in the runner (owned by `daw-d18-busy-capture`). Protected variant is implemented but was not run this session.
- Codex decision: stage 1 gets only the 3 creation checks (its save/reopen identity is counted in stage 8's reopen checks).
- For the manager: add "run `npm run journeys`, block on REGRESSION" to the QA-* line of CURRENT-RULES section 6/9 (that file has uncommitted manager edits, so I left it alone). The QA gate rule is currently documented only in `docs/journeys/README.md`.
- Manager: delete: none.
