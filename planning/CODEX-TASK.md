## STATE (updated 2026-11-12T13:45 by claude-opus)
Last commit: 429d6f5f DAW-E6b cp5 (review commit follows)
Done: cp1, cp2, cp3 (verdict FAIL, fix task 35661a queued)
Next action: none (task done; FIX-DAW-E6b-review queued)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-E6b
Release: 1.6.11
Lane: A
Size: small
Depends: DAW-E6b
Owns: planning/reports/UIREVIEW-DAW-E6b.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Tools > Pluginsâ€¦ dialog additions from DAW-E6b (plugin hosting modes): the "Run plugins" row (SegmentedControl with visible caption: Each alone / Per track / Shared, default Each alone) + "i" tip; the list note "Â· Runs alone after a crash / (your choice) / (was quarantined)" in the Status column; the selected plugin's "Hosting" line (Run alone switch, "Runs alone after N crash(es)" + Forget). Also the "Plugins on <track>" slot dialog after a crash in Shared mode (slot 1 "Bypassed after a crash", slot 2 kept running).
Target: no concept board exists for these controls. Review against docs/spec/ux-guidelines.md, the existing Plugins dialog (DAW-E2 review shots planning/app/shots/uireview-daw-e2-*.png) and the sibling Performance dialog.
Evidence: planning/app/shots/daw-e6b-hosting-<theme>-1366x768.png (mirage, studio, hardware, light, gray, pink, hc), daw-e6b-shared-ready-1366x768.png, daw-e6b-crash-isolated-1366x768.png; help images docs/help/music/images/plugins-hosting*.png; check script planning/app/checks/daw-e6b-hosting.mjs (`npm run harness:hosting`, 16/16 at build time; axe was not loaded in that run: "no axe"). If a needed shot is missing (125/150 % scale, 1440x900, keyboard focus on the mode row), extend a COPY of the check under planning/app/checks/uireview-daw-e6b.mjs and run it.

UX check (planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): priority tier (Advanced: Tools > Plugins only; the mode is a rare setting, "i" holds the explanation, no paragraphs in the dialog); labels understandable ("Run plugins", "Each alone", "Per track", "Shared", "Run alone", "Forget"); the "Hosting" dt aligns with its row; the mode row and switch reachable by keyboard; every theme readable (all-themes gate); zero serious/critical axe findings; plugin names never leave the editor window.

## Checkpoints
1. Read EVERY app shot yourself (all 7 themes + the two slot-dialog shots) and the DAW-E2 review shots. Check the standing owner rules in planning/CURRENT-RULES.md that apply.
2. Write planning/reports/UIREVIEW-DAW-E6b.md: verdict PASS or FAIL, then a table: element | reference | app | difference | severity. List MISSING items with their stated reason separately.
3. If any high or medium difference: write ONE fix task `planning/queue/35661a-FIX-DAW-E6b-review.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns: src/renderer (PluginBrowser hosting controls), test/, docs/help, planning/app/checks/daw-e6b-hosting.mjs; Depends: UIREVIEW-DAW-E6b) listing every difference with the done-when (re-shoot + Read both images + compare); review-loop cap: no second review round (lows go to queue-hold). Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions (from DAW-E6b)
- No board exists; the controls reuse SegmentedControl (showLabel), Switch, Button, Badge, InfoTip from the shared library; CSS only adds two flex rows with spacing tokens.
- Default mode Individual ("Each alone"): containment first (senior-engineer review + cp4 numbers in planning/reports/DAW-E6b.md).
- A mode change applies at once to the open song: running slots are moved with their LIVE settings; a slot whose settings cannot be read stays where it is (data first).
