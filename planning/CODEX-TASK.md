## STATE (updated 2026-11-12 by claude-opus)
Last commit: 0c98402a 1.6.11 plugins: FIX-DAW-E4a-review fix round
Done: cp1 (66 shots read), cp2 (report, verdict PASS), cp3 (queue-hold/3540a1c-POLISH-DAW-E4a-slot-ui.md), cp4 (commit)
Next action: none; task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-E4a-fix
Release: 1.6.11
Lane: A
Size: small
Depends: FIX-DAW-E4a-review
Owns: planning/reports/UIREVIEW-DAW-E4a-fix.md, planning/app/shots/uireview-daw-e4a-*
Must-not-touch: src/, native/, test/, scripts/, docs/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline, planning/app/checks/uireview-daw-e4a.mjs (run it, do not change it), stable install and its data

# Goal
UI reviewer (owner 2026-11-08 17:30 PT), independent re-review of the fix round for the plugin slot settings UI. You did NOT build the fix; review it strictly. Screen: Music Studio "Plugins on <track>" dialog (slot rows, slot notices, slot menu, Relink / Save preset / Load preset panels) and the mixer strip insert chips.
No board exists for the slot dialog (manager decision in UIREVIEW-DAW-E4a): status language comes from planning/designs/concept/PluginsV1.png (dot + word, amber/red for problems) and the mixer chips from MixerV1/MixerV2; the layout stays the existing slot row.
Inputs: planning/reports/UIREVIEW-DAW-E4a.md (the first review: M1-M3, L1-L7), planning/reports/FIX-DAW-E4a-review.md (what the fix changed, its before/after table), the shots `planning/app/shots/uireview-daw-e4a-*` (7 themes x 1366x768 + 1920x1080, plus `mixer-chips-<mirage|light|hc|pink>`).
Re-shoot first so you review the current build: `npm run build`, then `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-daw-e4a.mjs` (isolated MM_DATA, temp work folder; five-state chain: other version, missing, old settings kept, could not be restored, damaged entry). Quote its PASS/NOTE count.

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond the first review's findings, judge and report in a second table: duplicate controls; look-alike buttons with different behaviour; priority tier; unclear labels/tooltips (the mixer chip tooltips, the Ctrl K labels "Apply saved plugin settings" / "Discard old plugin settings"); next step obvious; 1366x768 usability (panel visible without manual scroll, focus moves into the panel, Cancel returns focus to the slot's â‹¯ button); keyboard/focus; all 7 themes readable (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast).

## Checkpoints
1. Read EVERY relevant app shot yourself (Read the images; do not rely on the builder's report): at least states-top / states-end / relink / savepreset / loadpreset / menu in all 7 themes at 1366x768, the same for mirage, light, hc at 1920x1080, mixer-strip both sizes and mixer-chips in all four themes shot. Check the standing owner rules in planning/CURRENT-RULES.md that apply (menu row, honest UI, tokens, taskbar-safe, help text out of the way). Done when: every shot named above is listed in the report as read.
2. Write planning/reports/UIREVIEW-DAW-E4a-fix.md: verdict PASS or FAIL; a table element | rule / first-review finding | app now | difference | severity for M1, M2, M3, L1-L5 (fixed / still open) and any new difference; L6 (shared Dialog scrolling) and L7 (relink wording) are noted only. Done when: the report exists with verdict, both tables, and the harness count.
3. Review-loop cap (manager 2026-11-10 04:20): this re-review may NOT queue another fix task. Any remaining high/medium/low difference goes into a file in planning/queue-hold/ named `3540a1c-POLISH-DAW-E4a-slot-ui.md` (full headers, Status: queued, Model: opus, the differences with their done-when) and is listed in the report. Done when: either PASS with nothing left, or the queue-hold file exists and the report names it.
4. Commit the report and shots (`git add -f`), commit subject "1.6.11 plugins: UIREVIEW-DAW-E4a-fix ... (claude-opus)" with the Co-Authored-By line; CODEX-REPORT, CODEX-LOG line, STATE, Status done.
Never change product code in this task.

## Manager decisions (from the first review and the fix, keep them)
- No board exists for the slot dialog; PluginsV1 status language; the layout stays the existing slot row.
- Damaged / newer slots stay unchanged and not editable (no Remove, no actions): keeping data wins over convenience.
- Relink candidates stay as spec section 10 says (same id, then name + vendor, then name, then vendor; same category).
- L6 (whole dialog scrolls at 1366x768, title scrolls away) belongs to the shared Dialog: not a finding for this screen.
- The slot row buttons and slot menu keep the short labels "Apply saved settings" / "Discard old settings" (the plugin is named next to them); only the Ctrl K labels say "plugin" (fix decision, L3).
- A missing / unreadable slot's mixer chip is drawn as not processing (crossed out) plus the âš  problem marker; other-version settings get a subtle amber dot (fix decision, M3).

## Platform fit
Reuses: shared Notice / Button / Menu / Section / Select / TextField, Mixer insert chips, command registry, design tokens. Registers: nothing. Specialised: none. New shared pattern: no.
