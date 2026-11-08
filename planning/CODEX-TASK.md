## STATE (updated 2026-11-07 by claude)
Last commit: (this commit) UX-fixtures-side-by-side
Done: CP1 shots, CP2 report, CP3 fixture titles (proxy badge deferred, reason in report), CP4 checks
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-fixtures-side-by-side
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-fidelity-fixtures (checkpoints 1-2 done, commit b1af439e)
Owns: planning/app/checks, planning/reports, scripts/fixture-demo.mjs, test/fixtureDemo.test.ts
Must-not-touch: src/renderer (the UI fixes belong to 3444b-f), native/, export pipeline, project data format

## Goal
Finish checkpoint 3 of UX-fidelity-fixtures: real-app screenshots of the four `npm run fixture:demo` states next to the concept PNGs in planning/designs/concept/, with a list of every visible difference.

## Checkpoints
1. Harness check `planning/app/checks/ux-fixture-shots.mjs`: run `npm run fixture:demo -- --kind all`, start the built app (via planning/hw.ps1) with `MONTAGE_USER_DATA=<profile>` and MM_FLAG_MUSIC_STUDIO=1 at 1440x900 Mirage theme, open Demo Song, Demo Video, Demo Combined and the Home screen, save PNGs to planning/app/shots/fixtures/. Done when: 4 PNGs exist and each project opens without a load error (check prints PASS lines).
2. Report planning/reports/UX-fidelity-fixtures.md: each screenshot beside its concept PNG, and a table of every visible difference with the owning task (3444b home, 3444c video, 3444d music, 3444e combined) or a reason. Done when: the report lists all four pairs.
3. Fixture gaps found while doing 1: verify the demo Video project shows 8 library clips and three audio rows; if the app needs a real proxy (badge) or title texts, extend the fixture by generating the real thing (ffmpeg proxy via the app's own proxy path, TextScript titles), never a fake badge. Done when: fixtureDemo test extended and passing.
4. Typecheck, `node --import ./test/ts-hooks.mjs --test test/fixtureDemo.test.ts test/uiReachability.test.ts`, then full npm test + build before the final commit.

## Manager decisions
- Fixtures are plain `.montage.json` projects written by scripts/fixture-demo.mjs (no new format); settings.json carries only `ui.recent`.
- Home favourites, running jobs and templates are shown only if the Home screen has those features; the fixture does not invent data for absent features.
- The "Prophet" track uses the built-in `builtin.pad` preset (the only real instrument); its name is a label only.
