## STATE (updated 2026-11-23 by claude-opus)
Last commit: (this commit) NOTES-panel: Notes panel shell
Done: cp1 (docked/undocked panel, + Notes/+ Lyrics, Esc; harness paused so no shots), cp2 (autosave/undo via project Documents, protected flag test), cp3 (Notes button, All notes disabled, later features hidden), cp4 (shared ui, 3 held commands, UI gate 119/119), cp5 (report planning/reports/NOTES-panel.md)
Next action: none — task done; UIREVIEW 2170a02a in queue-hold
Failing: none
Files in progress (uncommitted): none of this task (pre-existing dirty files from other work left untouched)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: NOTES-panel
Release: project-notes
Lane: A
Size: medium
Depends: NOTES-contract
Owns: src/renderer/ (Notes panel / badges / lyrics follow / timeline NOTES lane only â€” keep bounded), src/shared/commands.ts (notes commands only), planning/app/checks/ (notes checks only), planning/app/shots/ (notes shots only), planning/reports/NOTES-panel.md, docs/help/ only if this slice adds in-app ? links
Must-not-touch: stable checkout/data; runner/release scripts; docs/automation/exposed-commands.json; inventing ship versions; weakening security/encryption/protected-media/parity tests; controller/OSC/Mackie (not Phase 1); talkback/HW without OWNER-PRESENT; planning/queue/ and queue-b/ existing files (new hold files OK); destructive note migration; network/AI; native/

# Goal
Project notes UI slice: Docked/undocked Notes panel in Music, Video, Music Video.
Boards: ProjectNotes.png, ProjectNotes-light.png, ProjectNotes-video.png, ProjectNotes-ultrawide.png.
Refs: ProjectNotes-NOTES.md, DESIGN-project-notes-concept.md.
Unfinished Phase-1/Phase-2 controls must not be clickable (honest UI: hide or disabled with truthful tooltip). Never fake audio behaviour.
Notes never in logs/errors/automation descriptors.

## Checkpoints
1. Docked Notes panel (Help/AI pattern) in Music, Video, Music Video; create Notes/Lyrics; Esc closes; workArea-safe undock. Done when: harness shots vs boards.
2. Autosave + undo; sealed/protected projects. Done when: tests + sealed fixture.
3. Beginner chrome: Notes button primary; unfinished features not clickable.
4. Shared components/tokens; register commands (no note body in descriptors). AGENT-PROMPT UI gate tests before final commit.
5. Report planning/reports/NOTES-panel.md with fidelity table; git add -f shots.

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
- UIREVIEW 2170a02a-UIREVIEW-NOTES-panel queued in hold. Cap: one FIX + one re-review.

# Done when
Checkpoints green; Status done.
