## STATE (updated 2026-11-23 by claude-opus)
Last commit: (this commit) NOTES-all-view autocheck fix: typecheck null narrowing in test/notesAllView.test.tsx (after 0a10aed cp1-cp3)
Done: cp1, cp2, cp3, autocheck typecheck fix
Next action: none — task done; UIREVIEW 2170a06a (queue-hold) reviews it.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: NOTES-all-view
Release: project-notes
Lane: A
Size: medium
Depends: NOTES-timeline
Owns: src/renderer/ (Notes panel / badges / lyrics follow / timeline NOTES lane only â€” keep bounded), src/shared/commands.ts (notes commands only), planning/app/checks/ (notes checks only), planning/app/shots/ (notes shots only), planning/reports/NOTES-all-view.md, docs/help/ only if this slice adds in-app ? links
Must-not-touch: stable checkout/data; runner/release scripts; docs/automation/exposed-commands.json; inventing ship versions; weakening security/encryption/protected-media/parity tests; controller/OSC/Mackie (not Phase 1); talkback/HW without OWNER-PRESENT; planning/queue/ and queue-b/ existing files (new hold files OK); destructive note migration; network/AI; native/

# Goal
Project notes UI slice: All notes filters + done + Jump.
Boards: ProjectNotes-all.png.
Refs: ProjectNotes-NOTES.md, DESIGN-project-notes-concept.md.
Unfinished Phase-1/Phase-2 controls must not be clickable (honest UI: hide or disabled with truthful tooltip). Never fake audio behaviour.
Notes never in logs/errors/automation descriptors.

## Checkpoints
1. All notes view: filter by track/type/status; tick done; Jump. Done when: ProjectNotes-all shot + tests.
2. Shared components/tokens; register commands (no note body in descriptors). AGENT-PROMPT UI gate tests before final commit.
3. Report planning/reports/NOTES-all-view.md with fidelity table; git add -f shots.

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
- UIREVIEW 2170a06a-UIREVIEW-NOTES-all-view queued in hold. Cap: one FIX + one re-review.

# Done when
Checkpoints green; Status done.


## Runner automatic check FAILED (2026-11-23T12:16:11)
After commit(s) 4850b91..0a10aed: typecheck exit 1, lint:boundaries exit 0. Log: planning/logs/autocheck-A-20261123-121609.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.

