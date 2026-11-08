# Report

Task: T28-tsm-plan · Result: done

## Changes
- `docs/spec/2026-11-02-tsm-plan.md` (new): architecture review (Timeline, detached path, playback engine, panels/ops, Storyboard, Media/Library), data-model table, root-cause plan for the faint detached rows, reverse/speed honesty, 9 owner decisions, 31 tasks A1-E6 (section 10.7 is the final list), senior review (sections 10-11).
- `docs/spec/2026-11-01-user-profiles-design.md`: "Status report 2026-11-02" addendum (audit only; no profile build tasks).
- `docs/HANDOFF.md`: "Exact next step" -> plan task A1.
- `docs/spec/2026-11-02-timeline-storyboard-media-profiles-requirements.md`: committed (was untracked).

## Commits
6f3e566 Docs: timeline, storyboard and media plan (senior-reviewed), profiles audit, owner requirements

## Checks
Docs only; no typecheck/tests run.

## Agent findings (senior-engineer)
Verdict: proceed with changes. Blockers, all folded into plan section 10:
1. Panel identity in generated scenes is not the index (holes after T30 delete; `setScenePanels` is inserted-only): add split into `panel.restore` (scene-local) and `panel.add` (project-level, changes recipeHash).
2. Panel-index holder audit was incomplete: typed registry + guard test; reorder deferred after add/remove.
3. Media merge needs a media-id holder audit; protected/plain merges refused; no hashes of protected items in the meta cache.
Also accepted: more rendering causes, B split into B1-B7, transport clamp/mute-on-gain rules.

## Deviations / open questions
- Faint-row causes are hypotheses from code reading; nothing was run (HANDOFF says pop-out capture hung). A1 measures first.
- Reverse playback is not possible today; ships only if the C2 spike shows correct frames, else the button stays hidden.
- No task needs Opus. Owner decisions: plan section 4 (decisions 7 and 8 superseded by 10.1 and 10.8).

## In-app checks
none

## Manual checks needed
none
