## STATE (updated 2026-11-12 by claude-opus)
Last commit: 15f8c8d4 1.6.11 plugins: FIX-UIREVIEW-DAW-E3b instrument picker (cp1-7)
Output: 15f8c8d4
Done: cp1 (M1), cp2 (M2), cp3 (M3), cp4 (L1-L4), cp5 (7 theme shots; crash state untested, 3530ca), cp6 (typecheck, tests, full npm test, build), cp7 (review queue/3530c1b)
Next action: none (task done); next is review 3530c1b.
Failing: harness:instrument 6 pre-existing checks (host launch-failed in-app, 3530ca); no unit test failures
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-UIREVIEW-DAW-E3b-instruments-midi
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-DAW-E3b-instruments-midi
Owns: src/renderer/src/components/music/PluginSlotsDialog.tsx, src/shared/plugins/slotPlan.ts (texts only), docs/help/music/plugins.md, src/shared/commands.ts (music.insertPlugin description text only), planning/app/checks/daw-e3b-instrument.mjs, planning/reports/FIX-UIREVIEW-DAW-E3b-instruments-midi.md, planning/queue (one review file only)
Must-not-touch: native/, src/main/, project format, planning/reports/fidelity/SIGNOFF.md, any baseline

# Goal
Fix the findings of planning/reports/UIREVIEW-DAW-E3b-instruments-midi.md (read it first) in the "Plugins on <track>" dialog on an instrument track. Text/state display only; no engine or protocol change.

## Platform fit
Reuses: shared Dialog, Select, Slider, Button, Badge/Chip, Notice. Registers: nothing new (music.insertPlugin description text only). Specialised: instrument slot rows. Tests: existing PluginSlotsDialog / slotPlan tests updated for texts. New shared pattern: no.

## Checkpoints
1. M1: the Instrument select value text follows the RUNTIME slot state, not the scan status. Running: "<name>" (e.g. "Current: <name>"); refused/crashed/not running: "<name> (not running)". Never "Playing" while the track is silent. Done when: a unit test (or harness assertion) shows a refused instrument slot never yields a label containing "Playing".
2. M2: refusal reasons are shown in plain words (map service reason codes such as launch-failed, timeout, quarantined to short sentences, e.g. "The plugin host could not start."); raw codes only in the tooltip/diagnostics. Done when: the dialog text for launch-failed contains no "launch-failed" (test on the mapping in slotPlan.ts texts).
3. M3: make the two selects distinguishable: label "Instrument" stays; rename "Insert plugin..." to "Add effect" (no ellipsis on a select), and give the instrument row its own lead-in (e.g. section heading "Instrument" above the slot + picker, "Effects" above inserts). Done when: re-shot dialog shows two clearly labelled groups.
4. L1: when the instrument slot is not processing, the Level slider is shown in the not-processing style (dimmed, still operable; value kept). L3: "Instrument" tag uses the shared Badge/Chip. L4: music.insertPlugin description mentions choosing an instrument. L2: help page music/plugins.md explains Level (instrument) vs Dry/wet (effect).
5. M4 evidence: extend planning/app/checks/daw-e3b-instrument.mjs (or a review copy) to shoot the dialog with an instrument slot in all 7 themes (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast) at 1366x768, plus the crash + Re-enable state if 3530ca has landed (sandboxed host starts); if not, record crash state as untested. Done when: you Read the shots yourself (at least Mirage, Light, High contrast, Pink) and list the differences vs the review table as fixed / MISSING-with-reason in the report.
6. typecheck + the relevant test files; full npm test before the last commit (CSS/text change rule). Commit, report, CODEX-LOG line, Status done.
7. Queue the follow-up review planning/queue/3530c1b-UIREVIEW-FIX-DAW-E3b-instruments-midi.md (Opus, template planning/templates/UIREVIEW-TEMPLATE.md). Review-loop cap: this is the only fix round; remaining differences after 3530c1b go to queue-hold.

## Manager decisions (made by the reviewer, take as given)
- "Level" stays for instruments (no dry signal); no change of the slider itself.
- Do not hide the Level slider on a non-running slot (value is stored); dim it only.
- No new Ctrl K command for the instrument picker in this round; description text only.
- If 3530ca is not done, the crash/Re-enable shot is untested, not a blocker for this fix.
