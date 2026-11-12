## STATE (updated 2026-11-12 by claude-opus)
Last commit: a7f3aff0 FIX-UIREVIEW-DAW-E3b-instruments-midi: STATE + Output sha 15f8c8d4 (claude-opus)
Done: 1, 2, 3, 4 (report planning/reports/UIREVIEW-FIX-DAW-E3b-instruments-midi.md, verdict PASS 0 high/0 medium/5 low)
Next action: none (task done; low polish items listed in the report under "For queue-hold")
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-FIX-DAW-E3b-instruments-midi
Release: 1.6.11
Lane: A
Size: small
Depends: FIX-UIREVIEW-DAW-E3b-instruments-midi
Owns: planning/reports/UIREVIEW-FIX-DAW-E3b-instruments-midi.md, planning/reports/fidelity (review images only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline, planning/queue (review-loop cap: no further fix task)

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this fix; review it strictly and independently. Screen: Music Studio mixer strip -> "Plugins on <track>" dialog on an instrument track (instrument picker, DAW-E3b), after the fix round FIX-UIREVIEW-DAW-E3b-instruments-midi.
Targets (no board exists for this dialog, Flexible tier): planning/reports/UIREVIEW-DAW-E3b-instruments-midi.md (the findings M1-M4, L1-L4 to verify), planning/app/shots/daw-e3a2-slot-ready-1366x768.png (same dialog, effects), planning/designs/concept/MixerV2.png (tokens/typography).
Evidence: planning/app/shots/daw-e3b-fix-dialog-<theme>-1366x768.png for mirage, studio, hardware, light, gray, pink, hc (shot by `npm run harness:instrument`), and planning/reports/FIX-UIREVIEW-DAW-E3b-instruments-midi.md. If a needed shot is missing, re-run `npm run harness:instrument` (needs npm run build).

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): duplicate controls; look-alike controls with different behaviour; priority tier; unclear labels/tooltips; Ctrl K access (music.insertPlugin description); 1366x768 usability; keyboard/focus (initial focus now lands on the "Instrument" group toggle); honest UI (no "Playing" while silent, no raw codes); all 7 themes readable (rule 2026-11-09 15:03).

## Checkpoints
1. Read EVERY evidence shot yourself (all 7 themes) and the previous review. Done when: the report lists each shot read.
2. Write planning/reports/UIREVIEW-FIX-DAW-E3b-instruments-midi.md: verdict PASS or FAIL, a table element | expected | app | difference | severity, one row per previous finding (M1-M4, L1-L4) marked fixed / not fixed / untested, plus any new difference. Done when: the file exists with the verdict and table.
3. Review-loop cap (CURRENT-RULES 2026-11-10 04:20): this is the second review of this screen. Do NOT queue a fix task. Remaining high/medium differences go to the report under "For queue-hold (visual polish v5)" with the exact change wanted; the manager moves them.
4. Commit the report (git add -f), CODEX-LOG line, Status: done.

## Known untested (from the fix round, not a finding of the fix)
- Crash notice + Re-enable state of an INSTRUMENT slot: the sandboxed/trusted host does not start in-app (launch-failed, queue/3530ca-DAW-E3d-sandboxed-slot-staging.md not done yet). Mark untested, not FAIL.
- Raw reason code in a tooltip/diagnostics: the reason does not reach the renderer and src/main was Must-not-touch for the fix; the user text now has plain words only.

## Manager decisions
- "Level" stays for instruments (no dry signal); the slider is dimmed (not hidden) while the slot does not process.
- Select label "Instrument" stays; the effect select is "Add effect"; groups "Instrument" / "Effects" use the shared Section component (only on instrument tracks; audio tracks and the master keep the E3a2 layout).
- No new Ctrl K command for the instrument picker; description text only.
