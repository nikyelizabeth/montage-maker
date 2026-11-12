# UIREVIEW-DAW-D16b-review3: re-review of the piano roll › More popover (real-time bounce controls)

Agent: claude-opus (independent reviewer; did not build FIX-UX-DAW-D16b-review3)
Date: 2026-11-09
Result: done
Verdict: **PASS** (0 high, 0 medium, 5 low). N8 is fixed: in every shot the popover hangs from a visible More button (gap 0, horizontal overlap with the button), stays inside the window, and no longer floats over Collapse or the tab row from a hidden anchor. N9 is fixed: the help image is a clean recording state with no tab covered. N10 is fixed: the flip-above shot re-measures after the status row is added. The remaining items are low, pre-existing or accepted decisions. No fix task is queued. The manager writes the SIGNOFF line.

## Images read (checkpoint 1)
| Image | State | Anchor (More) visible, popover attached? | Notes |
|---|---|---|---|
| planning/app/shots/rt-bounce-idle-mirage-1366x768.png | Mirage idle | yes, hangs below, right edge = More right edge (x≈845) | Collapse fully clear |
| planning/app/shots/rt-bounce-idle-light-1366x768.png | Light idle, focus on Bounce + tooltip | yes, below | tooltip covers the Sampler row and part of Transform/Scale (focus-return state, pre-existing) |
| planning/app/shots/rt-bounce-idle-hc-1366x768.png | HC idle | yes, below | same tooltip as light |
| planning/app/shots/rt-bounce-recording-mirage-1366x768.png | Mirage recording, Cancel focused + tooltip | yes, flipped above | covers the tab labels Clip/Song and part of the MIDI clip; Collapse readable (popover right edge touches its left border) |
| planning/app/shots/rt-bounce-recording-light-1366x768.png | Light recording | yes, above | as mirage |
| planning/app/shots/rt-bounce-recording-hc-1366x768.png | HC recording | yes, above | as mirage; disabled text readable (N4 accepted) |
| planning/app/shots/rt-bounce-recording-mirage-1366x768-125.png | 125 % recording | yes, above | Collapse fully clear |
| planning/app/shots/rt-bounce-idle-mirage-1366x768-125.png | 125 % idle | yes, below | popover bottom reaches the status bars (inside the window) |
| planning/app/shots/rt-bounce-remount-recording-1366x768.png | after Mix → Arrange during a bounce | yes, above | status "Recording in real time… 0:01" + Cancel kept |
| planning/app/shots/rt-bounce-ctrlk-cancel-1366x768.png | Ctrl K "Cancel real-time bounce" | yes, above (dimmed behind the palette) | command listed under COMMAND, category Edit |
| planning/app/shots/rt-bounce-done-1366x768.png | 1366 done | yes, below | Freeze/Bounce enabled again |
| planning/app/shots/rt-bounce-recording-1280x800.png | 1280 recording | yes, More wraps to its own toolbar line at x≈20-70; popover above, clamped to the window's left edge | covers the whole tab row; the first toolbar line is scrolled out of view (L3) |
| planning/app/shots/rt-bounce-done-1280x800.png | 1280 done | yes, below | popover bottom covers the "Audio: ready" status line (inside the window) |
| planning/app/shots/rt-bounce-flip-recording-1280x800.png | 1280, Scale and chords open, then a bounce starts | yes, above, max height with own scrollbar | 601 px popover covers the menu row and studio bar (L4) |
| planning/app/shots/rt-bounce-help-recording-1920x1080.png | 1920 recording | yes, below, right-aligned to More | no tab covered |
| docs/help/music/images/instrument-bounce-realtime.png | help image | same image as the 1920 shot | clean, representative |

Also read (read only): src/renderer/src/components/usePopoverPlace.ts (95 lines).

## Targets from UIREVIEW-DAW-D16b-review2
| # | Finding | Now (evidence) | Status |
|---|---|---|---|
| N8 | Popover stays put when More scrolls out of view; covers Collapse / tab row; toggle hidden | All 16 shots: More visible, popover edge touches it, inside the window. Hook re-places on scroll (capture), resize, ResizeObserver, MutationObserver, focusin; reveals the anchor with `scrollIntoView({block:'nearest'})` on open/content/focus; pins to the scroll area's visible edge on a plain user scroll | **fixed** |
| N9 | Help image shows the detached state | docs/help image = 1920x1080 recording shot, popover below its visible More, no tab covered | **fixed** |
| N10 | No re-measure when the status row appears | flip-recording-1280: grew from the Scale-and-chords state into the recording state and stayed attached above, max height + own scroll inside the window | **fixed** |

## Visual / consistency table
| # | Element | Expected | App | Difference | Severity |
|---|---|---|---|---|---|
| L1 | Collapse vs flipped popover at 1366 | Collapse not covered | popover's right edge (x 845) overlaps about 7 px of Collapse's left border; label and click target clear | edge strip only | low (accepted, see decisions) |
| L2 | Tab row when flipped above (1366 / 1280 recording) | tabs reachable | popover covers Clip/Song (1366) or all five tabs (1280) while open, attached to its visible toggle | normal dropdown behaviour; tabs come back when it closes | low (accepted) |
| L3 | Piano-roll toolbar at 1280x800 | PIANO ROLL title, New MIDI clip, Clip, Add note, Delete notes, Zoom, More visible | only "More ▾" (wrapped line 2) is visible under the tab row; line 1 is scrolled out of the clipped lower panel | pre-existing lower-panel height clipping (about 143 px visible), not caused by this fix, but it makes the 1280 lower panel weak | low (pre-existing, follow-up suggested) |
| L4 | Tall popover (Scale and chords open) at 1280x800 | stays in the window | 601 px, covers the menu row, project name / "Unsaved" and the left of the transport; own scrollbar | inside the window (taskbar-safe ok); large inline sub-panel inside a toolbar popover is clutter, pre-existing content | low |
| L5 | Bounce tooltip after Cancel (light/HC idle) | tooltip does not hide controls | focus returns to "Bounce to audio" and its focus tooltip covers the Sampler row and half of Transform/Scale | harness state; disappears on pointer/focus move | low (pre-existing, noted in builder report) |

