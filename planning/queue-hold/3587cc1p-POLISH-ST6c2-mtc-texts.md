# Task

Status: queued
Model: haiku
Agents: claude
Id: POLISH-ST6c2-mtc-texts
Release: 1.6.11
Lane: A
Size: small
Depends: ST6c2-mtc-leader-native-send-and-drift-run
Owns: src/renderer/src/components/music/TimecodeSyncSetup.tsx, docs/help/music/timecode-sync.md, planning/app/checks/st6c-timecode-sync.mjs, planning/app/shots, planning/reports/POLISH-ST6c2-mtc-texts.md
Must-not-touch: native/, src/main/, any baseline, planning/reports/fidelity/SIGNOFF.md
Tests: npm run typecheck; node planning/app/checks/st6c-timecode-sync.mjs 1366x768
Patent: none known

# Goal
Low-severity polish from planning/reports/UIREVIEW-ST6c2-send-mtc.md (polish backlog, not a release blocker). Text-only changes in the Timecode sync section.

## Checkpoints
1. Footer: the LTC sender text says "LTC ready (sends while playing)" / "LTC sending <tc>" instead of "Leader ..." (UX-1). Done when: st6c check asserts the new text.
2. Section (i) "Timecode sync" says "...or send LTC or MTC from this one" (UX-2). Done when: visible in the (i) popover.
3. Send MTC on with no output chosen: footer adds "MTC: choose an output" (UX-3). Done when: st6c check covers it.
4. Help page text matches; one re-shot at 1366x768 mirage; commit.

## Manager decisions (made by the reviewer)
- Keep the 3-column grid with one MTC field (aligned with Send LTC); do not stretch the Select.
- No new command: Send MTC stays a setting.
