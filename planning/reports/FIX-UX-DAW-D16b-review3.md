# FIX-UX-DAW-D16b-review3: piano-roll More popover stays attached to its More button
Agent: claude-opus
Result: done

Journey status: Music Studio Freeze/Bounce (offline + real-time) works, no regression. The More popover now always hangs from a visible More button (all 17 harness shots), and all controls are reachable at 1366x768 / 125 % / 1280x800.

## What and why
Review UIREVIEW-DAW-D16b-review2 found one medium (N8) and two lows (N9, N10). The popover stayed where it opened while its More button scrolled out of the lower panel (grid focus scrolls the panel). It then covered the panel's Collapse button and tab row, and the toggle that closes it was hidden. Fixed in the shared hook, so all its users benefit.

Touched modules: renderer shared hook `src/renderer/src/components/usePopoverPlace.ts`, placement math `src/shared/popover.ts` (`clipRect`, `anchorInView`), `src/renderer/src/components/music/PianoRoll.tsx`, harness `planning/app/checks/rt-bounce.mjs`, test `test/popover.test.ts`, help image, docs/MAP.md (regenerated).

- `usePopoverPlace(open, align = 'left')`:
  - Re-places on any scroll (window, capture phase), on window resize, when the popover's size changes (ResizeObserver) or its content changes (MutationObserver: childList/subtree), and on focus moves (`focusin`). Updates are batched to one rAF.
  - When the anchor is outside the visible part of its scroll area (the window cut by every clipping ancestor) on open, after a content change or after a focus move (`focus()` scrolls containers), it is scrolled back into view with `scrollIntoView({block:'nearest', inline:'nearest'})`.
  - On a plain user scroll it does not fight the user. It pins the anchor box to the visible edge of its scroll area, so the popover never hangs over controls outside that area.
  - A fixed-position anchor (the context-menu point in Controls.tsx) uses the window as its area.
  - It now restores React's inline `max-height` after measuring (before, a re-place left it cleared) and only sets state when the placement changes.
  - New optional `align` (default `'left'` keeps Controls.tsx / Popup.tsx unchanged).
- PianoRoll: the More popover is right-aligned to the More button, which ends the toolbar. This keeps the lower panel's Collapse button (just right of More) readable when the popover flips above. Note pointer-down focus uses `focus({preventScroll:true})` (N8 c).
- Bounce controls and popover content are unchanged.

## Difference table (review findings)
| Element | Review finding | App now | Status |
|---|---|---|---|
| N8 More popover vs anchor | Popover stays put when More scrolls out of view; covers Collapse (1366) / tab row (1280); toggle hidden; done-1366 flips above a hidden anchor | All 17 shots: More button inside the visible lower panel, popover edge 0 px from it, horizontal overlap with it, inside the window, Collapse not covered (harness asserts each) | fixed |
| N8 flip-above at 1280x800 / 1366x768 while recording | (new judgement) | Visible lower panel is about 120-143 px (clipped by the page layout, pre-existing). The 185 px recording popover can't fit below, so it flips above, attached to the visible More button. It covers the tab labels above it (1366: Clip, Song; 1280: all five), which can't be avoided for a 560 px popover over a full-width tab row. Collapse stays readable and clickable: 7 px of its left edge is overlapped at 1366, 0 px elsewhere | fixed with deviation (see Deviations) |
| N9 help image | Showed the detached N8 state | docs/help/music/images/instrument-bounce-realtime.png = rt-bounce-help-recording-1920x1080.png: recording state, popover hangs below its visible More button, no tab covered (harness-asserted, image Read) | fixed (from a 1920x1080 shot, see Deviations) |
| N10 re-measure on status row | Placement only on open/resize | ResizeObserver + MutationObserver re-place. Harness: popover grown by "Scale and chords…" so it flips above (idle, 568 px), then a real-time bounce starts (601 px): still above, attached (gap 0), inside the window; shot rt-bounce-flip-recording-1280x800.png Read | fixed |

## Tests (real output)
- `npm run typecheck`: clean (run after the last code change).
- `node --import ./test/ts-hooks.mjs --test test/popover.test.ts test/instrumentFreezeUi.test.ts test/realtimeBounce.test.ts test/uiReachability.test.ts`: tests 29, pass 29, fail 0 (2 new: clipRect, anchorInView).
- `npm run build`: ok.
- Harness `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/rt-bounce.mjs`: **72/72 passed** (final run). Earlier runs during development: 67/68 (N10 shrink step could not shrink a panel already at minimum height; replaced), 63/68 (Collapse covered when flipped above, left-aligned; fixed with right alignment), 67/68 (Ctrl K overlay broke a hit test; switched to geometry), 71/72 (taller-panel help shot didn't help, see Deviations).
- Full suite: the first `npm test` exited 1. Its output was truncated in the tool view, so the failing test couldn't be identified. Two later full runs of the same command with a spec report to a file (planning/hold-tmp/npmtest-review3.txt, npmtest-review3b.txt): **tests 3034, pass 3033, fail 0, skipped 1** both times. So it's probably a flaky test, not identified; nothing in this change touches main/IPC/encryption.
- `npm run docs:map:check`: stale → `npm run docs:map` → "docs/MAP.md is current".

## In-app checks and shots (all Read)
planning/app/shots/: rt-bounce-idle-{mirage,light,hc}-1366x768.png, rt-bounce-recording-{mirage,light,hc}-1366x768.png, rt-bounce-remount-recording-1366x768.png, rt-bounce-ctrlk-cancel-1366x768.png, rt-bounce-done-1366x768.png, rt-bounce-recording-1280x800.png, rt-bounce-done-1280x800.png, rt-bounce-flip-recording-1280x800.png, rt-bounce-recording-mirage-1366x768-125.png, rt-bounce-idle-mirage-1366x768-125.png, rt-bounce-help-recording-1920x1080.png; docs/help/music/images/instrument-bounce-realtime.png. In every one the popover sits next to a visible More button.

## Deviations / Codex decisions
- Collapse check tolerance: the harness requires that the popover not cover Collapse's centre and overlap at most an 8 px edge strip (geometry, because the Ctrl K overlay is on top in that shot). At 1366 while flipped above, 7 px of Collapse's left edge is under the popover's right edge (More ends at x 845, Collapse starts at x 838). The label stays readable and clickable. A zero overlap would need a More-specific offset or toolbar change, which is out of scope.
- Tab row when flipped above: covered while the popover is open, attached to its visible toggle. This is the normal dropdown behaviour and can't be avoided at these window sizes without internal scrolling, which N1 forbade.
- Help image from 1920x1080, not 1280x800 as the task said: at 1280x800 the recording popover always flips above over the tab row (the lower panel can't grow visibly: `.lower-body` is 280 px but only about 143 px is visible, clipped by the page layout, pre-existing). The 1920x1080 shot meets the done-when ("popover next to its visible More button, tab row uncovered").
- User scroll vs reveal: scroll-back only on open, content change or focus move (a programmatic or focus scroll); a plain wheel scroll pins instead of snapping back.

## Observations (not in scope)
- Pre-existing: the lower panel's visible height at 1280x800 / 1366x768 is clipped by the page layout (about 120-143 px visible of its 280 px), so part of the piano roll can only be reached by scrolling.
- Light / HC idle shots show the Bounce button's tooltip over the Sampler row: after Cancel, focus returns to Bounce and the focus tooltip shows (harness state, as before).

## Follow-ups
- Review planning/queue/3452b1d2-UIREVIEW-DAW-D16b-review3.md (queued).
