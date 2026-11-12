## STATE (updated 2026-11-12 by claude-opus)
Last commit: (this commit) UIREVIEW-FIX-mixer-fader-alignment-overflow-c verdict FAIL
Done: cp1, cp2, cp3 (fix queued as planning/queue/3554n1b1a-FIX-mixer-fader-alignment-overflow-review.md)
Next action: none — task done.
Failing: none
Files in progress (uncommitted): none (pre-existing dirty planning/* and package-lock.json left uncommitted)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-FIX-mixer-fader-alignment-overflow-c
Release: next private build
Lane: A
Size: small
Depends: FIX-mixer-fader-alignment-overflow-c
Owns: planning/reports/UIREVIEW-FIX-mixer-fader-alignment-overflow-c.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this; review it strictly and independently. Screens: Music page Mix view mixer, Music Video "Full mixerâ€¦" panel (song strips = shared music/Mixer), the Music Video bottom mixer drawer (shared music Fader), and the popped-out Mixer window.
Targets: planning/designs/concept/MixerV2.png (strips) and the Music page Mix view as the reference for the Music Video song strips (they must look and behave the same).
Evidence: planning/reports/FIX-mixer-fader-alignment-overflow-c.md and its shots in planning/app/shots/mixc-*.png (side-by-sides mixc-sbs-*.png, mute, pop-out). If a needed shot is missing, re-run `node planning/app/checks/mixer-fader-alignment-c.mjs` after `npm run build`.

UX check (planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): duplicate controls, look-alike buttons with different behaviour, priority tier, labels/tooltips, small-window (1366x768, 150 %) usability, keyboard/focus on the drawer faders (arrow keys, double-click reset), all themes (Mirage, Light, High contrast at least).

## Checkpoints
1. Read MixerV2.png and EVERY listed app shot yourself. Check the standing owner rules in planning/CURRENT-RULES.md that apply (menu row, "Music Video" naming, red M mute, honest UI).
2. Write planning/reports/UIREVIEW-FIX-mixer-fader-alignment-overflow-c.md: verdict PASS or FAIL, a table element | reference | app | difference | severity, and the UX table.
3. If any high or medium difference: write ONE fix task `planning/queue/3554n1b1a-FIX-mixer-fader-alignment-overflow-review.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns copied from FIX-mixer-fader-alignment-overflow-c, Depends: UIREVIEW-FIX-mixer-fader-alignment-overflow-c) listing each difference with a done-when (re-shoot + Read both images + compare). Review-loop cap (manager 2026-11-10 04:20): no second review round; further polish goes to queue-hold.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions (already made by the builder)
- Drawer strips keep the compact 56 px row and use the shared `Fader` control, not full music/Mixer strips (a full strip is ~400 px tall); "Full mixerâ€¦" opens the full strips.
- The pop-out Mixer shows the song strips whenever the project has a readable song with tracks (the pop-out does not know the editor's studio; no new IPC/state field was added).
- Pop-out default size (520x320, src/shared/workspace.ts PANEL_SIZE) left unchanged: outside the builder's Owns; listed as a follow-up proposal.
