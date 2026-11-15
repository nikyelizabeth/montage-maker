# Task

Status: ready
Model: sonnet
Agents: claude,cursor
Id: FIX-CE-sync-lock-review
Release: 1.6.18
Lane: B
Size: small
Depends: UIREVIEW-CE-sync-lock
Owns: src/renderer (timeline lane header components and their CSS only), src/shared/commands.ts (labels only), docs/help/video/lane-lock-sync-lock.md, docs/help/video/images/lane-lock-sync-lock-*.png, planning/app/checks/lane-lock-headers.mjs, planning/reports/FIX-CE-sync-lock-review.md
Must-not-touch: src/shared/montage/laneLock.ts semantics, native/, SIGNOFF.md, baselines

# Goal
Fix the medium findings in planning/reports/UIREVIEW-CE-sync-lock.md.

## Checkpoints
1. Lock icon instead of the letter "L" and a distinct sync icon instead of "Y". Use shared icon components and tokens. Tooltips and aria labels read "Lock track" / "Sync lock". Done when the toolbar "S M L" group is no longer confusable with lane chips in a re-shot.
2. Locked lane shows state on the lane itself: header tint plus lock glyph, and clips drawn with a dimmed or hatched overlay. Use tokens, and make it work in Mirage, Light and HC. Done when the Main lane shot shows it in all 3 themes.
3. (low, same pass) Raise the chip hit target to about 18 px. Raise inactive contrast. Decide Titles/Captions lanes and record the decision in the report. Done when shots show it.
4. Re-shoot Mirage, Light and HC at 1366x768, add one shot of the refusal message and one of Ctrl K, and Read the shots. Update the help images. Done when the report lists the shots.

Checks: `npm run typecheck` and the targeted tests. No full suite unless CSS tokens change (then full `npm test`).
A new review `3799a061b-UIREVIEW-CE-sync-lock-fix` must follow.

## Manager decisions
Keep both buttons. Reorganise, do not remove. Lock semantics unchanged.