## Usability table
| # | Area | Finding | Evidence | Severity | Recommendation |
|---|---|---|---|---|---|
| U-dup | Duplicate controls | none: Freeze / Bounce / Cancel are single registry commands; Cancel only while running | ctrlk shot | — | — |
| U-look | Look-alike buttons | "Delete MIDI clip" still uses the same secondary button as Transform/Scale (destructive not distinct) | all shots | low (pre-existing, outside this change) | shared danger variant in a later More-popover pass |
| U-tier | Priority tier | Freeze/Bounce Advanced (More) + Ctrl K; status/Cancel contextual | — | — | — |
| U-label | Labels/tooltips | "Recording in real time… 0:01", Cancel tooltip "Stop the real-time bounce; nothing is saved (Esc)", Bounce tooltip "Render this track to a new audio track; the instrument stays": clear | recording/idle shots | — | — |
| U-cmd | Registry / Ctrl K | "Cancel real-time bounce" found in Ctrl K | ctrlk shot | — | — |
| U-next | Next step obvious | status + focused Cancel + Jobs count "1" in the bar | recording shots | — | — |
| U-space | Clutter vs space | idle/recording popover compact; L4 sub-panel is the exception | — | low (L4) | — |
| U-1366 | 1366x768 | every bounce control reachable without scrolling; popover attached in all states | 1366 shots, 125 % | — | — |
| U-kbd | Keyboard/focus | focus to Cancel on start, back to Bounce after; remount does not steal focus | shots | — | — |
| U-focus | Reveal on any focus move (code) | `focusin` anywhere in the document (capture) schedules a reveal, so while the popover is open, focusing something elsewhere (e.g. a track control) after the user scrolled the lower panel scrolls More back into view. Also applies to the other hook users (Controls.tsx, Popup.tsx) | usePopoverPlace.ts:76-80 | low (inferred from code, not seen in shots) | restrict the reveal to focus moves inside the popover or the anchor (`ref.current.contains(e.target)`), or to focus moves that actually scrolled the anchor's area |

## Builder decisions judged
- **Flip above, covering part of the tab row (1280/1366 recording):** accepted. The popover stays attached to its visible toggle, which is normal dropdown behaviour. Internal scrolling to avoid it was ruled out by N1. The root cause is the clipped lower panel (L3), which is pre-existing.
- **Collapse overlap tolerance (≤ 8 px edge strip):** accepted. Only the border is touched at 1366, the label and click target are clear, and 125 % / 1280 show 0 px.
- **Help image from a 1920x1080 shot:** accepted. It shows the intended state cleanly and the help text is size-independent. 1920x1080 is a common size.
- **Reveal on open/content/focus change vs pin on a plain user scroll:** accepted as the right split. A user-driven scroll is not fought, and the popover never hangs outside the anchor's scroll area. The one caveat is U-focus: "focus change" is document-wide, broader than needed (low).

## Owner rules checked
- Menu row File Edit View Media AI Tools Window Help in every shot: ok. (In flip-recording-1280 the open popover covers it, which is transient.)
- "Music Video" naming (Video | Music | Music Video): ok.
- Estimate chip "Est. mix: 1–2 s" before the page buttons, "AI" brand button: ok.
- Taskbar-safe: popover inside the window in every shot, including the 601 px case: ok.
- Honest UI: status shows real elapsed time, Cancel says nothing is saved: ok.
- Tokens/typography: shared Button/Select, disabled opacity token: ok.
- Out of scope, repeated for the manager: the studio bar shows both the left studio pill and the "Arrange / Mix / Edit" segmented control on the right. Check this against the "ONE page selector, always on the LEFT" rule (owner 2026-11-08 23:09).

## MISSING items with stated reason
- N4 HC disabled token: unchanged (disabled controls are WCAG-exempt, the HC theme has no own disabled rule). Accepted.
- N5 (Esc only on focused Cancel), N7 ("Edit" category): manager decisions, no change.

## Codex decisions (reviewer)
- PASS because no high or medium difference remains. The task's target finding (N8) is fixed in every state and size shot, and N9/N10 are fixed.
- L3 (lower panel clipped at 1280x800/1366x768) is pre-existing page layout, not part of this popover change, so it is not a fix item here. It is worth a separate layout task: at 1280x800 the piano-roll toolbar's first line is hidden.
- U-focus is a code-level risk with no visible effect in the shots, so it is low and goes to the manager as a suggestion, not a fix task.

## Follow-ups (suggestions for the manager, none queued)
- Lower-panel visible height at 1280x800 / 1366x768 (L3), separate layout task.
- Narrow usePopoverPlace's focus reveal to focus inside the popover/anchor (U-focus).
- Danger style for "Delete MIDI clip" (U-look) in a later More-popover pass.
