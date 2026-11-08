Task: T33a-stage-e-recheck · Result: done

Changes:
- docs/HANDOFF.md: Verification log entry for the recheck. No source code changed.
- planning/app/checks/t33a-*.js, t33a-drop.mjs (gitignored scratch): check scripts. `t33a-drop.mjs` drops real files via CDP `Input.dispatchDragEvent` (works as a substitute for the native file dialog).

Commits: 8150daa TSM: stage E recheck

Checks: `npm run typecheck` clean. Full `npm test` / `npm run build` not rerun for the commit: no code changed (build was run once to start the test app).

Deviations / open questions:
- Minor, not fixed (out of scope, no real bug): the "Merged 4 duplicate items into 4" notice stays in the Media panel after Undo; Library default sort direction is descending for every key.
- Project has only one non-card scene, so Scene grouping was seen with one bucket only.

In-app checks (all pass, screenshots in planning/app/shots/):
- Remove duplicates (videos+images+dups, 26 items): 4 exact groups shown, keep-choice honoured, 26 -> 22, 28 clips remapped with 0 orphans, Undo restores 26, dups still on disk: t33a-07-dup-open.png, t33a-08-dup-merge.png, t33a-09-undo.png
- Media sort (9 keys) and group-by (Panel 7/7/6/6, Scene, Assigned, Type 14/12, others), collapse/expand, search kept: t33a-10-sortgroup.png, t33a-11-groups.png, t33a-12-collapse.png
- tm/many (3,026 items): sort 8-13 ms, group 5-13 ms, virtualised scroll to the end 189 ms, Unassigned/Shared 3,000: t33a-14-many.png, t33a-15-unassigned.png
- Library (10 images): all sort keys and group options run, no errors: t33a-20-lib-group.png

Manual checks needed: Library "Find duplicates…" dialog; Group by month with dated files; feel of scrolling the 3,000-item list.
