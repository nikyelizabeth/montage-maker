## STATE (updated 2026-11-23 by Claude)
Last commit: (checkpoint 1 commit, see git log)
Done: cp1 (DocumentsWorkspace 45 -> under 40; parts in DocumentsWorkspaceParts.tsx, useDocumentCreators.ts)
Next action: cp2 - reduce library.applyOp (70, baseline 64), App (51/48), sectionToGraph (50/46), PianoRoll (42), Arrangement (41/40), runTransportOps (41); then cp3 cycle in src/shared.
Failing: health:check still lists the 6 cp2 functions + the shared cycle
Files in progress (uncommitted): none

# Task

Status: ready
Kind: fix
Id: FIX-health-complexity-project-notes
Release: project-notes
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: QA-project-notes
Owns: src/renderer/src/components/documents/**; src/shared/library.ts; src/renderer/src/App.tsx; src/shared/audioPlayback.ts; src/renderer/src/components/music/PianoRoll.tsx; src/renderer/src/components/music/Arrangement.tsx; src/shared/music/model.ts; scripts/health/baseline.json only via reviewed --update
Must-not-touch: stable checkout/data; weakening security/encryption/protected-media/parity tests; behaviour changes

Tests: npm run typecheck; npm run health:check; touched test files

# Goal
Make `npm run health:check` pass again without behaviour change (see planning/reports/QA-project-notes.md table).

# Checkpoints
1. DocumentsWorkspace complexity 45 -> under 40: extract the header bar-end controls and the tab row into small components. Done when: health:check no longer lists DocumentsWorkspace; documentsWritingMode 4/4.
2. Split helpers out of library.applyOp, App, sectionToGraph, PianoRoll, Arrangement, runTransportOps back to baseline. Done when: health:check lists none of them; their tests pass.
3. Dependency cycle: identify the new edge in `src/shared` and break it. Done when: health:check reports no NEW cycle.

# Manager decisions
Do not run `health:check --update` to hide regressions; refresh the baseline only after a real fix and for functions that legitimately cannot shrink (written reason).
