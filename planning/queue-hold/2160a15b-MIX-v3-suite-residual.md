# Task

Status: queued
Model: opus
Agents: claude-opus
Id: MIX-v3-suite-residual
Release: mixer-v3
Lane: A
Size: medium
Depends: MIX-v3-suite-gaps, 2160a15a-UIREVIEW-MIX-v3-suite-gaps
Owns: src/renderer/src/components/music/ (mixer only), src/shared/commands.ts (mixer commands only), test/ (mixer-related only), docs/help/music/mixer-views.md, planning/reports/MIX-v3-suite-residual.md
Must-not-touch: stable checkout/data; runner/release scripts; docs/automation/exposed-commands.json; native/ (engine work needs its own task); project format (G4); Suite mixer redesign

# Goal
Residual Suite mixer items deferred by MIX-v3-suite-gaps (planning/reports/MIX-v3-suite-gaps.md table, rows marked Defer). This file is in HOLD: the manager picks which rows are worth building once Mixer V3 Phase 1 is signed off. Never fake audio behaviour; unbuilt controls stay unclickable.

## Checkpoints
1. Verify Suite 165 (mixer selection follows timeline track selection) and the "(not re-verified)" rows (166, 542–545). Done when: report lists code evidence or builds the missing selection sync (view only), with a test.
2. UI-only candidates (no engine): 3rd "detailed" strip width (161/162/517/755), one-click "Hide inactive channels" view filter (376), hover routing highlight (533/773), sidechain edge in the Routing overview (176/776), routing graph search (535/777). Done when: each built item has a test + help line, or is moved to Defer with a reason.
3. Engine-gated (separate native task first, do NOT build here): meter refresh rate (521), input clip beside armed tracks (548), direct monitoring state (549), in/out meters side by side (526).
4. Format-gated (G4): mixer layout presets with project templates (760), whole-strip presets (516).

# Manager decisions
- Already decided by MIX-v3-suite-gaps: the bus feeder count counts direct feeders only (outputs + sends, once per track); the reset of all clip indicators is view only (no Undo) and sits in More ▾.
- Review-loop cap applies.
