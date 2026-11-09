## STATE (updated 2026-11-09 by claude-opus)
Last commit: 937f11d9 FIX-UX-DAW-D16b-review3: More popover stays attached to its More button
Done: checkpoints 1-4 (N8 shared hook fix, N9 help image, N10 re-measure; rt-bounce 72/72; npm test 3033 pass 0 fail; build ok)
Next action: none; task done, review 3452b1d2-UIREVIEW-DAW-D16b-review3 queued.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-UX-DAW-D16b-review3
Release: 1.6.9
Lane: A
Size: small
Depends: UIREVIEW-DAW-D16b-review2
Owns: src/renderer (bounce controls: src/renderer/src/components/music/InstrumentFreeze.tsx and its styles; piano-roll More popover: src/renderer/src/components/music/PianoRoll.tsx `.piano-more` and pianoRoll.css; shared placement hook src/renderer/src/components/usePopoverPlace.ts â€” behaviour must stay compatible for its other users src/renderer/src/ui/Controls.tsx and src/renderer/src/ui/Popup.tsx), src/shared/popover.ts (placement math only, if needed), src/shared/commands.ts (+ src/shared/commandOrganisation.ts entries), src/shared/music/realtimeBounce.ts (labels only), docs/help, test/, planning/app/checks/rt-bounce.mjs, planning/reports/FIX-UX-DAW-D16b-review3.md
Must-not-touch: native/, src/main (job/capture logic), audio protocol, encryption/protected-media paths, planning/reports/fidelity/SIGNOFF.md, baselines not changed by this task
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/instrumentFreezeUi.test.ts test/realtimeBounce.test.ts test/uiReachability.test.ts (+ any popover-placement test that exists or that you add); harness rt-bounce.mjs via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/rt-bounce.mjs`

# Goal
Fix the findings of planning/reports/UIREVIEW-DAW-D16b-review2.md (verdict FAIL, 1 medium, 2 low) for the Music Studio piano roll â€º More popover. N1-N6 of the previous reviews are fixed. Don't rework the bounce controls or the popover's content.

## Platform fit
- Reuses: shared `usePopoverPlace` / `placePopover` (fix it there, not with a one-off in PianoRoll), shared `Button`/`Select`, `instrumentBounce` store.
- Registers: nothing new.
- Specialised: none. New shared pattern: none (a scroll/resize re-place in the existing shared hook is a fix, not a new pattern).

## Checkpoints
1. N8 (medium): the More popover stays attached to its anchor (the piano-roll toolbar "More" button). Re-place it on any scroll (capture-phase `scroll` listener on window, removed on close) and when its own size changes (ResizeObserver on the popover). When the anchor is scrolled fully out of its scroll container's visible area, use one of: (a) scroll the anchor back into view (`scrollIntoView({block:'nearest'})`) when the popover opens or its content changes, or (b) pin the popover to the container's visible edge. It must never sit over unrelated controls (the lower panel's "Collapse" button or the MIDI Editor tab row). Keep it open while a bounce runs (no outside-click close; manager decision). Where focusing the note grid scrolls the toolbar away, use `focus({preventScroll:true})` if that is the cause. Check the change doesn't break Controls.tsx / Popup.tsx popovers (their existing tests + one harness glance). Done when: rt-bounce.mjs, in its default flow (grid focused, Ctrl+S as today), asserts in every shot that the More button's rect is inside the visible part of the lower panel and the popover edge is within 8 px of it, and that the popover does not cover the "Collapse" button. Re-shoot idle + recording at 1366x768 (Mirage, light, HC), 125 %, 1280x800, done (1366 + 1280), Ctrl K and remount, then Read every image: the popover is next to a visible More button in all of them.
2. N9 (low): re-copy the help image docs/help/music/images/instrument-bounce-realtime.png from the new 1280x800 recording shot (`npm run help:shot -- <shot> <help image>`). Done when: the help image is Read and shows the popover next to its visible More button, with the tab row uncovered.
3. N10 (low): when the status + Cancel row appears or disappears, the popover is re-measured (covered by the ResizeObserver in checkpoint 1) and stays inside the window and attached to its anchor. Done when: a harness step with the popover in its flip-above position starts a real-time bounce and asserts the box is still inside the window and next to the anchor; that shot is Read.
4. typecheck + the listed tests; full `npm test` and `npm run build` before the last commit; report planning/reports/FIX-UX-DAW-D16b-review3.md with a difference table (element | review finding | app | fixed/MISSING-with-reason), CODEX-LOG line, Status done.

A new review `planning/queue/3452b1d2-UIREVIEW-DAW-D16b-review3.md` (Opus, copy the structure of the 3452b1d UIREVIEW-DAW-D16b-review2 task: read every shot, verdict table + usability table, ONE fix task on high/medium) must follow this task: write it before setting Status done.

## Manager decisions (already made)
- Offline stays the default; Real-time is forced only for real-time-only or hardware inserts (DAW-D16b). Progress stays in Jobs; the pane shows status + elapsed time + Cancel only.
- Command ids `music.freezeTrack` / `music.bounceTrack` / `music.cancelBounce`; Cancel listed in Ctrl K, disabled unless a real-time bounce runs.
- N4 (HC disabled token unchanged), N5 (Esc cancels only while Cancel is focused) and N7 ("Edit" category) accepted, no change.
- `<details>` + shared `usePopoverPlace` stays (no outside-click close, so a running bounce's Cancel is not hidden by a click on the grid); z-index 30 under toasts (40). The chosen Mode is kept per track for the session.
- Reviewer (UIREVIEW-DAW-D16b-review2): a popover hanging from an anchor that has scrolled out of view is not acceptable. Fix it in the shared hook so all its users benefit. "Delete MIDI clip" danger styling is out of scope (noted only).
