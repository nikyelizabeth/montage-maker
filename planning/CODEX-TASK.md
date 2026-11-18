## STATE (updated 2026-11-18 by claude)
Last commit: cp1 setClipAnchor op + test/musicClipAnchor.test.ts (3/3 pass, typecheck clean)
Done: cp1 (R14-anchor dependency is done: report partial, this task is its follow-up)
Next action: cp2 Inspector Clip anchor control (shared components, command registry, harness shots), then cp3 docs/COVERAGE/tutorial + full npm test + build
Failing: none
Files in progress (uncommitted): none

Status: ready
Model: opus
Agents: claude
Id: R14-anchor-ui
Release: 1.6.16
Lane: A
Size: medium
Depends: R14-anchor
Owns: src/shared/music/model.ts (new setClipAnchor op only), music Inspector Clip tab, test/, docs/help/music-video/anchors.md, docs/help/COVERAGE.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules
Tests: npm run typecheck; targeted tests; full npm test + build before last commit
Patent: none known

# Goal
Let the user switch a music clip between Musical and Absolute, with help, shots and a tutorial step.

## Checkpoints
1. `setClipAnchor` music command: lock refusal, label, one undo step; musical to absolute keeps the sample start, absolute to musical derives the tick from the current tempo map. Done when a unit test covers both directions, undo and locked refusal.
2. Inspector Clip control using shared components and tokens, registered through the command registry. Done when harness shots in all themes at 100% and 200% are read against the design standard (UI self-review section in the report).
3. Update anchors.md (remove "Not available yet" for the switch), COVERAGE row, J1-5 tutorial step. Done when help test passes; then full npm test + build once.

## Manager decisions
Safest option: default stays Musical for library clips, Absolute for recordings; the switch never moves a clip on its own.
