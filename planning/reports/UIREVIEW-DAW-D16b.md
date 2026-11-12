# UIREVIEW-DAW-D16b — real-time bounce controls (piano roll › More)

Agent: claude-opus (independent reviewer; did not build DAW-D16b)
Date: 2026-11-09
Result: done
Verdict: **FAIL** (0 high, 5 medium, 5 low) → fix task `planning/queue/3452b1a-FIX-UX-DAW-D16b-review.md`, re-review `3452b1b-UIREVIEW-...` must follow it.

## Images read (checkpoint 1)
| Image | State shown | Read |
|---|---|---|
| planning/app/shots/rt-bounce-recording-1280x800.png | Mirage dark, 1280x800, real-time bounce running: Bounce mode list disabled on "Real-time (…)", Freeze/Bounce disabled, "Recording in real time…" + Cancel | yes |
| planning/app/shots/rt-bounce-done-1280x800.png | same, after the bounce finished: list enabled on Real-time, Freeze/Bounce enabled, status + Cancel gone | yes |
| docs/help/music/images/instrument-bounce-realtime.png | help image, same busy state as the recording shot (different temp folder) | yes |
| planning/reports/DAW-D16b.md | builder report | yes |

Also read: planning/CURRENT-RULES.md (standing owner rules), `src/renderer/src/components/music/InstrumentFreeze.tsx` (lines 1-85, for focus order and component use; read only).

Not shot / untested (evidence gaps, carried into the fix task): light theme, high-contrast theme, 1366x768, 125/150 % scale, the forced-real-time hint state (cannot be triggered today: no plugin host or hardware insert sets `realtimeOnly`/`hardware`), keyboard walk. `planning/app/checks/rt-bounce.mjs` is hard-coded to 1280x800 Mirage and is outside this task's Owns, so no re-shoot was made here (Codex decision: record as untested rather than edit the check script in a review task).

No mockup board exists for these controls; judged against docs/spec/ux-guidelines.md, the surrounding piano-roll More section, the shared components and the owner rules (help text out of the way, one command = one registry implementation, priority tiers).

## Visual / consistency table
| # | Element | Expected | App | Difference | Severity |
|---|---|---|---|---|---|
| V1 | Bounce mode option label | Short option label ("Offline" / "Real-time"); explanation in tooltip / "?" / help (owner rule "Help text stays out of the way") | "Real-time (for plugins/hardware that cannot render offline)" fills ~400 px of the More section, the widest control in the pane | Explanation sentence built into a control label; dominates the row | medium |
| V2 | Tier / prominence of Bounce mode | Rare option (only needed for real-time-only/hardware inserts, none of which can exist yet) → Advanced/Rare tier: compact control next to the actions or a menu, not a full-width row above them | Full-width labelled Select on its own row above Freeze track / Bounce to audio, always visible | A rarely used option is more prominent than the actions it modifies | medium |
| V3 | Stray path overlay | Nothing over the piano-roll grid | A box with "…\Local\Temp\mm-rtb-ui-…\rtb.montage." overlaps the grid at y≈672 and is clipped at the editor edge, in all three images incl. the help image | Unexplained overflowing element (likely a hover/title card from the harness mouse position or a long path label); also leaks a temp path into a help screenshot | medium |
| V4 | Freeze / Bounce buttons | Shared `Button` (design-system rule) like Cancel and Unfreeze in the same component | Raw `<button>` (InstrumentFreeze.tsx:80-81) next to shared `Button` Cancel (line 83) | Mixed one-off and shared controls in one row (looks identical today; pre-existing) | low |
| V5 | Status text spacing | Same gap as between buttons, text baseline aligned with buttons | "Recording in real time…" is smaller muted text crammed between "Bounce to audio" and Cancel with almost no gap | Tight / visually weak status | low |
| V6 | Disabled list while busy | Shows the mode in use, disabled | Shows "Real-time (…)" disabled | matches | — |
| V7 | Done state | Busy UI removed, controls re-enabled | Matches | — | — |
| V8 | Themes/scales/1366 | light, HC, 1366x768 shots | not shot | untested | low (evidence gap) |

## Usability table
| # | Area | Finding | Evidence | Severity | Recommendation |
|---|---|---|---|---|---|
| U1 | Registry / Ctrl K | Freeze track, Bounce to audio and the new Cancel real-time bounce are not registry commands: no Ctrl K, no menu entry, no shortcut; Cancel is reachable only by finding the button in the More section of the piano roll | InstrumentFreeze.tsx:80-83 (direct onClick handlers); builder report "Not done" | medium | Register `music.track.freeze`, `music.track.bounce`, `music.track.bounceCancel` in src/shared/commands.ts (+ organisation table / inventory) and have the buttons dispatch them; Cancel enabled only while a real-time bounce runs |
| U2 | Keyboard / focus | Clicking "Bounce to audio" with the keyboard disables that button; focus falls to the document, and the new Cancel is the last element of the row; Esc does not cancel | InstrumentFreeze.tsx:74-83 (button `disabled={busy}`, Cancel rendered only when busy, no focus handling) — inferred from code, not harness-verified | medium | Move focus to Cancel when a real-time bounce starts; return focus to the Bounce/Freeze button when it ends; verify with a harness keyboard walk |
| U3 | Progress feedback | Real-time bounce of a long track takes its real length, but the pane shows only "Recording in real time…" without time/percent; progress lives in Jobs (manager decision) | recording shot | low | Keep Jobs as the owner of progress; optionally add elapsed / total (e.g. "0:04 / 0:30") to the status text |
| U4 | Honest UI | Real-time mode works (harness 7/7, native parity), so not a fake control; but no processor can need it yet, which makes V2 more visible | builder report | low | Covered by V2 (compact, lower tier) — do not hide or remove it |
| U5 | 1366x768 fit | Not verified; at 1280x800 the row fits but the long label (V1) is the widest element in the pane | recording shot | low | Re-shoot at 1366x768 and 125 % after V1/V2 |

## Codex decisions (reviewer)
- Verdict FAIL because of medium findings V1, V2, V3, U1, U2; none is high (feature works, no data risk, no hidden data).
- Pre-existing items (Freeze/Bounce not registry commands, raw `<button>`) are included because the new Cancel extends the same pattern and the fix is in the same component.
- The forced-hint state cannot be shot until a real-time-only insert exists; the fix task asks for a unit/DOM test of the hint text instead of a fake insert in the product.

## Follow-ups
- `planning/queue/3452b1a-FIX-UX-DAW-D16b-review.md` (Opus), then a new review `3452b1b-UIREVIEW-DAW-D16b-fix` must follow it.
- Manager writes the SIGNOFF line after the re-review passes.
