## STATE (updated 2026-11-20 by claude-opus)
Last commit: 5e9882b3d UIREVIEW-R12b-G4-VCA-macros-fix final review (PASS)
Done: 1, 2 (review ce39415ca, fix 3712c1a b93fc0efb, final review 5e9882b3d, all on HEAD); re-promotion closed
Next action: none; task done (re-promoted after completion, no code change)
Failing: none (vca.test.ts 11/11)
Files in progress (uncommitted): none

# Task
Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-R12b-G4-VCA-macros
Release: 1.6.12
Lane: A
Size: small
Depends: R12b-G4-VCA-macros
Owns: planning/reports/UIREVIEW-R12b-G4-VCA-macros.md, planning/app/checks/uireview-mixer-vca.mjs, planning/app/shots/uireview-mixer-vca-*
Must-not-touch: stable checkout/data; runner/release scripts; src/** (review only: queue ONE fix task for high/medium findings)
Patent: none known
Tests: harness review check only (desktop mode)

# Goal
Independent UI review (template planning/templates/UIREVIEW-TEMPLATE.md) of the mixer VCA and macro strips, Spill banner, VCA settings menu and Fold to faders (commits 4705dc97a + cp3b of R12b-G4-VCA-macros). Read planning/designs/concept/MixerV2.png and the shots planning/app/shots/mixer-vca-*. Check usability, keyboard (Tab to VCA fader / M / S / Spill / â‹¯, arrows, Esc ends Spill), all 7 themes, 1366x768 + 1440x900, and the open VCA menu panel (the builder's shots did not capture it).

## Checkpoints
1. Difference table + verdict in the report. Done when every visible element is listed with severity.
2. If high/medium: queue ONE fix task 3712c1a (+ review cap rule). Done when the file exists or the verdict is PASS.

## Manager decisions (builder)
- "Flip" is built as "Fold to faders" (neutral name); Spill = view filter only.
- VCA strips also show in the docked mixer; dashed edge marks a control strip.
- Known low items already queued in 3712ca: dB readout wraps in the narrow strip, HC â‹¯ button border.
