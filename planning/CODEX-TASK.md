## STATE (updated 2026-11-21T00:00 by claude-opus)
Last commit: e83a77160 FIX-UI-builtin-fx-editors-dynamics-time-review cp4+cp5 (this task's review commit follows)
Done: cp1 (31 shots + MixerV2 read; M1-M5, L1, L2 fixed), cp2 (report PASS fix round), cp3 (polish backlog queue-hold/3589i1c)
Next action: none (task done; manager writes SIGNOFF)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-UI-builtin-fx-editors-dynamics-time-fix
Release: 1.6.11
Lane: A
Size: small
Depends: FIX-UI-builtin-fx-editors-dynamics-time-review
Owns: planning/reports/UIREVIEW-UI-builtin-fx-editors-dynamics-time-fix.md, planning/reports/fidelity (review images only), planning/queue-hold (one polish file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT), LAST review round for this screen (review-loop cap, manager 2026-11-10 04:20): you did NOT build this; review strictly and independently. Screen: the built-in effect editors docked in "Effects on <track>" for compressor, gate, limiter, delay, chorus, flanger, reverb, saturation and utility, after the fix task FIX-UI-builtin-fx-editors-dynamics-time-review (commits c0d08105a, 4123295d7 and its final commit).
Targets: no board exists for effect editors: planning/designs/concept/MixerV2.png styling + docs/spec/ux-guidelines.md + consistency with the 3589h generic/EQ editors (manager decision in the parent review).
Evidence: planning/app/shots/fx-dyn-time-<type>-<theme>-<size>.png (9 types x 7 themes x 1366x768 + 1440x900, taken with planning/app/checks/fx-editors-dyn-time.mjs) and planning/reports/FIX-UI-builtin-fx-editors-dynamics-time-review.md (before/after table). Previous review: planning/reports/UIREVIEW-UI-builtin-fx-editors-dynamics-time.md (M1-M5, L1-L2).

UX check (planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): also judge duplicate controls, look-alike controls with different behaviour, priority tiers, unclear labels/tooltips, keyboard/focus, clutter vs wasted space, 1366x768 usability, every theme readable (all-themes gate).

## Checkpoints
1. Read MixerV2.png and the app shots yourself (at least every type in Mirage, Light and High contrast at 1366x768, plus delay/chorus/utility/limiter at 1440x900). Done when: each M1-M5 / L1-L2 row of the previous review has a verdict fixed / not fixed with the shot that proves it.
2. Write planning/reports/UIREVIEW-UI-builtin-fx-editors-dynamics-time-fix.md: verdict PASS or FAIL, table element | target | app | difference | severity, plus the UX table. Done when: the report is committed (git add -f).
3. Review-loop cap: this is the last round. Do NOT queue another fix task. Remaining differences go into ONE file planning/queue-hold/3589i1c-POLISH-builtin-fx-editors-dynamics-time.md (visual polish v5 backlog) with the list and the board/rule to match. Then set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task.

## Manager decisions (already made)
- No board for effect editors: MixerV2.png styling + ux-guidelines + 3589h editors are the target.
- GR meter: live since 4ea24935f; only check it still reads "â€“" when the engine is stopped (the shots show "GR â€“").
- Studio and Hardware skins look like Mirage inside this dialog (shared dialog tokens): report only if a control is unreadable.
- Builder decisions in FIX-...-review (see its report): Time/Rate knob while synced stays focusable and editable (dimmed + tooltip, not aria-disabled, because it still applies when the project has no tempo); limiter Peak mode pills "Sample" / "True peak" with the full name as tooltip; reverb Low/High cut read Off below 20 Hz / 1000 Hz (renderer only, audioInserts.ts untouched); utility switches may wrap to a second row in the 510 px editor (each label stays one line).
