# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-UX-settings-hardware-setup1b
Release: 1.6.11
Lane: A
Size: small
Depends: FIX-UX-settings-hardware-setup-review
Owns: planning/reports/UIREVIEW-UX-settings-hardware-setup1b.md, planning/queue-hold (remaining visual polish task only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md, any baseline
Tests: Read existing real app screenshots; no product changes
Output: pending

# Goal
Independently review the one fix round for Settings hardware setup, using planning/templates/UIREVIEW-TEMPLATE.md. You did not build this screen. Board: planning/designs/concept/SettingsV1.png. Builder report: planning/reports/FIX-UX-settings-hardware-setup-review.md. Screenshots: planning/app/shots/ux-settings-hardware-setup/ (1440 and 1366, all theme variants) and planning/reports/UX-settings-hardware-setup-fidelity.png.

## Checkpoints
1. Read the board and final audio, MIDI and camera images at both sizes plus all theme variants. Done when: report lists exact images read and any untested states.
2. Verify active rail/Next/Back/content agreement, MIDI visibility, closed Advanced statistics, real enumeration status, and labelled camera preview. Compare visual differences and UX concerns in separate tables. Done when: independent PASS/FAIL verdict names severity and evidence; no builder assertion is treated as proof.
3. Record remaining missing items and accepted reasons. Done when: leftovers go to queue-hold for visual polish, respecting the ONE review + ONE fix round cap; no second active fix loop. The manager owns SIGNOFF.md.
4. Update STATE and task status, write report and one log line, commit validated review with agent suffix. Done when: commit contains review evidence and no product/baseline change.

## Manager decisions
Accent remains theme-driven; DMX remains hidden; MIDI learn/mapped UI polish belongs in queue-hold. Builder deferred section reset: separate settings APIs need an explicit reset contract. No hardware test is inferred from rail checkmarks. Do not start another fix round.
