Task: DAW-B10d-flag-docs · Result: done

Changes:
- `src/shared/startup.ts`: `FLAGS.musicStudio` now `true`.
- `test/startup.test.ts`, `test/musicUi.test.ts`: assertions on the default flag updated.
- `docs/HANDOFF.md` (exact next step = 1.6.5 review/QA), `docs/CHECKLIST.md`, `docs/DAW-AUDIO-SERVICE.md`.

Commits: 91a405d DAW 1.6.5: DAW-B10d-flag-docs ...

Checks: typecheck pass; full `npm test` 2007 pass, 0 fail, 1 skipped; `npm run build` pass.

Open (in HANDOFF): live-engine mix differs between first and second pass; FileHandle GC warning on lock during streaming; confirm render-fails-on-lock rule; B10b reopen verified via restart; no in-app run after the flip (B10b used the dev override).

In-app checks: none. Manual checks needed: none.
