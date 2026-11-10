# UIREVIEW-ux-audit-fix-batch (3490a-3490g)

Agent: claude-opus
Result: waiting

## Why waiting
The task says (Depends, manager 2026-11-09 22:55): wait until all of 3490a–h are merged into develop before reviewing. They are not all merged yet:

| Fix | Lane B commit | On develop? |
|---|---|---|
| 3490a UX-combined-bar-fit-one-export (F2/F3) | 59edb826 | no (`git merge-base --is-ancestor 59edb826 develop` → exit 1) |
| 3490e UX-music-commands-studio-scope (F8) | 2dca772f | no (exit 1) |
| 3490f UX-undo-in-studio-bars (F9) | e3426f50 | no (exit 1) |
| 3490c UX-one-edit-toolbar, 3490d UX-music-add-audio-visible | via ad4cf4f3 | yes |

Lane B also still has queued 3490e1/3490f1 UIREVIEW files in planning/queue-b.

A review now would judge a develop build without the Music Video bar, command scoping or Undo/Redo fixes, and would report them as failures that are only unmerged work. I did not review, take screenshots or queue a fix task.

## Re-check 3 (2026-11-10, claude-opus)
- 2dca772f (3490e) and e3426f50 (3490f) are on lane-b (`git log lane-b --grep` finds them) but still not on develop (merge-base exit 1).
- 59edb826 (3490a, "lane-b: UX-combined-bar-fit-one-export") still exists as an object but is on NEITHER develop NOR lane-b (`git merge-base --is-ancestor 59edb826 lane-b` → exit 1; `git log --all --grep=combined-bar-fit` finds nothing reachable). It appears orphaned (likely lost in a lane-b reset/discard). **Manager:** 3490a must be re-applied/re-queued in lane B, or this review will wait forever on it.

## Next
Run this task again once 3490a, 3490e and 3490f are on develop. Status stays `ready`.

## Dirty tree on entry
Many planning/ files were modified on entry (planning/app/*, planning/app/shots/*.png, CODEX-LOG-C.md, CODEX-TASK-C.md, CURRENT-RULES.md, MANAGER-DECISIONS, adr). I did not commit them.
