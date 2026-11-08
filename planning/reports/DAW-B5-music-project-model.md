Task: DAW-B5-music-project-model · Result: done

Commit: 81e131e DAW 1.6.5: DAW-B5 music project model

See planning/REPORT.md at the time of writing; summary:
- New `src/shared/music/model.ts` (typed/versioned/validated view of `Project.music`, pure commands, caps, migration skeleton, media inventory), `store/musicEdits.ts`, scoped undo in `store/project.ts`, `hasMusicData` via `musicHasContent`, backup-before-migrate in `writeProjectTo`.
- Checks: typecheck clean; `test/musicModel.test.ts` 14/14; full `npm test` 1896 tests, 0 fail; `npm run build` OK.
- In-app: real save/reload with a music section (`planning/app/checks/daw-b5-run.mjs`) 5/5 PASS.
- Deviations: Project.music stays raw JSON (typed view, not a rebuilt object); newer-section read-only enforced at the music-edit level; `undoScope` no-op in view windows; HANDOFF/CHECKLIST not touched; ADR file 3210 not found.
- Manual checks: none.
