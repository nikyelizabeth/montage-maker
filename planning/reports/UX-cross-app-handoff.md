# UX-cross-app-handoff report
Agent: Claude
Result: partial

## Done (checkpoints 1, 3, 4)
- Pure logic `src/shared/handoff.ts` (start / complete / revert / unlink / linkStatus); original audio is always kept.
- Renderer service `src/renderer/src/store/handoff.ts`: one undo step per action; sending opens Music Studio (`mm:open-studio`).
- Soundtrack-piece context menu in TimelineView: Edit audio in Music Studio, Use edited audio, Back to the original audio, Open source in Music Studio, Unlink. Link badge (🔗, ⚠ when stale or missing); notes shown as the timeline note, not window.alert.
- The four commands are registered (`timeline.handoffSend/Use/Revert/Unlink`) in commands.ts, commandOrganisation.ts, the command map doc and the ui-feature-inventory fixture.
- Tests: `node --import ./test/ts-hooks.mjs --test test/commands.test.ts test/uiReachability.test.ts` = 25 pass, 0 fail; `test/handoff.test.ts` 6 pass (round-trip, undo, missing linked track, unlink, survives normalizeProject). `npm run typecheck` clean.
- Commit: 1065b0a0 (plus earlier cp1 commits).

## Update (later session)
- Help page `docs/help/video/edit-audio-in-music-studio.md` added and linked from docs/help/README.md; `npm run docs:map` regenerated docs/MAP.md.
- Full `npm test`: tests 3132, pass 3131, fail 0 (one test neither passed nor failed, likely skipped; not investigated). `npm run build` not run.
- Still missing: the harness screenshot of the soundtrack-piece menu (the help page has no image).

## Not done
- Checkpoint 2 (Edit in Image Studio): there is no Image Studio in src/ (grep finds no match), so it cannot be built truthfully; not faked. Re-queue when an image studio exists.
- Help page for the hand-off and real-app harness screenshot: not done. docs:map not regenerated.
- Full `npm test` and `npm run build` not run (only the relevant tests, per the minimal-checks rule).

## Follow-ups
- planning/queue/3600a1-UX-cross-app-handoff-b.md: harness screenshot of the soundtrack-piece menu for the help page.
- cp2 waits on an image studio; recorded in planning/roadmap/DEFERRED-FEATURES.md.
- Note: the "Not done" lines above about the help page, docs:map and full npm test are superseded by the "Update (later session)" section.
