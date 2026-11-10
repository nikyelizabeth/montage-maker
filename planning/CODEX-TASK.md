## STATE (updated 2026-11-10 by Claude)
Last commit: see git log (UX-cross-app-handoff cp1 UI wiring)
Done: pure hand-off logic src/shared/handoff.ts + AudioLink + test/handoff.test.ts (6 pass); renderer service src/renderer/src/store/handoff.ts (send/bounceBack via audio:derive:clips 'bounce'/revert/unlink, one undo step each); soundtrack-piece context menu entries in TimelineView (Edit audio in Music Studio / Use edited audio / Back to original / Unlink); typecheck OK
Also done: send opens Music Studio (mm:open-studio event handled in App.tsx -> switchStudio).
Also done (cp1 UI): 🔗 badge on linked pieces in the timeline + "Open source in Music Studio" menu entry; typecheck OK.
Also done: badge shows ⚠ instead of 🔗 when a link is stale/missing (linkStatus per draw); typecheck OK.
Also done: window.alert replaced by the timeline's auto-hiding note (setPanelNote); typecheck OK.
Also done: 4 hand-off commands (timeline.handoffSend/Use/Revert/Unlink) registered in commands.ts + commandOrganisation + command map doc + ui-feature-inventory fixture; commands/uiReachability/handoff tests 25 pass, typecheck OK.
Also done: help page docs/help/video/edit-audio-in-music-studio.md + README link; docs:map regenerated; full npm test: 3132 tests, 3131 pass, 0 fail.
Next action: none for this task; screenshot queued as planning/queue/3600a1-UX-cross-app-handoff-b.md; cp2 deferred (no image studio) in DEFERRED-FEATURES.md. Report: planning/reports/UX-cross-app-handoff.md (partial).
Failing: none
Files in progress (uncommitted): none of mine

# Task

Status: done
Model: sonnet
Id: UX-cross-app-handoff
Release: 1.6.9
Lane: A
Size: large
Depends: UX-never-lose-work
Owns: src/renderer (context menus, hand-off service), src/main (project linking), test/
Must-not-touch: native/

## Goal
Owner 2026-11-07 (ADDENDUM-UX-QUALITY UQ-7). The suite should beat separate apps: send a clip to another studio and get it back updated. Check roadmap 1.6.12 combined-model work (drafts/1.6.12/3619) and build on the same model rather than a parallel one.

## Checkpoints
1. Video/Combined: right-click audio clip -> "Edit audio in Music Studio" opens a linked music project; saving/bouncing replaces the clip (non-destructive, original kept, undo works).
2. Video/Docs: right-click image or still -> "Edit in Image Studio" with the same round-trip.
3. Linked items show a badge + "Open source" / "Unlink"; stale links detected on open.
4. Tests for round-trip, undo, missing linked project, unlink.
5. Report planning/reports/UX-cross-app-handoff.md, Status: done.


## Manager 2026-11-09 22:55
Held out of 1.6.9 per owner-approved replanning (Part A, A4). Re-placed by the M1 / Foundations Core plan (3464 autosave + crash recovery = Foundations Core P0).

## Manager 2026-11-09 23:00
Restored to the queue: owner revised direction (no 1.0 rush; private development continues with the full roadmap).
