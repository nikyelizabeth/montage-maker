## STATE (updated 2026-11-18 by claude-opus)
Last commit: 668d69afc FIX-R14-beats-overlay-import-review (before this task's commit)
Done: 1, 2, 3
Next action: none — review done; leftovers in planning/queue-hold/0200a1b1c-FIX2-R14-beats-overlay-import.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-FIX-R14-beats-overlay-import
Release: 1.6.16
Lane: A
Size: small
Depends: FIX-R14-beats-overlay-import-review
Owns: planning/reports/UIREVIEW-FIX-R14-beats-overlay-import.md, planning/reports/fidelity (review images only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this fix; review it strictly and independently. Screen: Music Studio > piano roll More > Sampler > Sample library > picked sample > Detect tempo panel > beat / bar / onset strip (BeatOverlay.tsx). No board; review against docs/spec/ux-guidelines.md, the shared component library and the UX philosophy addendum, and against the first review planning/reports/UIREVIEW-R14-beats-overlay-import.md.
Evidence: planning/reports/FIX-R14-beats-overlay-import-review.md and planning/app/shots/music-beat-overlay-{mirage,light,hc,gray,studio,hardware,pink,mirage-150}.png. Re-shoot with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/claude-music-analysis-panel.mjs <theme> [1.5]` if needed (build first with `npm run build`).

UX check (owner philosophy 2026-11-08): duplicate controls; look-alike buttons; priority tier; labels/tooltips; registry / Ctrl K access; next step obvious; clutter; small window; keyboard/focus; every theme.

## Checkpoints
1. Read every app shot yourself, plus the code of BeatOverlay.tsx and test/musicAnalysisPanel.test.tsx (FIX-R14 tests). Done when: each shot is listed in the report as read.
2. Write planning/reports/UIREVIEW-FIX-R14-beats-overlay-import.md: verdict PASS or FAIL, difference table (element | expected | app | difference | severity) and usability table. Done when: the report exists with both tables.
3. Review-loop cap (CURRENT-RULES): this is the second review of this screen. Do NOT queue another fix task; any remaining high/medium differences go to planning/queue-hold/ as one file `0200a1b1c-FIX2-R14-beats-overlay-import.md` (Status: queued) and are named in the report. Then set Status: done. Commit the report with `git add -f`; subject ends with (Claude).

## Manager decisions
- (builder) Known, not fixed: the Sampler zones table (`table.sampler-zones`, ~1180 px) is wider than the More popover and gives the popover a horizontal scrollbar. It is not part of the beat strip; judge whether it belongs in queue-hold.
- (builder) Known low: selected beat (3 px --accent-2) vs bar start (2 px --accent) look alike in Mirage / Pink.
- (builder) Density decision: Zoom Select (Fit/2x/4x/8x) + minimum 10 px per beat with scrolling inside the strip; every beat stays a button.
- (builder) Shared fix: usePopoverPlace keeps the popover's scrollTop across its measurement (before, any scroll inside an anchored popover jumped back to the top).
