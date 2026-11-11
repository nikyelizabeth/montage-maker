## STATE (updated 2026-11-10 by claude-opus)
Last commit: (this task's commit) UIREVIEW-FIX-seamless-handoff-review
Done: 1, 2, 3 (verdict FAIL, 3 medium -> queue-hold/3495a21c-POLISH-seamless-handoff.md)
Next action: none; manager writes SIGNOFF / re-queues the polish note when wanted.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-FIX-seamless-handoff-review
Release: next private build (owner bug report 2026-11-10 19:20, dev-5)
Lane: A
Size: small
Depends: FIX-seamless-handoff-review
Owns: planning/reports/UIREVIEW-FIX-seamless-handoff-review.md, planning/reports/fidelity (review images only), planning/queue-hold (one visual-polish file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this; review it strictly and independently. Screen: profile picker -> "Openingâ€¦" hand-over page -> keypad (lock screen) swap, plus the way back and the error notice.
Target: planning/designs/concept/Login.png (read with the owner decisions in planning/CURRENT-RULES.md: keypad hidden until a profile is clicked, PIN keypad stays, no Private Browsing before unlock, hidden profiles never shown).
Evidence (planning/app/shots/): seamless-handoff-after-{0-picker,0b-handover,1-keypad,2-back-picker,3-error-notice}.png (1100x700, Mirage), seamless-handoff-after-1440x900-*.png, seamless-handoff-after-light-*.png, seamless-handoff-after-hc-*.png, and the harness output in planning/reports/FIX-seamless-handoff-review.md. If a shot is missing, re-run `node planning/app/checks/fix-seamless-handoff.mjs <label> [--size=WxH] [--look=light|hc] [--paths]` after `npm run build`.

UX check (owner philosophy 2026-11-08): beyond the board, judge whether the swap reads as ONE screen (only the keypad fades in), the "Openingâ€¦" state, the way back, the error path, keyboard/focus, small windows.

## Checkpoints
1. Read the board PNG and EVERY app shot yourself (Read the images; do not rely on the builder's report).
2. Write planning/reports/UIREVIEW-FIX-seamless-handoff-review.md: verdict PASS or FAIL, then a table: element | board | app | difference | severity. List MISSING items with their stated reason separately.
3. Review-loop cap (manager 2026-11-10 04:20): this is the second review of this screen. Do NOT queue another fix task. Any remaining high/medium differences go to ONE file in planning/queue-hold/ (visual polish v5), named 3495a21c-POLISH-seamless-handoff.md, with the list and done-when tests. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions (already made, do not re-open)
- Separate processes stay; the picker hides only after the profile says "shown"; window mechanics already pass (0 gap samples, Â±0 px).
- Codex decision (builder, FIX-seamless-handoff-review): before unlock both the picker and the keypad use the neutral pre-unlock appearance (Mirage skin, Mirage accent); a profile's own theme is never shown before unlock (security rule, main/appearanceState.ts). Windows light mode changes neither; Windows high contrast (forced colours) applies to both. "Light" and "High contrast" evidence = those OS modes emulated on every page.
- Codex decision: the picker's pages use the renderer's own built stylesheet (fonts inlined as data:) and the lock screen's class names (one CSS source); the keypad body reserves the PIN keypad's height (styles.css .login-pad-body), so password profiles have empty space below their form on the keypad screen.
