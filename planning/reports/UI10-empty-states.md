Task: UI10-empty-states · Result: done

Commit: 539a06d UI 1.6.2: UI10-empty-states Empty states for Library, Timeline and Jobs

Summary: shared EmptyState component + model (src/shared/emptyStates.ts) used by Library (none / first import), Timeline (no media), Jobs (and archive); Documents slot defined. Actions run real commands via the command registry (new command media.fromLibrary); pop-outs ask the editor (allowlisted). Jobs toolbar now wraps (Hide app no longer overlaps its label at 1280).

Checks: typecheck clean; npm test 1649 tests, 1648 pass, 0 fail; build OK; in-app planning/app/checks/ui10-run.mjs all PASS (shots planning/app/shots/162-ui10-*.png).

Open: Export… in the Jobs card isn't disabled without a project (same as menu). HANDOFF/CHECKLIST not updated (not requested).
Manual: Export… / Import media / From Library… buttons open their dialogs; pop-out buttons.
