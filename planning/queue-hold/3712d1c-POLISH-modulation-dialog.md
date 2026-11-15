# Task

Status: ready
Model: sonnet
Agents: claude
Id: POLISH-modulation-dialog
Release: 1.6.12
Lane: A
Size: small
Depends: UIREVIEW-FIX-R12b-EP2-modulation-review
Owns: src/renderer/src/components/music/modulationPanel.tsx, src/renderer/src/components/music/modulation.css, planning/app/checks/mixer-modulation.mjs, planning/app/shots/mixer-modulation-*
Must-not-touch: src/shared/** (modulation model), native/, project format, baselines
Patent: none known

# Goal
Low polish left over from UIREVIEW-FIX-R12b-EP2-modulation-review (review-loop cap reached: no further review round). Self-check with desktop-mode shots in the report.

# Checkpoints
1. Empty state: about 35 px of empty space under "No modulators yet. Add one, then choose the parameters it moves." (mixer-modulation-empty-mirage-1366x768.png). Done when the empty dialog ends one standard spacing token below the hint line, and the re-shot empty state shows it at 1366x768 and 1440x900.
2. Card badge repeats the card name for LFO ("LFO 1" + "LFO" badge; the same for MIDI source/"MIDI"). Optional: keep the badge (it names the kind once the user renames a modulator) and leave it as it is if renaming is possible; otherwise remove the badge only where it repeats the default name. Done when the decision and its reason are in the report and the mixer-modulation check still passes.

# Manager decisions
- Polish only. Never change modulation behaviour, labels of controls or the keyboard order checked by uireview-mixer-modulation.mjs.
