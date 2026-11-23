## STATE (updated 2026-11-23 by claude-opus)
Last commit: 50b7a16e6 NOTES-lyrics-follow cp1-cp3 (+ final report/MAP commit)
Done: cp1, cp2, cp3, cp4 (report planning/reports/NOTES-lyrics-follow.md; npm test 7611/7599 pass 0 fail; build ok)
Next action: none; UIREVIEW 2170a03a in hold per manager decision.
Failing: none
Files in progress (uncommitted): planning/CODEX-LOG.md (my line appended, left uncommitted because it also holds another agent's uncommitted line); unrelated pre-existing dirty files left alone (styles.css, nodeEdit.ts, docs/HEALTH.md, test/ui/baselines, planning/*)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: NOTES-lyrics-follow
Release: project-notes
Lane: A
Size: medium
Depends: NOTES-panel
Owns: src/renderer/ (Notes panel / badges / lyrics follow / timeline NOTES lane only â€” keep bounded), src/shared/commands.ts (notes commands only), planning/app/checks/ (notes checks only), planning/app/shots/ (notes shots only), planning/reports/NOTES-lyrics-follow.md, docs/help/ only if this slice adds in-app ? links
Must-not-touch: stable checkout/data; runner/release scripts; docs/automation/exposed-commands.json; inventing ship versions; weakening security/encryption/protected-media/parity tests; controller/OSC/Mackie (not Phase 1); talkback/HW without OWNER-PRESENT; planning/queue/ and queue-b/ existing files (new hold files OK); destructive note migration; network/AI; native/

# Goal
Project notes UI slice: Lyrics playhead follow + Insert current time.
Boards: ProjectNotes.png, ProjectNotes-light.png.
Refs: ProjectNotes-NOTES.md, DESIGN-project-notes-concept.md.
Unfinished Phase-1/Phase-2 controls must not be clickable (honest UI: hide or disabled with truthful tooltip). Never fake audio behaviour.
Notes never in logs/errors/automation descriptors.

## Checkpoints
1. Playhead highlights cueAt current lyric line without stealing focus while typing. Done when: harness shot + unit test on cueAt wiring.
2. Insert current time stamps cues. Done when: undoable command + shot.
3. Shared components/tokens; register commands (no note body in descriptors). AGENT-PROMPT UI gate tests before final commit.
4. Report planning/reports/NOTES-lyrics-follow.md with fidelity table; git add -f shots.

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
- UIREVIEW 2170a03a-UIREVIEW-NOTES-lyrics-follow queued in hold. Cap: one FIX + one re-review.

# Done when
Checkpoints green; Status done.
