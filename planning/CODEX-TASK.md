## STATE (updated 2026-11-23 by claude-opus)
Last commit: (this commit) NOTES-timeline cp1-cp4
Done: cp1, cp2, cp3, cp4
Next action: none; UIREVIEW 2170a05a-UIREVIEW-NOTES-timeline (queue-hold) reviews from boards + code.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Output: NOTES-timeline cp1-cp4 commit on develop (subject "NOTES-timeline cp1-cp4: ..."; see CODEX-LOG)
Model: opus
Agents: claude-opus
Id: NOTES-timeline
Release: project-notes
Lane: A
Size: medium
Depends: NOTES-track-v2
Owns: src/renderer/ (Notes panel / badges / lyrics follow / timeline NOTES lane only â€” keep bounded), src/shared/commands.ts (notes commands only), planning/app/checks/ (notes checks only), planning/app/shots/ (notes shots only), planning/reports/NOTES-timeline.md, docs/help/ only if this slice adds in-app ? links
Must-not-touch: stable checkout/data; runner/release scripts; docs/automation/exposed-commands.json; inventing ship versions; weakening security/encryption/protected-media/parity tests; controller/OSC/Mackie (not Phase 1); talkback/HW without OWNER-PRESENT; planning/queue/ and queue-b/ existing files (new hold files OK); destructive note migration; network/AI; native/

# Goal
Project notes UI slice: NOTES lane + region/point; video clip notes; Jump.
Boards: ProjectNotes.png, ProjectNotes-video.png.
Refs: ProjectNotes-NOTES.md, DESIGN-project-notes-concept.md.
Unfinished Phase-1/Phase-2 controls must not be clickable (honest UI: hide or disabled with truthful tooltip). Never fake audio behaviour.
Notes never in logs/errors/automation descriptors.

## Checkpoints
1. Thin NOTES lane for point/region notes; click Jump seeks. Done when: Music shot.
2. Video clip/panel notes. Done when: ProjectNotes-video shot.
3. Shared components/tokens; register commands (no note body in descriptors). AGENT-PROMPT UI gate tests before final commit.
4. Report planning/reports/NOTES-timeline.md with fidelity table; git add -f shots.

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
- UIREVIEW 2170a05a-UIREVIEW-NOTES-timeline queued in hold. Cap: one FIX + one re-review.

# Done when
Checkpoints green; Status done.
