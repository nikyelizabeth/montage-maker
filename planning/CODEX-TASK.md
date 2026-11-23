## STATE (updated 2026-11-23 by claude-opus)
Last commit: (this commit) NOTES-track-v2 cp1-cp4
Done: cp1, cp2, cp3, cp4
Next action: none — task done; UIREVIEW 2170a04a is queued.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Output: see `git log --grep NOTES-track-v2` (single commit, subject "NOTES-track-v2 cp1-cp4: ...")
Model: opus
Agents: claude-opus
Id: NOTES-track-v2
Release: project-notes
Lane: A
Size: medium
Depends: NOTES-lyrics-follow
Owns: src/renderer/ (Notes panel / badges / lyrics follow / timeline NOTES lane only â€” keep bounded), src/shared/commands.ts (notes commands only), planning/app/checks/ (notes checks only), planning/app/shots/ (notes shots only), planning/reports/NOTES-track-v2.md, docs/help/ only if this slice adds in-app ? links
Must-not-touch: stable checkout/data; runner/release scripts; docs/automation/exposed-commands.json; inventing ship versions; weakening security/encryption/protected-media/parity tests; controller/OSC/Mackie (not Phase 1); talkback/HW without OWNER-PRESENT; planning/queue/ and queue-b/ existing files (new hold files OK); destructive note migration; network/AI; native/

# Goal
Project notes UI slice: Track notes v2 badges + popover; inspector parity.
Boards: ProjectNotes-badges.png, ProjectNotes.png.
Refs: ProjectNotes-NOTES.md, DESIGN-project-notes-concept.md.
Unfinished Phase-1/Phase-2 controls must not be clickable (honest UI: hide or disabled with truthful tooltip). Never fake audio behaviour.
Notes never in logs/errors/automation descriptors.

## Checkpoints
1. notes[] with type/status; badges on track header + mixer; popover edit. Done when: badges shot + tests; legacy note display-migrated in UI only.
2. Inspector parity (same popover/commands). Done when: one command implementation, multiple access points.
3. Shared components/tokens; register commands (no note body in descriptors). AGENT-PROMPT UI gate tests before final commit.
4. Report planning/reports/NOTES-track-v2.md with fidelity table; git add -f shots.

## Platform fit
- Reuses: Documents panel/dock patterns, lyric cueAt timing, command registry, sealed project IO
- Registers: open/close Notes panel, create note, jump (ids only â€” never note body in audited args)
- Specialised: Music/Video/Music Video notes chrome; lyrics follow playhead
- Tests: contract round-trip; harness vs ProjectNotes*.png; UI gate tests if UI
- New shared pattern?: no (prefer existing dock/panel)
- Workflow: take/edit notes while composing without leaving the studio
- Priority tier: Primary Notes button; Secondary badges/lane; Advanced All-notes filters; Rare help
- Map: ui inventory for new commands/panels
- Deviations: Flexible only; DESIGN-DECISIONS.md

# Manager decisions
- Owner approved 2026-11-22. After Mixer V3 (via NOTES-contract Depends).
- UIREVIEW 2170a04a-UIREVIEW-NOTES-track-v2 queued in hold. Cap: one FIX + one re-review.

# Done when
Checkpoints green; Status done.
