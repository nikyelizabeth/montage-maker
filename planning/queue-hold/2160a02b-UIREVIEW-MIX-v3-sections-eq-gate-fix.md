# Task

Status: queued
Kind: uireview
Model: opus
Agents: claude-opus
Id: UIREVIEW-MIX-v3-sections-eq-gate-fix
Release: mixer-v3
Lane: A
Size: small
Depends: FIX-MIX-v3-sections-eq-gate-review
Owns: planning/reports/UIREVIEW-MIX-v3-sections-eq-gate-fix.md
Must-not-touch: src/, native/, test/, baselines, planning/reports/fidelity/SIGNOFF.md
Tests: none to run beyond reading the fix's quoted output (optionally node --import ./test/ts-hooks.mjs --test test/mixerV3Sections.test.tsx)

# Goal
Re-review ONLY M1 and L4 from `planning/reports/UIREVIEW-MIX-v3-sections-eq-gate.md` after the fix
`planning/reports/FIX-MIX-v3-sections-eq-gate-review.md`. This is the LAST round (review-loop cap: one UIREVIEW, one FIX,
one re-review). Anything new goes to queue-hold for visual polish, not into another fix round.

## Checkpoints
1. **M1 Master BYP.** Read `StripEqSection` in `src/renderer/src/components/music/stripSections.tsx` (BYP onClick) and
   `MasterStrip` in `Mixer.tsx`. Done when: the reviewer confirms `musicCommand` runs whether or not `onWhy` is given, and the
   test "FIX M1: Master BYP ..." in `test/mixerV3Sections.test.tsx` proves bypass on/off, one undo step each.
2. **L4 Master GATE tooltip.** Read `MasterExtraMeters` in `src/renderer/src/components/music/stripExtraMetersView.tsx`. Done
   when: the reviewer confirms the title never says "No gate insert" while the master chain has a gate, the value stays "—",
   and nothing invents a reading.
3. Write `planning/reports/UIREVIEW-MIX-v3-sections-eq-gate-fix.md`: difference table (item | expected | found | PASS/FAIL),
   verdict, "harness paused" if planning/NO-APP-HARNESS exists. Commit with `git add -f`.

## Manager decisions
- L1, L2, L3, L5 stay as they are (recorded by the first review); do not re-open them.
- MasterStrip has no why/notice line of its own; the fix runs the command without one (a refusal on master is silent, same
  as the master fader). Not a finding for this round.
