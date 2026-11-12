## STATE (updated 2026-11-12 by claude-opus)
Last commit: a2898f55 DAW-E3b cp5 (review commit follows)
Done: 1, 2, 3 (FAIL: 0 high, 4 medium, 4 low; fix task 3530c1a queued)
Next action: none; task done.
Failing: none
Files in progress (uncommitted): none of mine (pre-existing dirty planning files left untouched)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-E3b-instruments-midi
Release: 1.6.11
Lane: A
Size: small
Depends: DAW-E3b-instruments-midi
Owns: planning/reports/UIREVIEW-DAW-E3b-instruments-midi.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Music Studio mixer strip -> "Plugins on <track>" dialog on an INSTRUMENT track (DAW-E3b): Instrument picker, instrument slot (Instrument tag, Level slider, Remove, bypass button, not-running / could-not-start notes, crash notice + Re-enable).
Targets: the existing Plugins dialog as reviewed in UIREVIEW-DAW-E3a2 (same component, PluginSlotsDialog) and planning/designs/concept/MixerV2.png for tokens/typography; there is no dedicated board for the instrument picker.
Evidence: planning/app/shots/daw-e3b-instrument-ready-1366x768.png, daw-e3b-instrument-crash-1366x768.png and planning/reports/DAW-E3b-instruments-midi.md. Note: in-app the sandboxed host does not start yet (follow-up 3530ca), so the shot shows the "could not start (launch-failed). The track is silent." state; review that state as shown. If a needed shot is missing, take it with `npm run harness:instrument` (needs npm run build + build:native).

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): duplicate controls; look-alike buttons with different behaviour (Instrument select vs Insert plugin select); priority tier; unclear labels ("Playing: X (choose to replace)", "Level" vs "Dry/wet", technical reason text like "launch-failed"); Ctrl K / menu access; 1366x768 usability; keyboard/focus; all themes (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast).
## Checkpoints
1. Read EVERY evidence image yourself. Check the standing owner rules in planning/CURRENT-RULES.md that apply (honest UI: no control that does nothing; tokens/typography; help text stays out of the way).
2. Write planning/reports/UIREVIEW-DAW-E3b-instruments-midi.md: verdict PASS or FAIL, a difference table (element | expected | app | difference | severity) and the UX table.
3. If any high or medium finding: write ONE fix task `planning/queue/3530c1a-FIX-UIREVIEW-DAW-E3b-instruments-midi.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns: src/renderer/src/components/music/PluginSlotsDialog.tsx, src/shared/plugins/slotPlan.ts (texts only), docs/help/music/plugins.md, Depends: UIREVIEW-DAW-E3b-instruments-midi) listing every finding with the done-when (re-shoot + Read the images), and a line that a new review `3530c1b-UIREVIEW-...` must follow it (review-loop cap: at most one fix round). Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).
