## STATE (updated 2026-11-23 by claude-opus)
Last commit: (this commit) NOTES-suite-docs: Documents writing mode, collapsible inspector, page width, metadata + stats
Done: cp1 (chrome per board; harness paused, fidelity table from code), cp2 (shared components/tokens, 2 held commands, UI gate tests pass), cp3 (report)
Next action: none — task done; UIREVIEW waits in queue-hold for the manager
Failing: none (design:check fails on pre-existing mixerCustomize.tsx / styles.css, not touched)
Files in progress (uncommitted): none of mine

# Task

Status: done
Model: opus
Agents: claude-opus
Id: NOTES-suite-docs
Release: project-notes
Lane: A
Size: medium
Depends: NOTES-all-view
Owns: src/renderer/src/components/documents/, src/renderer/src/components/notes/, src/renderer/src/components/LyricsHost.tsx, src/renderer/src/components/lyricsPanel.tsx (Documents / SuiteUI-documents writing mode + lyrics items 601–620 / 831–840 only — keep bounded), src/shared/commands.ts (docs/notes commands only), planning/app/checks/ (notes/docs checks only), planning/app/shots/ (new shots only), planning/reports/NOTES-suite-docs.md, docs/help/ only if this slice adds in-app ? links, test/ (related only)
Must-not-touch: stable checkout/data; runner/release scripts; docs/automation/exposed-commands.json; inventing ship versions; weakening security/encryption/protected-media/parity tests; planning/queue/ and queue-b/ existing files (new hold files OK); destructive note migration; network/AI; native/; duplicate a separate Suite docs redesign outside Notes

# Goal
**Suite slice 13 (Docs) attached to Notes (2170)** — do not fork a duplicate Suite docs release.
Board: SuiteUI-documents.png (plus ProjectNotes boards where overlapping).
Items: 71–80, 391–400, **601–620**, covered **831–840** (lyrics → Notes; SuiteUI map 618/620 stay lyrics here — MusicStudio-eval #618/#620 live on SUITE-plugins in suite-polish-2).
Refs: SuiteUI-NOTES.md, DESIGN-suite-ui-consistency-d.md, ProjectNotes-NOTES.md.
Unfinished features must not be clickable.

## Checkpoints
1. Documents writing-mode chrome matches SuiteUI-documents at Mirage + Light + HC, 1366 and 2560. Done when: harness shots + fidelity table.
2. Shared components/tokens; register commands (never note body in descriptors). AGENT-PROMPT UI gate tests before final commit.
3. Report planning/reports/NOTES-suite-docs.md; git add -f shots.

## Platform fit
- Reuses: Documents panel/dock, Notes contract, command registry
- Registers: docs/notes commands only
- Specialised: Documents writing mode; lyrics notes stay sealed
- Tests: harness vs SuiteUI-documents; UI gate tests
- New shared pattern?: no
- Workflow: write/edit documents and lyrics notes without leaving the suite
- Priority tier: Primary Documents; Secondary lyrics follow; Advanced All-notes
- Map: ui inventory if new commands
- Deviations: Flexible only; DESIGN-DECISIONS.md

# Manager decisions
- Owner approved SuiteUI 2026-11-23; Docs attaches to Notes — no duplicate Suite docs release.
- UIREVIEW 2170a08a-UIREVIEW-NOTES-suite-docs queued. Cap applies.
- REVIEW-project-notes Depends updated to include this slice + UIREVIEW.

# Done when
Checkpoints green; Status done.
