Task: T29-21-tsm-build-step-21 · Result: done

Changes:
- `src/shared/montage/scenes.ts`: `duplicateScene` (inserted scenes only).
- `src/shared/oplayer/defs.ts`: op `scene.duplicate`.
- `test/sceneDuplicate.test.ts`: new (2 tests).
- HANDOFF, CHECKLIST, plan "Changes during build".

Commits: 1645b31 TSM: plan task 21: scene.duplicate for inserted scenes (D4)

Checks: typecheck clean; `sceneDuplicate` 2/2; `oplayer`, `scenes`, `storyboardOutline` 22/22. No full suite (not a stage end).

Deviations: op only, no UI button; JSON clone because `structuredClone` fails on immer drafts; clip ids suffixed `@<scene>`.

In-app checks: none. Manual checks needed: none yet.
