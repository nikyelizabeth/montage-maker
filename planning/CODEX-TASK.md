## STATE (updated 2026-11-15 by claude-opus)
Last commit: 363d5e34e docs: regenerate MAP after validated lane B merge (runner)
Done: cp1, cp2, cp3 (task DONE); full npm test 5418/5410 pass/0 fail/8 skip, build ok, typecheck clean, harness passAll 1366+1440
Next action: none (task done; report planning/reports/R12b-G4-VCA-macros-finish.md)
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Output: see the R12b-G4-VCA-macros-finish commit on develop
Overlap-ok: yes (manager 2026-11-15)
Model: opus
Agents: claude-opus
Id: R12b-G4-VCA-macros-finish
Release: 1.6.12
Lane: A
Size: medium
Depends: R12b-G4-VCA-macros
Owns: src/renderer/**/music/**/mixer*, src/renderer/**/music/**/Automation*, src/shared/**/vca*, src/shared/**/macro*, test/**/vca*, docs/help/music/mixer-vca.md, planning/app/checks/mixer-vca*.mjs, planning/reports/R12b-G4-VCA-macros-finish.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue-b; src/shared/automation/** (automation API exposure needs the SECREVIEW)
Patent: none known
Tests: npm run typecheck; test/vca*.test.ts; full npm test + npm run build before the last commit (CSS changes)

# Goal
Finish the G-4 VCA work from R12b-G4-VCA-macros (report planning/reports/R12b-G4-VCA-macros.md, "Not done").

## Checkpoints
1. VCA volume lane in the arrangement: a VCA gets an automation lane entry (Automate VCA level) using the existing `automationAddPoint` with `create.target = <vca id>`, `prop: 'volume'` (model already accepts it; applyVcas sums it into members). Done when a jsdom/unit test adds a point through the UI path and the harness export shows the member level following the lane.
2. Macro target range editor in the macro strip menu (per target: kind, min, max via shared Select / number fields; editMacroCommand). Done when a unit test edits a range in one undo step and the harness moves the macro to the new range.
3. Polish: VCA dB readout on one line in the narrow strip; visible border for the â‹¯ settings button in high contrast; a small "VCA Â±x dB" chip on member strips. Done when shots in 7 themes x 2 sizes are read and listed in the report.

## Manager decisions (from the parent task)
- VCAs fold into members in TS (`applyVcas`) at playbackSync and audio:render:start; bounce/freeze stay pre-VCA.
- "Flip" = Fold to faders (neutral name). Spill is a view filter only.
- music.addVca / music.addMacro stay HELD from the automation API until the SECREVIEW passes.
- Macro moves write absolute target values (one batch); a locked target refuses the whole move.
